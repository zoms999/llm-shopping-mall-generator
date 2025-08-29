import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth-config';
import { prisma } from '@/lib/prisma';
import { z } from 'zod';
import { PaymentProcessor } from '@/lib/payment/payment-processor';

// 환불 요청 스키마
const refundRequestSchema = z.object({
  amount: z.number().min(0).optional(), // 부분 환불 금액 (전체 환불 시 생략)
  reason: z.string().min(1, '환불 사유를 입력해주세요').max(500, '환불 사유는 500자 이하로 입력해주세요'),
  notifyCustomer: z.boolean().optional().default(true), // 고객 이메일 알림 여부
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
    const validationResult = refundRequestSchema.safeParse(body);
    if (!validationResult.success) {
      return NextResponse.json(
        { 
          error: '입력 데이터가 올바르지 않습니다',
          details: validationResult.error.issues,
        },
        { status: 400 }
      );
    }

    const { amount, reason, notifyCustomer } = validationResult.data;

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

    // 결제 정보 확인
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
            items: true,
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

    // 환불 가능 상태 확인
    if (!['DONE', 'PARTIAL_CANCELED'].includes(payment.status)) {
      return NextResponse.json(
        { error: '환불할 수 없는 결제 상태입니다' },
        { status: 400 }
      );
    }

    // 이미 전체 환불된 경우
    if (payment.status === 'CANCELED') {
      return NextResponse.json(
        { error: '이미 전체 환불된 결제입니다' },
        { status: 400 }
      );
    }

    // 기존 환불 금액 계산
    const existingRefunds = await prisma.paymentCancel.findMany({
      where: { paymentId },
    });
    const totalRefunded = existingRefunds.reduce((sum, refund) => sum + refund.amount, 0);
    const remainingAmount = payment.amount - totalRefunded;

    // 환불 금액 검증
    const refundAmount = amount || remainingAmount;
    if (refundAmount > remainingAmount) {
      return NextResponse.json(
        { error: `환불 가능한 금액을 초과했습니다. 최대 환불 가능 금액: ${remainingAmount.toLocaleString()}원` },
        { status: 400 }
      );
    }

    if (refundAmount <= 0) {
      return NextResponse.json(
        { error: '환불 금액은 0보다 커야 합니다' },
        { status: 400 }
      );
    }

    // 환불 처리
    const processor = new PaymentProcessor();
    const refundResult = await processor.processRefund(
      paymentId,
      refundAmount,
      reason,
      session.user.id
    );

    if (!refundResult.success) {
      return NextResponse.json(
        { error: refundResult.error },
        { status: 400 }
      );
    }

    // 환불 완료 응답
    return NextResponse.json({
      success: true,
      message: '환불이 완료되었습니다',
      refund: {
        orderId: refundResult.orderId,
        refundAmount,
        remainingAmount: remainingAmount - refundAmount,
        isFullRefund: refundAmount === remainingAmount,
        processedAt: new Date().toISOString(),
      },
    });

  } catch (error) {
    console.error('환불 처리 API 오류:', error);
    return NextResponse.json(
      { error: '환불 처리에 실패했습니다' },
      { status: 500 }
    );
  }
}

// 환불 내역 조회
export async function GET(
  request: NextRequest,
  { params }: { params: { siteId: string; paymentId: string } }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: '인증이 필요합니다' }, { status: 401 });
    }

    const { siteId, paymentId } = params;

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

    // 환불 내역 조회
    const refunds = await prisma.paymentCancel.findMany({
      where: {
        payment: {
          id: paymentId,
          order: {
            siteId,
          },
        },
      },
      orderBy: {
        canceledAt: 'desc',
      },
    });

    // 결제 정보 조회
    const payment = await prisma.payment.findFirst({
      where: {
        id: paymentId,
        order: {
          siteId,
        },
      },
      select: {
        amount: true,
        status: true,
      },
    });

    if (!payment) {
      return NextResponse.json(
        { error: '결제 정보를 찾을 수 없습니다' },
        { status: 404 }
      );
    }

    // 환불 통계 계산
    const totalRefunded = refunds.reduce((sum, refund) => sum + refund.amount, 0);
    const remainingAmount = payment.amount - totalRefunded;

    return NextResponse.json({
      success: true,
      refunds: refunds.map(refund => ({
        id: refund.id,
        amount: refund.amount,
        reason: refund.reason,
        canceledBy: refund.canceledBy,
        canceledAt: refund.canceledAt,
      })),
      summary: {
        originalAmount: payment.amount,
        totalRefunded,
        remainingAmount,
        refundCount: refunds.length,
        canRefund: remainingAmount > 0 && ['DONE', 'PARTIAL_CANCELED'].includes(payment.status),
      },
    });

  } catch (error) {
    console.error('환불 내역 조회 오류:', error);
    return NextResponse.json(
      { error: '환불 내역 조회에 실패했습니다' },
      { status: 500 }
    );
  }
}