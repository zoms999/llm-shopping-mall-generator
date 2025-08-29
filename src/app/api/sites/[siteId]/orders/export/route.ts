import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth-config';
import { prisma } from '@/lib/prisma';
import { z } from 'zod';

// 주문 내보내기 쿼리 스키마
const exportQuerySchema = z.object({
  format: z.enum(['csv', 'excel']).optional().default('csv'),
  status: z.enum(['PENDING', 'PROCESSING', 'COMPLETED', 'SHIPPED', 'DELIVERED', 'CANCELED', 'FAILED', 'PARTIAL_CANCELED']).optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  includeItems: z.string().optional().default('true'),
  includePayment: z.string().optional().default('true'),
});

// 주문 데이터 내보내기 (GET)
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
    const queryResult = exportQuerySchema.safeParse({
      format: searchParams.get('format'),
      status: searchParams.get('status'),
      startDate: searchParams.get('startDate'),
      endDate: searchParams.get('endDate'),
      includeItems: searchParams.get('includeItems'),
      includePayment: searchParams.get('includePayment'),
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
      format,
      status,
      startDate,
      endDate,
      includeItems,
      includePayment,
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
      select: {
        id: true,
        name: true,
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

    if (status) {
      where.status = status;
    }

    if (startDate || endDate) {
      where.createdAt = {};
      if (startDate) {
        where.createdAt.gte = new Date(startDate);
      }
      if (endDate) {
        where.createdAt.lte = new Date(endDate);
      }
    }

    // 주문 데이터 조회
    const orders = await prisma.order.findMany({
      where,
      include: {
        items: includeItems === 'true' ? {
          include: {
            product: {
              select: {
                title: true,
                category: true,
              },
            },
          },
        } : false,
        payment: includePayment === 'true' ? {
          select: {
            paymentKey: true,
            method: true,
            status: true,
            approvedAt: true,
          },
        } : false,
        shipping: {
          select: {
            trackingNumber: true,
            carrier: true,
            shippedAt: true,
            deliveredAt: true,
          },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
    });

    // 데이터 변환
    if (format === 'csv') {
      const csvData = generateCSV(orders, {
        includeItems: includeItems === 'true',
        includePayment: includePayment === 'true',
      });

      const filename = `orders_${site.name}_${new Date().toISOString().split('T')[0]}.csv`;

      return new NextResponse(csvData, {
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': `attachment; filename="${encodeURIComponent(filename)}"`,
        },
      });
    } else {
      // Excel 형식은 JSON으로 반환하고 클라이언트에서 처리
      return NextResponse.json({
        success: true,
        data: orders.map(order => ({
          주문번호: order.id,
          주문일시: order.createdAt.toLocaleString('ko-KR'),
          고객명: order.customerName,
          고객이메일: order.customerEmail,
          고객전화번호: order.customerPhone || '',
          배송지명: order.shippingName,
          배송주소: `(${order.shippingPostalCode}) ${order.shippingAddress} ${order.shippingDetailAddress}`,
          배송전화번호: order.shippingPhone,
          주문상태: getStatusDisplayName(order.status),
          총주문금액: order.totalAmount,
          결제방법: order.paymentMethod,
          결제상태: order.payment ? getPaymentStatusDisplayName(order.payment.status) : '',
          결제승인일시: order.payment?.approvedAt ? order.payment.approvedAt.toLocaleString('ko-KR') : '',
          택배사: order.shipping?.carrier || '',
          운송장번호: order.shipping?.trackingNumber || '',
          발송일시: order.shipping?.shippedAt ? order.shipping.shippedAt.toLocaleString('ko-KR') : '',
          배송완료일시: order.shipping?.deliveredAt ? order.shipping.deliveredAt.toLocaleString('ko-KR') : '',
          완료일시: order.completedAt ? order.completedAt.toLocaleString('ko-KR') : '',
          취소일시: order.canceledAt ? order.canceledAt.toLocaleString('ko-KR') : '',
          상품목록: order.items ? order.items.map(item => 
            `${item.title} (${item.quantity}개, ${item.amount.toLocaleString()}원)`
          ).join('; ') : '',
        })),
        filename: `orders_${site.name}_${new Date().toISOString().split('T')[0]}.xlsx`,
      });
    }

  } catch (error) {
    console.error('주문 데이터 내보내기 오류:', error);
    return NextResponse.json(
      { error: '주문 데이터 내보내기에 실패했습니다' },
      { status: 500 }
    );
  }
}

// CSV 데이터 생성
function generateCSV(orders: any[], options: { includeItems: boolean; includePayment: boolean }): string {
  const headers = [
    '주문번호',
    '주문일시',
    '고객명',
    '고객이메일',
    '고객전화번호',
    '배송지명',
    '배송주소',
    '배송전화번호',
    '주문상태',
    '총주문금액',
    '결제방법',
  ];

  if (options.includePayment) {
    headers.push('결제상태', '결제승인일시');
  }

  headers.push('택배사', '운송장번호', '발송일시', '배송완료일시', '완료일시', '취소일시');

  if (options.includeItems) {
    headers.push('상품목록');
  }

  const rows = orders.map(order => {
    const row = [
      order.id,
      order.createdAt.toLocaleString('ko-KR'),
      order.customerName,
      order.customerEmail,
      order.customerPhone || '',
      order.shippingName,
      `"(${order.shippingPostalCode}) ${order.shippingAddress} ${order.shippingDetailAddress}"`,
      order.shippingPhone,
      getStatusDisplayName(order.status),
      order.totalAmount,
      order.paymentMethod,
    ];

    if (options.includePayment) {
      row.push(
        order.payment ? getPaymentStatusDisplayName(order.payment.status) : '',
        order.payment?.approvedAt ? order.payment.approvedAt.toLocaleString('ko-KR') : ''
      );
    }

    row.push(
      order.shipping?.carrier || '',
      order.shipping?.trackingNumber || '',
      order.shipping?.shippedAt ? order.shipping.shippedAt.toLocaleString('ko-KR') : '',
      order.shipping?.deliveredAt ? order.shipping.deliveredAt.toLocaleString('ko-KR') : '',
      order.completedAt ? order.completedAt.toLocaleString('ko-KR') : '',
      order.canceledAt ? order.canceledAt.toLocaleString('ko-KR') : ''
    );

    if (options.includeItems) {
      const itemsList = order.items ? order.items.map((item: any) => 
        `${item.title} (${item.quantity}개, ${item.amount.toLocaleString()}원)`
      ).join('; ') : '';
      row.push(`"${itemsList}"`);
    }

    return row;
  });

  // BOM 추가 (Excel에서 한글 깨짐 방지)
  const bom = '\uFEFF';
  const csvContent = [headers.join(','), ...rows.map(row => row.join(','))].join('\n');
  
  return bom + csvContent;
}

// 주문 상태 표시명
function getStatusDisplayName(status: string): string {
  const displayNames: Record<string, string> = {
    'PENDING': '주문 대기',
    'PROCESSING': '처리 중',
    'COMPLETED': '처리 완료',
    'SHIPPED': '배송 중',
    'DELIVERED': '배송 완료',
    'CANCELED': '주문 취소',
    'FAILED': '주문 실패',
    'PARTIAL_CANCELED': '부분 취소',
  };

  return displayNames[status] || status;
}

// 결제 상태 표시명
function getPaymentStatusDisplayName(status: string): string {
  const displayNames: Record<string, string> = {
    'READY': '결제 준비',
    'IN_PROGRESS': '결제 진행 중',
    'WAITING_FOR_DEPOSIT': '입금 대기',
    'DONE': '결제 완료',
    'CANCELED': '결제 취소',
    'PARTIAL_CANCELED': '부분 취소',
    'ABORTED': '결제 중단',
    'EXPIRED': '결제 만료',
  };

  return displayNames[status] || status;
}