import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth-config';
import { prisma } from '@/lib/prisma';
import { z } from 'zod';
import { sendEmail } from '@/lib/email';
import { triggerOrderShippedNotification } from '@/lib/notification-triggers';

// 배송 정보 업데이트 스키마
const shippingUpdateSchema = z.object({
  trackingNumber: z.string().min(1, '운송장 번호를 입력해주세요'),
  carrier: z.string().min(1, '택배사를 입력해주세요'),
  shippedAt: z.string().optional(),
  estimatedDelivery: z.string().optional(),
  notes: z.string().optional(),
  notifyCustomer: z.boolean().optional().default(true),
});

// 배송 정보 조회 스키마
const shippingQuerySchema = z.object({
  includeTracking: z.string().optional().default('true'),
});

// 배송 정보 조회 (GET)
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
    const { searchParams } = new URL(request.url);

    const queryResult = shippingQuerySchema.safeParse({
      includeTracking: searchParams.get('includeTracking'),
    });

    if (!queryResult.success) {
      return NextResponse.json(
        { error: '잘못된 쿼리 파라미터입니다' },
        { status: 400 }
      );
    }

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

    // 주문 및 배송 정보 조회
    const order = await prisma.order.findFirst({
      where: {
        id: orderId,
        siteId,
      },
      include: {
        shipping: true,
      },
    });

    if (!order) {
      return NextResponse.json(
        { error: '주문을 찾을 수 없습니다' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      shipping: order.shipping ? {
        id: order.shipping.id,
        trackingNumber: order.shipping.trackingNumber,
        carrier: order.shipping.carrier,
        shippedAt: order.shipping.shippedAt,
        estimatedDelivery: order.shipping.estimatedDelivery,
        deliveredAt: order.shipping.deliveredAt,
        notes: order.shipping.notes,
        status: order.shipping.status,
        trackingUrl: getTrackingUrl(order.shipping.carrier, order.shipping.trackingNumber),
        createdAt: order.shipping.createdAt,
        updatedAt: order.shipping.updatedAt,
      } : null,
      order: {
        id: order.id,
        status: order.status,
        shippingAddress: {
          name: order.shippingName,
          address: order.shippingAddress,
          detailAddress: order.shippingDetailAddress,
          postalCode: order.shippingPostalCode,
          phone: order.shippingPhone,
        },
      },
    });

  } catch (error) {
    console.error('배송 정보 조회 오류:', error);
    return NextResponse.json(
      { error: '배송 정보 조회에 실패했습니다' },
      { status: 500 }
    );
  }
}

// 배송 정보 업데이트 (POST)
export async function POST(
  request: NextRequest,
  { params }: { params: { siteId: string; orderId: string } }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: '인증이 필요합니다' }, { status: 401 });
    }

    const { siteId, orderId } = params;
    const body = await request.json();

    // 입력 데이터 검증
    const validationResult = shippingUpdateSchema.safeParse(body);
    if (!validationResult.success) {
      return NextResponse.json(
        { 
          error: '입력 데이터가 올바르지 않습니다',
          details: validationResult.error.issues,
        },
        { status: 400 }
      );
    }

    const {
      trackingNumber,
      carrier,
      shippedAt,
      estimatedDelivery,
      notes,
      notifyCustomer,
    } = validationResult.data;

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

    // 주문 조회
    const order = await prisma.order.findFirst({
      where: {
        id: orderId,
        siteId,
      },
      include: {
        items: {
          include: {
            product: true,
          },
        },
        site: {
          select: {
            name: true,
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

    // 배송 가능한 상태인지 확인
    if (!['COMPLETED', 'PROCESSING'].includes(order.status)) {
      return NextResponse.json(
        { error: '배송 처리할 수 없는 주문 상태입니다' },
        { status: 400 }
      );
    }

    // 트랜잭션으로 배송 정보 생성/업데이트 및 주문 상태 변경
    const result = await prisma.$transaction(async (tx) => {
      // 배송 정보 생성/업데이트
      const shippingData = {
        trackingNumber,
        carrier,
        shippedAt: shippedAt ? new Date(shippedAt) : new Date(),
        estimatedDelivery: estimatedDelivery ? new Date(estimatedDelivery) : null,
        notes: notes || null,
        status: 'SHIPPED',
        updatedAt: new Date(),
      };

      const shipping = await tx.orderShipping.upsert({
        where: { orderId },
        create: {
          orderId,
          ...shippingData,
        },
        update: shippingData,
      });

      // 주문 상태를 SHIPPED로 변경
      const updatedOrder = await tx.order.update({
        where: { id: orderId },
        data: {
          status: 'SHIPPED',
          updatedAt: new Date(),
        },
      });

      return { shipping, order: updatedOrder };
    });

    // 새로운 알림 시스템을 통한 배송 알림
    if (notifyCustomer) {
      try {
        await triggerOrderShippedNotification(orderId);
      } catch (notificationError) {
        console.error('배송 알림 발송 오류:', notificationError);
      }
    }

    // 기존 이메일 시스템도 백업으로 유지
    if (notifyCustomer) {
      try {
        await sendShippingNotificationEmail(order, result.shipping);
      } catch (emailError) {
        console.error('기존 배송 이메일 발송 오류:', emailError);
      }
    }

    return NextResponse.json({
      success: true,
      message: '배송 정보가 등록되었습니다',
      shipping: {
        id: result.shipping.id,
        trackingNumber: result.shipping.trackingNumber,
        carrier: result.shipping.carrier,
        shippedAt: result.shipping.shippedAt,
        estimatedDelivery: result.shipping.estimatedDelivery,
        notes: result.shipping.notes,
        status: result.shipping.status,
        trackingUrl: getTrackingUrl(result.shipping.carrier, result.shipping.trackingNumber),
      },
      order: {
        id: result.order.id,
        status: result.order.status,
        updatedAt: result.order.updatedAt,
      },
    });

  } catch (error) {
    console.error('배송 정보 업데이트 오류:', error);
    return NextResponse.json(
      { error: '배송 정보 업데이트에 실패했습니다' },
      { status: 500 }
    );
  }
}

// 택배사별 배송 조회 URL 생성
function getTrackingUrl(carrier: string, trackingNumber: string): string {
  const trackingUrls: Record<string, string> = {
    '대한통운': `https://www.cjlogistics.com/ko/tool/parcel/tracking?gnbInvcNo=${trackingNumber}`,
    'CJ대한통운': `https://www.cjlogistics.com/ko/tool/parcel/tracking?gnbInvcNo=${trackingNumber}`,
    '한진택배': `https://www.hanjin.co.kr/kor/CMS/DeliveryMgr/WaybillResult.do?mCode=MN038&schLang=KR&wblnumText2=${trackingNumber}`,
    '로젠택배': `https://www.ilogen.com/web/personal/trace/${trackingNumber}`,
    '우체국택배': `https://service.epost.go.kr/trace.RetrieveDomRigiTraceList.comm?sid1=${trackingNumber}`,
    'GSMNtoN': `https://www.goodstoday.com/tracking/tracking.asp?t_invoice=${trackingNumber}`,
    '롯데택배': `https://www.lotteglogis.com/home/reservation/tracking/linkView?InvNo=${trackingNumber}`,
  };

  return trackingUrls[carrier] || `https://tracker.delivery/#/${trackingNumber}`;
}

// 배송 알림 이메일 발송
async function sendShippingNotificationEmail(order: any, shipping: any) {
  const trackingUrl = getTrackingUrl(shipping.carrier, shipping.trackingNumber);

  const emailContent = `
    <h2>상품이 발송되었습니다</h2>
    <p>안녕하세요 ${order.customerName}님,</p>
    <p>주문하신 상품이 발송되었습니다.</p>
    
    <h3>배송 정보</h3>
    <ul>
      <li>주문번호: ${order.id}</li>
      <li>택배사: ${shipping.carrier}</li>
      <li>운송장번호: ${shipping.trackingNumber}</li>
      <li>발송일시: ${shipping.shippedAt.toLocaleString('ko-KR')}</li>
      ${shipping.estimatedDelivery ? `<li>예상 배송일: ${shipping.estimatedDelivery.toLocaleDateString('ko-KR')}</li>` : ''}
    </ul>

    <h3>배송지 정보</h3>
    <ul>
      <li>받는분: ${order.shippingName}</li>
      <li>주소: (${order.shippingPostalCode}) ${order.shippingAddress} ${order.shippingDetailAddress}</li>
      <li>연락처: ${order.shippingPhone}</li>
    </ul>

    <h3>주문 상품</h3>
    <ul>
      ${order.items.map((item: any) => `
        <li>${item.title} - ${item.quantity}개</li>
      `).join('')}
    </ul>

    <p>
      <a href="${trackingUrl}" target="_blank" style="background-color: #007bff; color: white; padding: 10px 20px; text-decoration: none; border-radius: 5px;">
        배송 조회하기
      </a>
    </p>

    ${shipping.notes ? `<p><strong>배송 메모:</strong> ${shipping.notes}</p>` : ''}

    <p>배송 관련 문의사항이 있으시면 고객센터로 연락해주세요.</p>
    <p>감사합니다.</p>
  `;

  await sendEmail({
    to: order.customerEmail,
    subject: `[${order.site.name}] 상품이 발송되었습니다 (운송장: ${shipping.trackingNumber})`,
    html: emailContent,
  });
}