import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth-config';
import { prisma } from '@/lib/prisma';
import { z } from 'zod';

// 상품 생성 스키마
const createProductSchema = z.object({
  title: z.string().min(1, '상품명을 입력해주세요').max(200, '상품명은 200자 이하로 입력해주세요'),
  price: z.number().min(0, '가격은 0 이상이어야 합니다'),
  imageUrl: z.string().url('올바른 이미지 URL을 입력해주세요').optional().or(z.literal('')),
  category: z.string().optional(),
  tags: z.array(z.string()).optional().default([]),
  stock: z.number().int().min(0, '재고는 0 이상이어야 합니다').optional().default(0),
  lowStockAlert: z.number().int().min(0).optional(),
  isActive: z.boolean().optional().default(true),
});

// 상품 목록 조회 (GET)
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ siteId: string }> }
) {
  try {
    const { siteId } = await params;
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ error: '인증이 필요합니다' }, { status: 401 });
    }

    // Get user from database
    const user = await prisma.user.findUnique({
      where: { email: session.user.email }
    });

    if (!user) {
      return NextResponse.json({ error: '사용자를 찾을 수 없습니다' }, { status: 404 });
    }
    const { searchParams } = new URL(request.url);

    // 쿼리 파라미터 파싱
    const page = parseInt(searchParams.get('page') || '1');
    const limit = Math.min(parseInt(searchParams.get('limit') || '20'), 100); // 최대 100개
    const search = searchParams.get('search') || '';
    const category = searchParams.get('category') || '';
    const isActive = searchParams.get('isActive');
    const sortBy = searchParams.get('sortBy') || 'createdAt';
    const sortOrder = searchParams.get('sortOrder') || 'desc';

    // 사이트 소유권 확인
    const site = await prisma.site.findFirst({
      where: {
        id: siteId,
        OR: [
          { ownerId: user.id },
          {
            admins: {
              some: {
                userId: user.id,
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

    // 검색 조건 구성
    const where: any = {
      siteId,
    };

    if (search) {
      where.OR = [
        { title: { contains: search, mode: 'insensitive' } },
        { category: { contains: search, mode: 'insensitive' } },
        { tags: { hasSome: [search] } },
      ];
    }

    if (category) {
      where.category = { contains: category, mode: 'insensitive' };
    }

    if (isActive !== null && isActive !== undefined) {
      where.isActive = isActive === 'true';
    }

    // 정렬 조건 구성
    const orderBy: any = {};
    if (sortBy === 'title' || sortBy === 'price' || sortBy === 'stock' || sortBy === 'createdAt') {
      orderBy[sortBy] = sortOrder === 'asc' ? 'asc' : 'desc';
    } else {
      orderBy.createdAt = 'desc';
    }

    // 페이징 계산
    const skip = (page - 1) * limit;

    // 상품 목록 조회
    const [products, totalCount] = await Promise.all([
      prisma.product.findMany({
        where,
        orderBy,
        skip,
        take: limit,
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
      }),
      prisma.product.count({ where }),
    ]);

    // 페이징 정보 계산
    const totalPages = Math.ceil(totalCount / limit);
    const hasNextPage = page < totalPages;
    const hasPrevPage = page > 1;

    return NextResponse.json({
      products,
      pagination: {
        page,
        limit,
        totalCount,
        totalPages,
        hasNextPage,
        hasPrevPage,
      },
      filters: {
        search,
        category,
        isActive,
        sortBy,
        sortOrder,
      },
    });

  } catch (error) {
    console.error('상품 목록 조회 오류:', error);
    return NextResponse.json(
      { error: '상품 목록을 불러오는데 실패했습니다' },
      { status: 500 }
    );
  }
}

// 새 상품 생성 (POST)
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

    // 입력 데이터 검증
    const validationResult = createProductSchema.safeParse(body);
    if (!validationResult.success) {
      return NextResponse.json(
        { 
          error: '입력 데이터가 올바르지 않습니다',
          details: validationResult.error.issues,
        },
        { status: 400 }
      );
    }

    const productData = validationResult.data;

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

    // 상품 생성
    const product = await prisma.product.create({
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
        updatedAt: true,
      },
    });

    return NextResponse.json({ product }, { status: 201 });

  } catch (error) {
    console.error('상품 생성 오류:', error);
    return NextResponse.json(
      { error: '상품 생성에 실패했습니다' },
      { status: 500 }
    );
  }
}