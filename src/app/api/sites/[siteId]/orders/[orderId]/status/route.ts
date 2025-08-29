import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth-config';
import { prisma } from '@/lib/prisma';
import { z } from 'zod';
import { sendEmail } from '@/lib/email';
import { triggerOrderStatusChangeNotification } from '@/lib/notification-triggers';

// 주문 상태 업데이트 스키마
const updateStatusSchema = z.object({
  status: z.enum(['PENDING', 'PROCESSING', 'COMPLETED', 'SHIPPED', 'DELIVERED', 'CANCELED', 'FAILED']),
  reason: z.string().optional(),
  notifyCustomer: z.boolean().optional().default(true),
});

// 주문 상태 업데이트 (PATCH)
export async function PATCH(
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
    const validationResult = updateStatusSchema.safeParse(body);
    if (!validationResult.success) {
      return NextResponse.json(
        { 
          error: '입력 데이터가 올바르지 않습니다',
          details: validationResult.error.issues,
        },
        { status: 400 }
      );
    }

    const { status, reason, notifyCustomer } = validationResult.data;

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

    // 현재 주문 조회
    const currentOrder = await prisma.order.findFirst({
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

    if (!currentOrder) {
      return NextResponse.json(
        { error: '주문을 찾을 수 없습니다' },
        { status: 404 }
      );
    }

    // 상태 변경 유효성 검사
    const validTransitions = getValidStatusTransitions(currentOrder.status);
    if (!validTransitions.includes(status)) {
      return NextResponse.json(
        { 
          error: `현재 상태(${currentOrder.status})에서 ${status}로 변경할 수 없습니다`,
          validTransitions,
        },
        { status: 400 }
      );
    }

    // 주문 상태 업데이트
    const updatedOrder = await prisma.order.update({
      where: { id: orderId },
      data: {
        status,
        completedAt: status === 'COMPLETED' ? new Date() : currentOrder.completedAt,
        canceledAt: status === 'CANCELED' ? new Date() : currentOrder.canceledAt,
        updatedAt: new Date(),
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

    // 상태 변경 히스토리 기록
    await prisma.$executeRaw`
      INSERT INTO order_status_history (order_id, previous_status, new_status, reason, changed_by, changed_at)
      VALUES (${orderId}, ${currentOrder.status}, ${status}, ${reason || ''}, ${session.user.id}, NOW())
    `;

    // 새로운 알림 시스템을 통한 고객 알림
    if (notifyCustomer) {
      try {
        await triggerOrderStatusChangeNotification(orderId, currentOrder.status, status);
      } catch (notificationError) {
        console.error('주문 상태 변경 알림 발송 오류:', notificationError);
        // 알림 발송 실패는 전체 프로세스를 중단하지 않음
      }
    }

    // 기존 이메일 시스템도 백업으로 유지
    if (notifyCustomer) {
      try {
        await sendOrderStatusUpdateEmail(updatedOrder, currentOrder.status, status, reason);
      } catch (emailError) {
        console.error('기존 이메일 발송 오류:', emailError);
      }
    }

    return NextResponse.json({
      success: true,
      message: '주문 상태가 업데이트되었습니다',
      order: {
        id: updatedOrder.id,
        status: updatedOrder.status,
        previousStatus: currentOrder.status,
        updatedAt: updatedOrder.updatedAt,
        completedAt: updatedOrder.completedAt,
        canceledAt: updatedOrder.canceledAt,
      },
    });

  } catch (error) {
    console.error('주문 상태 업데이트 오류:', error);
    return NextResponse.json(
      { error: '주문 상태 업데이트에 실패했습니다' },
      { status: 500 }
    );
  }
}

// 유효한 상태 전환 규칙
function getValidStatusTransitions(currentStatus: string): string[] {
  const transitions: Record<string, string[]> = {
    'PENDING': ['PROCESSING', 'CANCELED'],
    'PROCESSING': ['COMPLETED', 'SHIPPED', 'CANCELED'],
    'COMPLETED': ['SHIPPED', 'CANCELED'],
    'SHIPPED': ['DELIVERED', 'CANCELED'],
    'DELIVERED': [], // 배송 완료 후에는 상태 변경 불가
    'CANCELED': [], // 취소된 주문은 상태 변경 불가
    'FAILED': ['PENDING'], // 실패한 주문은 다시 대기 상태로만 변경 가능
    'PARTIAL_CANCELED': ['CANCELED'], // 부분 취소에서 전체 취소로만 변경 가능
  };

  return transitions[currentStatus] || [];
}

// 주문 상태 변경 이메일 발송
async function sendOrderStatusUpdateEmail(
  order: any,
  previousStatus: string,
  newStatus: string,
  reason?: string
) {
  const statusMessages: Record<string, { title: string; message: string }> = {
    'PROCESSING': {
      title: '주문이 처리 중입니다',
      message: '주문하신 상품을 준비하고 있습니다.',
    },
    'COMPLETED': {
      title: '주문 처리가 완료되었습니다',
      message: '상품 준비가 완료되어 곧 배송될 예정입니다.',
    },
    'SHIPPED': {
      title: '상품이 발송되었습니다',
      message: '주문하신 상품이 배송 중입니다.',
    },
    'DELIVERED': {
      title: '배송이 완료되었습니다',
      message: '주문하신 상품이 성공적으로 배송되었습니다.',
    },
    'CANCELED': {
      title: '주문이 취소되었습니다',
      message: '주문이 취소되었습니다. 결제하신 금액은 환불 처리됩니다.',
    },
  };

  const statusInfo = statusMessages[newStatus];
  if (!statusInfo) return;

  const emailContent = `
    <h2>${statusInfo.title}</h2>
    <p>안녕하세요 ${order.customerName}님,</p>
    <p>${statusInfo.message}</p>
    
    <h3>주문 정보</h3>
    <ul>
      <li>주문번호: ${order.id}</li>
      <li>주문 상태: ${getStatusDisplayName(newStatus)}</li>
      <li>주문 금액: ${order.totalAmount.toLocaleString()}원</li>
      <li>변경 일시: ${new Date().toLocaleString('ko-KR')}</li>
      ${reason ? `<li>변경 사유: ${reason}</li>` : ''}
    </ul>

    <h3>주문 상품</h3>
    <ul>
      ${order.items.map((item: any) => `
        <li>${item.title} - ${item.quantity}개 (${item.amount.toLocaleString()}원)</li>
      `).join('')}
    </ul>

    ${newStatus === 'SHIPPED' ? `
      <h3>배송 정보</h3>
      <ul>
        <li>받는분: ${order.shippingName}</li>
        <li>배송지: (${order.shippingPostalCode}) ${order.shippingAddress} ${order.shippingDetailAddress}</li>
        <li>연락처: ${order.shippingPhone}</li>
      </ul>
    ` : ''}

    <p>문의사항이 있으시면 고객센터로 연락해주세요.</p>
    <p>감사합니다.</p>
  `;

  await sendEmail({
    to: order.customerEmail,
    subject: `[${order.site.name}] ${statusInfo.title}`,
    html: emailContent,
  });
}

// 상태 표시명 변환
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