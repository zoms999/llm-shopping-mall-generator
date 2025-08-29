import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth-config';
import { prisma } from '@/lib/prisma';
import { z } from 'zod';
import { getPaymentService } from '@/lib/payment/payment-service';

// 결제 취소 요청 스키마
const cancelPaymentSchema = z.object({
  reason: z.string().min(1, '취소 사유를 입력해주세요').max(200, '취소 사유는 200자 이하로 입력해주세요'),
  amount: z.number().min(0).optional(), // 부분 취소 금액 (전체 취소 시 생략)
});

export async function POST(
  request: NextRequest,
  { params }: { params: { siteId: string; paymentId: string } }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: '인증이 필요합니다' }, { status: 401 });
    }

    const { siteId, paymentId } = params;
    const body = await request.json();

    // 입력 데이터 검증
    const validationResult = cancelPaymentSchema.safeParse(body);
    if (!validationResult.success) {
      return NextResponse.json(
        { 
          error: '입력 데이터가 올바르지 않습니다',
          details: validationResult.error.issues,
        },
        { status: 400 }
      );
    }

    const { reason, amount } = validationResult.data;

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

    // 결제 정보 조회
    const payment = await prisma.payment.findFirst({
      where: {
        id: paymentId,
        order: {
          siteId,
        },
      },
      include: {
        order: {
          include: {
            items: {
              include: {
                product: true,
              },
            },
          },
        },
      },
    });

    if (!payment) {
      return NextResponse.json(
        { error: '결제 정보를 찾을 수 없습니다' },
        { status: 404 }
      );
    }

    // 이미 취소된 결제인지 확인
    if (payment.status === 'CANCELED' || payment.status === 'PARTIAL_CANCELED') {
      return NextResponse.json(
        { error: '이미 취소된 결제입니다' },
        { status: 400 }
      );
    }

    // 취소 가능한 상태인지 확인
    if (payment.status !== 'DONE') {
      return NextResponse.json(
        { error: '취소할 수 없는 결제 상태입니다' },
        { status: 400 }
      );
    }

    // 부분 취소 금액 검증
    const cancelAmount = amount || payment.amount;
    if (cancelAmount > payment.amount) {
      return NextResponse.json(
        { error: '취소 금액이 결제 금액을 초과할 수 없습니다' },
        { status: 400 }
      );
    }

    // 결제 서비스로 취소 요청
    const paymentService = getPaymentService();
    const paymentProvider = paymentService.getProvider(payment.provider as 'toss' | 'iamport');

    try {
      const cancelResult = await paymentProvider.cancelPayment(payment.paymentKey, reason);

      // 트랜잭션으로 취소 처리
      await prisma.$transaction(async (tx) => {
        // 결제 상태 업데이트
        await tx.payment.update({
          where: { id: paymentId },
          data: {
            status: cancelResult.status,
            canceledAt: new Date(),
            cancelReason: reason,
          },
        });

        // 주문 상태 업데이트
        const newOrderStatus = cancelAmount === payment.amount ? 'CANCELED' : 'PARTIAL_CANCELED';
        await tx.order.update({
          where: { id: payment.orderId },
          data: {
            status: newOrderStatus,
            canceledAt: new Date(),
          },
        });

        // 재고 복원 (전체 취소 시에만)
        if (cancelAmount === payment.amount) {
          for (const item of payment.order.items) {
            await tx.product.update({
              where: { id: item.productId },
              data: {
                stock: {
                  increment: item.quantity,
                },
              },
            });
          }
        }

        // 취소 내역 기록
        await tx.paymentCancel.create({
          data: {
            paymentId,
            amount: cancelAmount,
            reason,
            canceledBy: session.user.id,
            canceledAt: new Date(),
          },
        });
      });

      return NextResponse.json({
        success: true,
        message: '결제가 취소되었습니다',
        cancelResult: {
          paymentKey: cancelResult.paymentKey,
          orderId: cancelResult.orderId,
          cancelAmount,
          status: cancelResult.status,
        },
      });

    } catch (cancelError) {
      console.error('결제 취소 실패:', cancelError);
      return NextResponse.json(
        { error: cancelError instanceof Error ? cancelError.message : '결제 취소에 실패했습니다' },
        { status: 400 }
      );
    }

  } catch (error) {
    console.error('결제 취소 API 오류:', error);
    return NextResponse.json(
      { error: '결제 취소 처리에 실패했습니다' },
      { status: 500 }
    );
  }
}