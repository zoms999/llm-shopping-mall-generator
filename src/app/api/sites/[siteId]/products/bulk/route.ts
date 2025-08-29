import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth-config';
import { prisma } from '@/lib/prisma';
import { z } from 'zod';

// 일괄 처리 액션 스키마
const bulkActionSchema = z.object({
  action: z.enum(['delete', 'activate', 'deactivate', 'update_category', 'update_stock']),
  productIds: z.array(z.string()).min(1, '최소 1개의 상품을 선택해주세요'),
  data: z.object({
    category: z.string().optional(),
    stock: z.number().int().min(0).optional(),
  }).optional(),
});

// 일괄 상품 생성 스키마
const bulkCreateSchema = z.object({
  products: z.array(z.object({
    title: z.string().min(1, '상품명을 입력해주세요').max(200),
    price: z.number().min(0, '가격은 0 이상이어야 합니다'),
    imageUrl: z.string().url().optional().or(z.literal('')),
    category: z.string().optional(),
    tags: z.array(z.string()).optional().default([]),
    stock: z.number().int().min(0).optional().default(0),
    lowStockAlert: z.number().int().min(0).optional(),
    isActive: z.boolean().optional().default(true),
  })).min(1, '최소 1개의 상품 데이터가 필요합니다').max(100, '한 번에 최대 100개까지 생성 가능합니다'),
});

// 일괄 처리 (POST)
export async function POST(
  request: NextRequest,
  { params }: { params: { siteId: string } }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: '인증이 필요합니다' }, { status: 401 });
    }

    const { siteId } = params;
    const body = await request.json();

    // 사이트 소유권 확인
    const site = await prisma.site.findFirst({
      where: {
        id: siteId,
        OR: [
          { ownerId: session.user.id },
          {
            admins: {
              some: {
                userId: session.user.id,
                permissions: {
                  path: ['products'],
                  equals: true,
                },
              },
            },
          },
        ],
      },
    });

    if (!site) {
      return NextResponse.json(
        { error: '사이트를 찾을 수 없거나 권한이 없습니다' },
        { status: 404 }
      );
    }

    // 일괄 생성인지 일괄 처리인지 구분
    if (body.products) {
      return await handleBulkCreate(siteId, body);
    } else {
      return await handleBulkAction(siteId, body);
    }

  } catch (error) {
    console.error('일괄 처리 오류:', error);
    return NextResponse.json(
      { error: '일괄 처리에 실패했습니다' },
      { status: 500 }
    );
  }
}

// 일괄 생성 처리
async function handleBulkCreate(siteId: string, body: any) {
  const validationResult = bulkCreateSchema.safeParse(body);
  if (!validationResult.success) {
    return NextResponse.json(
      { 
        error: '입력 데이터가 올바르지 않습니다',
        details: validationResult.error.issues,
      },
      { status: 400 }
    );
  }

  const { products } = validationResult.data;

  try {
    // 트랜잭션으로 일괄 생성
    const createdProducts = await prisma.$transaction(async (tx) => {
      const results = [];
      
      for (const productData of products) {
        const product = await tx.product.create({
          data: {
            ...productData,
            siteId,
            imageUrl: productData.imageUrl || null,
          },
          select: {
            id: true,
            title: true,
            price: true,
            imageUrl: true,
            category: true,
            tags: true,
            stock: true,
            lowStockAlert: true,
            isActive: true,
            createdAt: true,
          },
        });
        results.push(product);
      }
      
      return results;
    });

    return NextResponse.json({
      message: `${createdProducts.length}개의 상품이 생성되었습니다`,
      products: createdProducts,
    }, { status: 201 });

  } catch (error) {
    console.error('일괄 생성 오류:', error);
    return NextResponse.json(
      { error: '상품 일괄 생성에 실패했습니다' },
      { status: 500 }
    );
  }
}

// 일괄 액션 처리
async function handleBulkAction(siteId: string, body: any) {
  const validationResult = bulkActionSchema.safeParse(body);
  if (!validationResult.success) {
    return NextResponse.json(
      { 
        error: '입력 데이터가 올바르지 않습니다',
        details: validationResult.error.issues,
      },
      { status: 400 }
    );
  }

  const { action, productIds, data } = validationResult.data;

  try {
    // 선택된 상품들이 해당 사이트에 속하는지 확인
    const existingProducts = await prisma.product.findMany({
      where: {
        id: { in: productIds },
        siteId,
      },
      select: { id: true },
    });

    if (existingProducts.length !== productIds.length) {
      return NextResponse.json(
        { error: '일부 상품을 찾을 수 없습니다' },
        { status: 404 }
      );
    }

    let result;
    let message;

    switch (action) {
      case 'delete':
        // 주문에 포함된 상품들 확인
        const orderItemCounts = await prisma.orderItem.groupBy({
          by: ['productId'],
          where: {
            productId: { in: productIds },
          },
          _count: true,
        });

        const productsWithOrders = orderItemCounts.map(item => item.productId);
        const productsToDelete = productIds.filter(id => !productsWithOrders.includes(id));
        const productsToDeactivate = productIds.filter(id => productsWithOrders.includes(id));

        // 트랜잭션으로 처리
        result = await prisma.$transaction(async (tx) => {
          const results = { deleted: 0, deactivated: 0 };

          if (productsToDelete.length > 0) {
            const deleteResult = await tx.product.deleteMany({
              where: {
                id: { in: productsToDelete },
                siteId,
              },
            });
            results.deleted = deleteResult.count;
          }

          if (productsToDeactivate.length > 0) {
            const deactivateResult = await tx.product.updateMany({
              where: {
                id: { in: productsToDeactivate },
                siteId,
              },
              data: { isActive: false },
            });
            results.deactivated = deactivateResult.count;
          }

          return results;
        });

        message = `${result.deleted}개 상품이 삭제되고, ${result.deactivated}개 상품이 비활성화되었습니다`;
        break;

      case 'activate':
        result = await prisma.product.updateMany({
          where: {
            id: { in: productIds },
            siteId,
          },
          data: { isActive: true },
        });
        message = `${result.count}개의 상품이 활성화되었습니다`;
        break;

      case 'deactivate':
        result = await prisma.product.updateMany({
          where: {
            id: { in: productIds },
            siteId,
          },
          data: { isActive: false },
        });
        message = `${result.count}개의 상품이 비활성화되었습니다`;
        break;

      case 'update_category':
        if (!data?.category) {
          return NextResponse.json(
            { error: '카테고리 정보가 필요합니다' },
            { status: 400 }
          );
        }
        result = await prisma.product.updateMany({
          where: {
            id: { in: productIds },
            siteId,
          },
          data: { category: data.category },
        });
        message = `${result.count}개의 상품 카테고리가 '${data.category}'로 변경되었습니다`;
        break;

      case 'update_stock':
        if (data?.stock === undefined) {
          return NextResponse.json(
            { error: '재고 정보가 필요합니다' },
            { status: 400 }
          );
        }
        result = await prisma.product.updateMany({
          where: {
            id: { in: productIds },
            siteId,
          },
          data: { stock: data.stock },
        });
        message = `${result.count}개의 상품 재고가 ${data.stock}개로 변경되었습니다`;
        break;

      default:
        return NextResponse.json(
          { error: '지원하지 않는 액션입니다' },
          { status: 400 }
        );
    }

    return NextResponse.json({
      message,
      result,
    });

  } catch (error) {
    console.error('일괄 액션 처리 오류:', error);
    return NextResponse.json(
      { error: '일괄 처리에 실패했습니다' },
      { status: 500 }
    );
  }
}