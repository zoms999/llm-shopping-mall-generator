import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth-config';
import { prisma } from '@/lib/prisma';

// 주문 상세 조회 (GET)
export async function GET(
  request: NextRequest,
  { params }: { params: { siteId: string; orderId: string } }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: '인증이 필요합니다' }, { status: 401 });
    }

    const { siteId, orderId } = params;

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

    // 주문 상세 조회
    const order = await prisma.order.findFirst({
      where: {
        id: orderId,
        siteId,
      },
      include: {
        items: {
          include: {
            product: {
              select: {
                id: true,
                title: true,
                imageUrl: true,
                category: true,
                tags: true,
              },
            },
          },
        },
        payment: {
          include: {
            cancels: {
              orderBy: {
                canceledAt: 'desc',
              },
            },
          },
        },
        site: {
          select: {
            id: true,
            name: true,
            settings: {
              select: {
                businessInfo: true,
              },
            },
          },
        },
      },
    });

    if (!order) {
      return NextResponse.json(
        { error: '주문을 찾을 수 없습니다' },
        { status: 404 }
      );
    }

    // 주문 히스토리 조회 (상태 변경 이력)
    const orderHistory = await prisma.$queryRaw`
      SELECT 
        'status_change' as type,
        'status' as field,
        status as new_value,
        updated_at as changed_at
      FROM orders 
      WHERE id = ${orderId}
      ORDER BY updated_at DESC
    ` as Array<{
      type: string;
      field: string;
      new_value: string;
      changed_at: Date;
    }>;

    return NextResponse.json({
      success: true,
      order: {
        id: order.id,
        
        // 고객 정보
        customer: {
          name: order.customerName,
          email: order.customerEmail,
          phone: order.customerPhone,
        },
        
        // 배송 정보
        shipping: {
          name: order.shippingName,
          address: order.shippingAddress,
          detailAddress: order.shippingDetailAddress,
          postalCode: order.shippingPostalCode,
          phone: order.shippingPhone,
          fullAddress: `(${order.shippingPostalCode}) ${order.shippingAddress} ${order.shippingDetailAddress}`,
        },
        
        // 주문 정보
        status: order.status,
        totalAmount: order.totalAmount,
        paymentMethod: order.paymentMethod,
        paymentProvider: order.paymentProvider,
        
        // 주문 상품
        items: order.items.map(item => ({
          id: item.id,
          productId: item.productId,
          title: item.title,
          price: item.price,
          quantity: item.quantity,
          amount: item.amount,
          product: item.product,
        })),
        
        // 결제 정보
        payment: order.payment ? {
          id: order.payment.id,
          paymentKey: order.payment.paymentKey,
          provider: order.payment.provider,
          method: order.payment.method,
          amount: order.payment.amount,
          status: order.payment.status,
          requestedAt: order.payment.requestedAt,
          approvedAt: order.payment.approvedAt,
          canceledAt: order.payment.canceledAt,
          cancelReason: order.payment.cancelReason,
          receiptUrl: order.payment.receiptUrl,
          cancels: order.payment.cancels.map(cancel => ({
            id: cancel.id,
            amount: cancel.amount,
            reason: cancel.reason,
            canceledBy: cancel.canceledBy,
            canceledAt: cancel.canceledAt,
          })),
        } : null,
        
        // 사이트 정보
        site: {
          id: order.site.id,
          name: order.site.name,
          businessInfo: order.site.settings?.businessInfo,
        },
        
        // 일시 정보
        createdAt: order.createdAt,
        updatedAt: order.updatedAt,
        completedAt: order.completedAt,
        canceledAt: order.canceledAt,
        
        // 주문 히스토리
        history: orderHistory,
      },
    });

  } catch (error) {
    console.error('주문 상세 조회 오류:', error);
    return NextResponse.json(
      { error: '주문 상세 조회에 실패했습니다' },
      { status: 500 }
    );
  }
}