import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { z } from 'zod';
import { PaymentProcessor } from '@/lib/payment/payment-processor';

// 결제 초기화 요청 스키마
const initializePaymentSchema = z.object({
  items: z.array(z.object({
    productId: z.string(),
    quantity: z.number().min(1),
    price: z.number().min(0),
  })).min(1, '최소 1개의 상품이 필요합니다'),
  customerInfo: z.object({
    name: z.string().min(1, '고객명을 입력해주세요'),
    email: z.string().email('올바른 이메일을 입력해주세요'),
    phone: z.string().optional(),
  }),
  shippingAddress: z.object({
    name: z.string().min(1, '받는 분 이름을 입력해주세요'),
    address: z.string().min(1, '주소를 입력해주세요'),
    detailAddress: z.string().min(1, '상세주소를 입력해주세요'),
    postalCode: z.string().min(1, '우편번호를 입력해주세요'),
    phone: z.string().min(1, '연락처를 입력해주세요'),
  }),
  paymentMethod: z.enum(['CARD', 'TRANSFER', 'VIRTUAL_ACCOUNT', 'MOBILE_PHONE']).optional().default('CARD'),
  provider: z.enum(['toss', 'iamport']).optional().default('toss'),
});

export async function POST(
  request: NextRequest,
  { params }: { params: { siteId: string } }
) {
  try {
    const { siteId } = params;
    const body = await request.json();

    // 입력 데이터 검증
    const validationResult = initializePaymentSchema.safeParse(body);
    if (!validationResult.success) {
      return NextResponse.json(
        { 
          error: '입력 데이터가 올바르지 않습니다',
          details: validationResult.error.issues,
        },
        { status: 400 }
      );
    }

    const { items, customerInfo, shippingAddress, paymentMethod, provider } = validationResult.data;

    // PaymentProcessor를 사용하여 결제 요청 생성
    const processor = new PaymentProcessor();
    const result = await processor.createPaymentRequest({
      siteId,
      items,
      customerInfo,
      shippingAddress,
      paymentMethod,
      provider,
    });

    if (!result.success) {
      return NextResponse.json(
        { error: result.error },
        { status: 400 }
      );
    }

    return NextResponse.json({
      success: true,
      orderId: result.orderId,
      amount: result.amount,
      paymentKey: result.paymentKey,
      clientConfig: result.clientConfig,
    });

  } catch (error) {
    console.error('결제 초기화 오류:', error);
    return NextResponse.json(
      { error: '결제 초기화에 실패했습니다' },
      { status: 500 }
    );
  }
}