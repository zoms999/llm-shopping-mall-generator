import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth-config';
import { prisma } from '@/lib/prisma';
import { z } from 'zod';
import { QueryOptimizer } from '@/lib/query-optimization';
import { performanceMiddleware, QueryPerformanceTracker } from '@/lib/performance-monitor';
import { cacheMiddleware, CACHE_CONFIGS, invalidateCache, CACHE_INVALIDATION } from '@/lib/cache';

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

// 상품 목록 조회 (GET) - 최적화된 버전
async function getProductsHandler(
  request: NextRequest,
  { params }: { params: { siteId: string } }
) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const page = parseInt(searchParams.get('page') || '1');
  const limit = Math.min(parseInt(searchParams.get('limit') || '20'), 100); // Max 100 items per page
  const search = searchParams.get('search') || undefined;
  const category = searchParams.get('category') || undefined;
  const isActive = searchParams.get('isActive') === 'true' ? true : 
                   searchParams.get('isActive') === 'false' ? false : undefined;
  const sortBy = (searchParams.get('sortBy') as 'createdAt' | 'title' | 'price' | 'stock') || 'createdAt';
  const sortOrder = (searchParams.get('sortOrder') as 'asc' | 'desc') || 'desc';

  try {
    // 사이트 소유권 확인
    const site = await QueryPerformanceTracker.trackQuery(
      'site-ownership-check',
      () => prisma.site.findFirst({
        where: {
          id: params.siteId,
          OR: [
            { ownerId: session.user.id },
            { admins: { some: { userId: session.user.id } } }
          ]
        }
      })
    );

    if (!site) {
      return NextResponse.json({ error: 'Site not found or access denied' }, { status: 404 });
    }

    // 최적화된 상품 조회
    const [products, totalCount] = await QueryPerformanceTracker.trackQuery(
      'products-paginated-query',
      () => QueryOptimizer.getProducts({
        siteId: params.siteId,
        page,
        limit,
        search,
        category,
        isActive,
        sortBy,
        sortOrder
      })
    );

    const totalPages = Math.ceil(totalCount / limit);

    return NextResponse.json({
      products,
      pagination: {
        page,
        limit,
        totalCount,
        totalPages,
        hasNext: page < totalPages,
        hasPrev: page > 1
      }
    });

  } catch (error) {
    console.error('Error fetching products:', error);
    return NextResponse.json(
      { error: 'Failed to fetch products' },
      { status: 500 }
    );
  }
}

// 새 상품 생성 (POST) - 최적화된 버전
async function createProductHandler(
  request: NextRequest,
  { params }: { params: { siteId: string } }
) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = await request.json();
    const validatedData = createProductSchema.parse(body);

    // 사이트 소유권 확인
    const site = await QueryPerformanceTracker.trackQuery(
      'site-ownership-check',
      () => prisma.site.findFirst({
        where: {
          id: params.siteId,
          OR: [
            { ownerId: session.user.id },
            { admins: { some: { userId: session.user.id } } }
          ]
        }
      })
    );

    if (!site) {
      return NextResponse.json({ error: 'Site not found or access denied' }, { status: 404 });
    }

    // 상품 생성
    const product = await QueryPerformanceTracker.trackQuery(
      'product-creation',
      () => prisma.product.create({
        data: {
          ...validatedData,
          siteId: params.siteId,
        },
        include: {
          _count: {
            select: { orderItems: true }
          }
        }
      })
    );

    // 캐시 무효화
    invalidateCache(CACHE_INVALIDATION.PRODUCTS(params.siteId));

    return NextResponse.json(product, { status: 201 });

  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'Validation failed', details: error.issues },
        { status: 400 }
      );
    }

    console.error('Error creating product:', error);
    return NextResponse.json(
      { error: 'Failed to create product' },
      { status: 500 }
    );
  }
}

// 캐시된 GET 핸들러
const cachedGetHandler = cacheMiddleware({
  ttl: CACHE_CONFIGS.PRODUCTS.ttl,
  key: (req, params) => {
    const { searchParams } = new URL(req.url);
    const queryString = searchParams.toString();
    return CACHE_CONFIGS.PRODUCTS.key(params.params.siteId, queryString);
  }
})(getProductsHandler);

// 성능 모니터링이 적용된 핸들러들
export const GET = performanceMiddleware(cachedGetHandler);
export const POST = performanceMiddleware(createProductHandler);