import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getPaymentService } from '@/lib/payment/payment-service';
import { 
  triggerPaymentCompletedNotification, 
  triggerPaymentFailedNotification,
  triggerOrderCompletedNotification 
} from '@/lib/notification-triggers';
import * as crypto from 'node:crypto';

// 웹훅 서명 검증 (Toss Payments)
function verifyTossWebhookSignature(body: string, signature: string, secret: string): boolean {
  const expectedSignature = crypto
    .createHmac('sha256', secret)
    .update(body)
    .digest('base64');
  
  return signature === expectedSignature;
}

// 웹훅 처리 (POST)
export async function POST(
  request: NextRequest,
  { params }: { params: { siteId: string } }
) {
  try {
    const { siteId } = params;
    const body = await request.text();
    const signature = request.headers.get('toss-signature') || '';
    const provider = request.headers.get('x-payment-provider') || 'toss';

    // 웹훅 서명 검증 (Toss Payments의 경우)
    if (provider === 'toss' && process.env.TOSS_WEBHOOK_SECRET) {
      if (!verifyTossWebhookSignature(body, signature, process.env.TOSS_WEBHOOK_SECRET)) {
        console.error('웹훅 서명 검증 실패');
        return NextResponse.json({ error: '서명 검증 실패' }, { status: 401 });
      }
    }

    const webhookData = JSON.parse(body);
    console.log('웹훅 데이터 수신:', webhookData);

    // 결제 키와 주문 ID 추출
    let paymentKey: string;
    let orderId: string;
    let eventType: string;

    if (provider === 'toss') {
      paymentKey = webhookData.data?.paymentKey;
      orderId = webhookData.data?.orderId;
      eventType = webhookData.eventType;
    } else if (provider === 'iamport') {
      paymentKey = webhookData.imp_uid;
      orderId = webhookData.merchant_uid;
      eventType = webhookData.status === 'paid' ? 'PAYMENT_CONFIRMED' : 'PAYMENT_FAILED';
    } else {
      return NextResponse.json({ error: '지원하지 않는 결제 제공자입니다' }, { status: 400 });
    }

    if (!paymentKey || !orderId) {
      return NextResponse.json({ error: '필수 데이터가 누락되었습니다' }, { status: 400 });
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
        payment: true,
      },
    });

    if (!order) {
      console.error('주문을 찾을 수 없습니다:', orderId);
      return NextResponse.json({ error: '주문을 찾을 수 없습니다' }, { status: 404 });
    }

    // 이미 처리된 웹훅인지 확인
    if (order.status === 'COMPLETED' && eventType === 'PAYMENT_CONFIRMED') {
      return NextResponse.json({ success: true, message: '이미 처리된 결제입니다' });
    }

    // 결제 서비스로 결제 상태 확인
    const paymentService = getPaymentService();
    const paymentProvider = paymentService.getProvider(provider as 'toss' | 'iamport');

    try {
      const paymentInfo = await paymentProvider.verifyPayment(
        paymentKey,
        orderId,
        order.totalAmount
      );

      // 트랜잭션으로 주문 및 결제 상태 업데이트
      await prisma.$transaction(async (tx) => {
        // 결제 정보 업데이트
        await tx.payment.update({
          where: { orderId },
          data: {
            paymentKey,
            status: paymentInfo.status,
            approvedAt: paymentInfo.approvedAt ? new Date(paymentInfo.approvedAt) : null,
            method: paymentInfo.method || order.paymentMethod,
            receiptUrl: paymentInfo.receipt?.url,
          },
        });

        // 주문 상태 업데이트
        let orderStatus: 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'SHIPPED' | 'DELIVERED' | 'CANCELED' | 'FAILED' | 'PARTIAL_CANCELED';
        switch (eventType) {
          case 'PAYMENT_CONFIRMED':
            if (paymentInfo.status === 'DONE') {
              orderStatus = 'COMPLETED';
              
              // 재고 차감
              for (const item of order.items) {
                await tx.product.update({
                  where: { id: item.productId },
                  data: {
                    stock: {
                      decrement: item.quantity,
                    },
                  },
                });
              }
            } else {
              orderStatus = 'PROCESSING';
            }
            break;
          case 'PAYMENT_CANCELED':
            orderStatus = 'CANCELED';
            break;
          case 'PAYMENT_FAILED':
            orderStatus = 'FAILED';
            break;
          default:
            orderStatus = order.status;
        }

        await tx.order.update({
          where: { id: orderId },
          data: {
            status: orderStatus,
            completedAt: orderStatus === 'COMPLETED' ? new Date() : null,
          },
        });
      });

      // 결제 및 주문 완료 알림 발송
      if (eventType === 'PAYMENT_CONFIRMED' && paymentInfo.status === 'DONE') {
        try {
          // 결제 완료 알림
          await triggerPaymentCompletedNotification(orderId);
          // 주문 완료 알림
          await triggerOrderCompletedNotification(orderId);
        } catch (notificationError) {
          console.error('결제/주문 완료 알림 발송 오류:', notificationError);
        }
      } else if (eventType === 'PAYMENT_FAILED') {
        try {
          // 결제 실패 알림
          await triggerPaymentFailedNotification(orderId, '결제 처리 중 오류가 발생했습니다');
        } catch (notificationError) {
          console.error('결제 실패 알림 발송 오류:', notificationError);
        }
      }

      return NextResponse.json({
        success: true,
        message: '웹훅 처리 완료',
        orderId,
        status: paymentInfo.status,
      });

    } catch (verificationError) {
      console.error('결제 검증 실패:', verificationError);
      
      // 결제 검증 실패 시 주문 상태를 실패로 변경
      await prisma.order.update({
        where: { id: orderId },
        data: { status: 'FAILED' },
      });

      return NextResponse.json(
        { error: '결제 검증에 실패했습니다' },
        { status: 400 }
      );
    }

  } catch (error) {
    console.error('웹훅 처리 오류:', error);
    return NextResponse.json(
      { error: '웹훅 처리에 실패했습니다' },
      { status: 500 }
    );
  }
}

// 결제 확인 API (클라이언트에서 호출)
export async function GET(
  request: NextRequest,
  { params }: { params: { siteId: string } }
) {
  try {
    const { searchParams } = new URL(request.url);
    const paymentKey = searchParams.get('paymentKey');
    const orderId = searchParams.get('orderId');
    const amount = searchParams.get('amount');

    if (!paymentKey || !orderId || !amount) {
      return NextResponse.json(
        { error: '필수 파라미터가 누락되었습니다' },
        { status: 400 }
      );
    }

    const { siteId } = params;

    // 주문 조회
    const order = await prisma.order.findFirst({
      where: {
        id: orderId,
        siteId,
      },
      include: {
        payment: true,
      },
    });

    if (!order) {
      return NextResponse.json(
        { error: '주문을 찾을 수 없습니다' },
        { status: 404 }
      );
    }

    // 결제 서비스로 결제 확인
    const paymentService = getPaymentService();
    const paymentProvider = paymentService.getProvider(order.paymentProvider as 'toss' | 'iamport');

    const paymentInfo = await paymentProvider.verifyPayment(
      paymentKey,
      orderId,
      parseInt(amount)
    );

    // 결제 정보 업데이트
    await prisma.payment.update({
      where: { orderId },
      data: {
        paymentKey,
        status: paymentInfo.status,
        approvedAt: paymentInfo.approvedAt ? new Date(paymentInfo.approvedAt) : null,
        method: paymentInfo.method || order.paymentMethod,
        receiptUrl: paymentInfo.receipt?.url,
      },
    });

    return NextResponse.json({
      success: true,
      payment: paymentInfo,
      order: {
        id: order.id,
        status: order.status,
        totalAmount: order.totalAmount,
      },
    });

  } catch (error) {
    console.error('결제 확인 오류:', error);
    return NextResponse.json(
      { error: '결제 확인에 실패했습니다' },
      { status: 500 }
    );
  }
}