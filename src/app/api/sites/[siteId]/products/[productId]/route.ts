import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth-config';
import { prisma } from '@/lib/prisma';
import { z } from 'zod';
import { checkAndTriggerStockNotifications } from '@/lib/notification-triggers';

// 상품 수정 스키마
const updateProductSchema = z.object({
  title: z.string().min(1, '상품명을 입력해주세요').max(200, '상품명은 200자 이하로 입력해주세요').optional(),
  price: z.number().min(0, '가격은 0 이상이어야 합니다').optional(),
  imageUrl: z.string().url('올바른 이미지 URL을 입력해주세요').optional().or(z.literal('')),
  category: z.string().optional(),
  tags: z.array(z.string()).optional(),
  stock: z.number().int().min(0, '재고는 0 이상이어야 합니다').optional(),
  lowStockAlert: z.number().int().min(0).optional(),
  isActive: z.boolean().optional(),
});

// 개별 상품 조회 (GET)
export async function GET(
  request: NextRequest,
  { params }: { params: { siteId: string; productId: string } }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: '인증이 필요합니다' }, { status: 401 });
    }

    const { siteId, productId } = params;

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

    // 상품 조회
    const product = await prisma.product.findFirst({
      where: {
        id: productId,
        siteId,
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
        updatedAt: true,
      },
    });

    if (!product) {
      return NextResponse.json(
        { error: '상품을 찾을 수 없습니다' },
        { status: 404 }
      );
    }

    return NextResponse.json({ product });

  } catch (error) {
    console.error('상품 조회 오류:', error);
    return NextResponse.json(
      { error: '상품을 불러오는데 실패했습니다' },
      { status: 500 }
    );
  }
}

// 상품 수정 (PATCH)
export async function PATCH(
  request: NextRequest,
  { params }: { params: { siteId: string; productId: string } }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: '인증이 필요합니다' }, { status: 401 });
    }

    const { siteId, productId } = params;
    const body = await request.json();

    // 입력 데이터 검증
    const validationResult = updateProductSchema.safeParse(body);
    if (!validationResult.success) {
      return NextResponse.json(
        { 
          error: '입력 데이터가 올바르지 않습니다',
          details: validationResult.error.issues,
        },
        { status: 400 }
      );
    }

    const updateData = validationResult.data;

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

    // 상품 존재 확인
    const existingProduct = await prisma.product.findFirst({
      where: {
        id: productId,
        siteId,
      },
    });

    if (!existingProduct) {
      return NextResponse.json(
        { error: '상품을 찾을 수 없습니다' },
        { status: 404 }
      );
    }

    // 재고 변경 감지를 위해 기존 재고 저장
    const oldStock = existingProduct.stock;

    // 상품 수정
    const updatedProduct = await prisma.product.update({
      where: {
        id: productId,
      },
      data: {
        ...updateData,
        imageUrl: updateData.imageUrl === '' ? null : updateData.imageUrl,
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
        updatedAt: true,
      },
    });

    // 재고 변경 시 알림 체크
    if (updateData.stock !== undefined && updateData.stock !== oldStock) {
      try {
        await checkAndTriggerStockNotifications(productId, oldStock, updateData.stock);
      } catch (notificationError) {
        console.error('재고 알림 발송 오류:', notificationError);
        // 알림 실패는 전체 프로세스를 중단하지 않음
      }
    }

    return NextResponse.json({ product: updatedProduct });

  } catch (error) {
    console.error('상품 수정 오류:', error);
    return NextResponse.json(
      { error: '상품 수정에 실패했습니다' },
      { status: 500 }
    );
  }
}

// 상품 삭제 (DELETE)
export async function DELETE(
  request: NextRequest,
  { params }: { params: { siteId: string; productId: string } }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: '인증이 필요합니다' }, { status: 401 });
    }

    const { siteId, productId } = params;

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

    // 상품 존재 확인
    const existingProduct = await prisma.product.findFirst({
      where: {
        id: productId,
        siteId,
      },
    });

    if (!existingProduct) {
      return NextResponse.json(
        { error: '상품을 찾을 수 없습니다' },
        { status: 404 }
      );
    }

    // 주문에 포함된 상품인지 확인
    const orderItemCount = await prisma.orderItem.count({
      where: {
        productId,
      },
    });

    if (orderItemCount > 0) {
      // 주문에 포함된 상품은 비활성화만 가능
      const deactivatedProduct = await prisma.product.update({
        where: {
          id: productId,
        },
        data: {
          isActive: false,
        },
        select: {
          id: true,
          title: true,
          isActive: true,
        },
      });

      return NextResponse.json({
        message: '주문 이력이 있는 상품은 비활성화되었습니다',
        product: deactivatedProduct,
      });
    }

    // 상품 삭제
    await prisma.product.delete({
      where: {
        id: productId,
      },
    });

    return NextResponse.json({
      message: '상품이 삭제되었습니다',
    });

  } catch (error) {
    console.error('상품 삭제 오류:', error);
    return NextResponse.json(
      { error: '상품 삭제에 실패했습니다' },
      { status: 500 }
    );
  }
}