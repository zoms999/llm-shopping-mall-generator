import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth-config';
import { prisma } from '@/lib/prisma';
import { z } from 'zod';

// 주문 목록 조회 쿼리 스키마
const ordersQuerySchema = z.object({
  page: z.string().optional().default('1'),
  limit: z.string().optional().default('20'),
  status: z.enum(['PENDING', 'PROCESSING', 'COMPLETED', 'SHIPPED', 'DELIVERED', 'CANCELED', 'FAILED', 'PARTIAL_CANCELED']).optional(),
  search: z.string().optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  sortBy: z.enum(['createdAt', 'totalAmount', 'status', 'customerName']).optional().default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).optional().default('desc'),
});

// 주문 목록 조회 (GET)
export async function GET(
  request: NextRequest,
  { params }: { params: { siteId: string } }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: '인증이 필요합니다' }, { status: 401 });
    }

    const { siteId } = params;
    const { searchParams } = new URL(request.url);

    // 쿼리 파라미터 검증
    const queryResult = ordersQuerySchema.safeParse({
      page: searchParams.get('page'),
      limit: searchParams.get('limit'),
      status: searchParams.get('status'),
      search: searchParams.get('search'),
      startDate: searchParams.get('startDate'),
      endDate: searchParams.get('endDate'),
      sortBy: searchParams.get('sortBy'),
      sortOrder: searchParams.get('sortOrder'),
    });

    if (!queryResult.success) {
      return NextResponse.json(
        { 
          error: '잘못된 쿼리 파라미터입니다',
          details: queryResult.error.issues,
        },
        { status: 400 }
      );
    }

    const {
      page,
      limit,
      status,
      search,
      startDate,
      endDate,
      sortBy,
      sortOrder,
    } = queryResult.data;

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
                  path: ['orders'],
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

    // 필터 조건 구성
    const where: any = {
      siteId,
    };

    // 상태 필터
    if (status) {
      where.status = status;
    }

    // 검색 필터 (고객명, 이메일, 주문번호)
    if (search) {
      where.OR = [
        { customerName: { contains: search, mode: 'insensitive' } },
        { customerEmail: { contains: search, mode: 'insensitive' } },
        { id: { contains: search, mode: 'insensitive' } },
      ];
    }

    // 날짜 범위 필터
    if (startDate || endDate) {
      where.createdAt = {};
      if (startDate) {
        where.createdAt.gte = new Date(startDate);
      }
      if (endDate) {
        where.createdAt.lte = new Date(endDate);
      }
    }

    // 페이징 계산
    const pageNum = parseInt(page);
    const limitNum = parseInt(limit);
    const skip = (pageNum - 1) * limitNum;

    // 정렬 조건
    const orderBy: any = {};
    orderBy[sortBy] = sortOrder;

    // 주문 목록 조회
    const [orders, totalCount] = await Promise.all([
      prisma.order.findMany({
        where,
        include: {
          items: {
            include: {
              product: {
                select: {
                  id: true,
                  title: true,
                  imageUrl: true,
                },
              },
            },
          },
          payment: {
            select: {
              id: true,
              paymentKey: true,
              method: true,
              status: true,
              approvedAt: true,
            },
          },
        },
        orderBy,
        skip,
        take: limitNum,
      }),
      prisma.order.count({ where }),
    ]);

    // 주문 통계 계산
    const statusCounts = await prisma.order.groupBy({
      by: ['status'],
      where: { siteId },
      _count: { status: true },
    });

    const totalPages = Math.ceil(totalCount / limitNum);

    return NextResponse.json({
      success: true,
      orders: orders.map(order => ({
        id: order.id,
        customerName: order.customerName,
        customerEmail: order.customerEmail,
        customerPhone: order.customerPhone,
        shippingName: order.shippingName,
        shippingAddress: `${order.shippingAddress} ${order.shippingDetailAddress}`,
        shippingPhone: order.shippingPhone,
        status: order.status,
        totalAmount: order.totalAmount,
        paymentMethod: order.paymentMethod,
        paymentProvider: order.paymentProvider,
        itemCount: order.items.length,
        items: order.items.map(item => ({
          id: item.id,
          title: item.title,
          price: item.price,
          quantity: item.quantity,
          amount: item.amount,
          product: item.product,
        })),
        payment: order.payment,
        createdAt: order.createdAt,
        completedAt: order.completedAt,
        canceledAt: order.canceledAt,
      })),
      pagination: {
        page: pageNum,
        limit: limitNum,
        totalCount,
        totalPages,
        hasNext: pageNum < totalPages,
        hasPrev: pageNum > 1,
      },
      statistics: {
        statusCounts: statusCounts.reduce((acc, item) => {
          acc[item.status] = item._count.status;
          return acc;
        }, {} as Record<string, number>),
        totalOrders: totalCount,
      },
    });

  } catch (error) {
    console.error('주문 목록 조회 오류:', error);
    return NextResponse.json(
      { error: '주문 목록 조회에 실패했습니다' },
      { status: 500 }
    );
  }
}