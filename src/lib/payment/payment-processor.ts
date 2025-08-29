import { prisma } from '@/lib/prisma';
import { getPaymentService } from './payment-service';
import { sendEmail } from '@/lib/email';
import { PaymentRequest, PaymentResponse } from '@/types/payment';

export interface OrderData {
  siteId: string;
  items: Array<{
    productId: string;
    quantity: number;
    price: number;
  }>;
  customerInfo: {
    name: string;
    email: string;
    phone?: string;
  };
  shippingAddress: {
    name: string;
    address: string;
    detailAddress: string;
    postalCode: string;
    phone: string;
  };
  paymentMethod: string;
  provider: string;
}

export interface PaymentProcessResult {
  success: boolean;
  orderId?: string;
  paymentKey?: string;
  amount?: number;
  clientConfig?: any;
  error?: string;
}

export class PaymentProcessor {
  
  /**
   * 결제 요청 생성 및 검증
   */
  async createPaymentRequest(orderData: OrderData): Promise<PaymentProcessResult> {
    try {
      // 1. 사이트 검증
      const site = await this.validateSite(orderData.siteId);
      if (!site) {
        return { success: false, error: '사이트를 찾을 수 없거나 비활성화되었습니다' };
      }

      // 2. 상품 검증 및 재고 확인
      const validationResult = await this.validateProducts(orderData.siteId, orderData.items);
      if (!validationResult.success) {
        return { success: false, error: validationResult.error };
      }

      // 3. 주문 생성
      const order = await this.createOrder(orderData, validationResult.products || [], validationResult.totalAmount || 0);

      // 4. 결제 요청 생성
      const paymentRequest = this.buildPaymentRequest(order, orderData);
      
      // 5. PG사 결제 요청
      const paymentService = getPaymentService();
      const paymentProvider = paymentService.getProvider(orderData.provider as 'toss' | 'iamport');
      const paymentResponse = await paymentProvider.createPayment(paymentRequest);

      // 6. 결제 정보 저장
      await this.savePaymentInfo(order.id, paymentResponse, orderData.provider, orderData.paymentMethod);

      // 7. 클라이언트 설정 반환
      const clientConfig = this.buildClientConfig(order, orderData, paymentResponse);

      return {
        success: true,
        orderId: order.id,
        paymentKey: paymentResponse.paymentKey,
        amount: validationResult.totalAmount,
        clientConfig,
      };

    } catch (error) {
      console.error('결제 요청 생성 오류:', error);
      return { 
        success: false, 
        error: error instanceof Error ? error.message : '결제 요청 생성에 실패했습니다' 
      };
    }
  }

  /**
   * 결제 완료 처리
   */
  async processPaymentSuccess(paymentKey: string, orderId: string, amount: number, provider: string): Promise<boolean> {
    try {
      // 1. 주문 조회
      const order = await prisma.order.findFirst({
        where: { id: orderId },
        include: {
          items: {
            include: { product: true }
          },
          payment: true,
          site: true,
        },
      });

      if (!order) {
        throw new Error('주문을 찾을 수 없습니다');
      }

      // 2. 결제 검증
      const paymentService = getPaymentService();
      const paymentProvider = paymentService.getProvider(provider as 'toss' | 'iamport');
      const paymentInfo = await paymentProvider.verifyPayment(paymentKey, orderId, amount);

      if (!paymentInfo.success || paymentInfo.status !== 'DONE') {
        throw new Error('결제 검증에 실패했습니다');
      }

      // 3. 트랜잭션으로 상태 업데이트
      await prisma.$transaction(async (tx) => {
        // 결제 정보 업데이트
        await tx.payment.update({
          where: { orderId },
          data: {
            paymentKey,
            status: 'DONE',
            approvedAt: paymentInfo.approvedAt ? new Date(paymentInfo.approvedAt) : new Date(),
            method: paymentInfo.method || order.paymentMethod,
            receiptUrl: paymentInfo.receipt?.url,
          },
        });

        // 주문 상태 업데이트
        await tx.order.update({
          where: { id: orderId },
          data: {
            status: 'COMPLETED',
            completedAt: new Date(),
          },
        });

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
      });

      // 4. 결제 완료 이메일 발송
      await this.sendPaymentSuccessEmail(order, paymentInfo);

      return true;

    } catch (error) {
      console.error('결제 완료 처리 오류:', error);
      return false;
    }
  }

  /**
   * 결제 실패 처리
   */
  async processPaymentFailure(orderId: string, reason?: string): Promise<boolean> {
    try {
      await prisma.order.update({
        where: { id: orderId },
        data: {
          status: 'FAILED',
        },
      });

      // 실패 이메일 발송 (선택사항)
      const order = await prisma.order.findUnique({
        where: { id: orderId },
        include: { site: true },
      });

      if (order) {
        await this.sendPaymentFailureEmail(order, reason);
      }

      return true;

    } catch (error) {
      console.error('결제 실패 처리 오류:', error);
      return false;
    }
  }

  /**
   * 환불 처리
   */
  async processRefund(paymentId: string, amount?: number, reason?: string, userId?: string): Promise<PaymentProcessResult> {
    try {
      // 1. 결제 정보 조회
      const payment = await prisma.payment.findFirst({
        where: { id: paymentId },
        include: {
          order: {
            include: {
              items: {
                include: { product: true }
              },
              site: true,
            },
          },
        },
      });

      if (!payment) {
        return { success: false, error: '결제 정보를 찾을 수 없습니다' };
      }

      if (payment.status !== 'DONE') {
        return { success: false, error: '환불할 수 없는 결제 상태입니다' };
      }

      // 2. 환불 금액 검증
      const refundAmount = amount || payment.amount;
      if (refundAmount > payment.amount) {
        return { success: false, error: '환불 금액이 결제 금액을 초과할 수 없습니다' };
      }

      // 3. PG사 환불 요청
      const paymentService = getPaymentService();
      const paymentProvider = paymentService.getProvider(payment.provider as 'toss' | 'iamport');
      const refundResult = await paymentProvider.cancelPayment(payment.paymentKey, reason || '관리자 요청');

      // 4. 트랜잭션으로 환불 처리
      await prisma.$transaction(async (tx) => {
        // 결제 상태 업데이트
        const newStatus = refundAmount === payment.amount ? 'CANCELED' : 'PARTIAL_CANCELED';
        await tx.payment.update({
          where: { id: paymentId },
          data: {
            status: newStatus,
            canceledAt: new Date(),
            cancelReason: reason,
          },
        });

        // 주문 상태 업데이트
        await tx.order.update({
          where: { id: payment.orderId },
          data: {
            status: newStatus === 'CANCELED' ? 'CANCELED' : 'PARTIAL_CANCELED',
            canceledAt: new Date(),
          },
        });

        // 재고 복원 (전체 환불 시에만)
        if (refundAmount === payment.amount) {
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

        // 환불 내역 기록
        await tx.paymentCancel.create({
          data: {
            paymentId,
            amount: refundAmount,
            reason: reason || '관리자 요청',
            canceledBy: userId || 'system',
            canceledAt: new Date(),
          },
        });
      });

      // 5. 환불 완료 이메일 발송
      await this.sendRefundEmail(payment.order, refundAmount, reason);

      return {
        success: true,
        orderId: payment.orderId,
        amount: refundAmount,
      };

    } catch (error) {
      console.error('환불 처리 오류:', error);
      return { 
        success: false, 
        error: error instanceof Error ? error.message : '환불 처리에 실패했습니다' 
      };
    }
  }

  // Private helper methods

  private async validateSite(siteId: string) {
    return await prisma.site.findFirst({
      where: {
        id: siteId,
        status: 'PUBLISHED',
      },
    });
  }

  private async validateProducts(siteId: string, items: Array<{ productId: string; quantity: number; price: number }>): Promise<{ success: boolean; error?: string; products?: any[]; totalAmount?: number }> {
    const productIds = items.map(item => item.productId);
    const products = await prisma.product.findMany({
      where: {
        id: { in: productIds },
        siteId,
        isActive: true,
      },
    });

    if (products.length !== productIds.length) {
      return { success: false, error: '일부 상품을 찾을 수 없거나 비활성화되었습니다' };
    }

    let totalAmount = 0;
    const validatedProducts = [];

    for (const item of items) {
      const product = products.find(p => p.id === item.productId);
      if (!product) {
        return { success: false, error: `상품을 찾을 수 없습니다: ${item.productId}` };
      }

      if (product.stock < item.quantity) {
        return { success: false, error: `재고가 부족합니다: ${product.title}` };
      }

      if (Math.abs(product.price - item.price) > 0.01) {
        return { success: false, error: `상품 가격이 변경되었습니다: ${product.title}` };
      }

      const itemTotal = product.price * item.quantity;
      totalAmount += itemTotal;

      validatedProducts.push({
        ...product,
        quantity: item.quantity,
        amount: itemTotal,
      });
    }

    return { success: true, products: validatedProducts, totalAmount };
  }

  private async createOrder(orderData: OrderData, products: any[], totalAmount: number) {
    const orderId = this.generateOrderId(orderData.siteId);

    return await prisma.order.create({
      data: {
        id: orderId,
        siteId: orderData.siteId,
        customerName: orderData.customerInfo.name,
        customerEmail: orderData.customerInfo.email,
        customerPhone: orderData.customerInfo.phone,
        shippingName: orderData.shippingAddress.name,
        shippingAddress: orderData.shippingAddress.address,
        shippingDetailAddress: orderData.shippingAddress.detailAddress,
        shippingPostalCode: orderData.shippingAddress.postalCode,
        shippingPhone: orderData.shippingAddress.phone,
        totalAmount,
        status: 'PENDING',
        paymentMethod: orderData.paymentMethod,
        paymentProvider: orderData.provider,
        items: {
          create: products.map(product => ({
            productId: product.id,
            title: product.title,
            price: product.price,
            quantity: product.quantity,
            amount: product.amount,
          })),
        },
      },
      include: {
        items: true,
      },
    });
  }

  private buildPaymentRequest(order: any, orderData: OrderData): PaymentRequest {
    return {
      orderId: order.id,
      amount: order.totalAmount,
      orderName: order.items.length === 1 
        ? order.items[0].title 
        : `${order.items[0].title} 외 ${order.items.length - 1}건`,
      customerName: orderData.customerInfo.name,
      customerEmail: orderData.customerInfo.email,
      customerPhone: orderData.customerInfo.phone,
      successUrl: `${process.env.NEXTAUTH_URL}/payment/success`,
      failUrl: `${process.env.NEXTAUTH_URL}/payment/fail`,
      paymentMethod: orderData.paymentMethod as any,
    };
  }

  private async savePaymentInfo(orderId: string, paymentResponse: PaymentResponse, provider: string, method: string) {
    await prisma.payment.create({
      data: {
        orderId,
        paymentKey: paymentResponse.paymentKey || '',
        provider,
        method,
        amount: paymentResponse.amount,
        status: paymentResponse.status,
        requestedAt: new Date(paymentResponse.requestedAt),
      },
    });
  }

  private buildClientConfig(order: any, orderData: OrderData, paymentResponse: PaymentResponse) {
    return {
      provider: orderData.provider,
      clientKey: orderData.provider === 'toss' ? process.env.TOSS_CLIENT_KEY : process.env.IAMPORT_KEY,
      orderId: order.id,
      amount: order.totalAmount,
      orderName: order.items.length === 1 
        ? order.items[0].title 
        : `${order.items[0].title} 외 ${order.items.length - 1}건`,
      customerName: orderData.customerInfo.name,
      customerEmail: orderData.customerInfo.email,
      customerPhone: orderData.customerInfo.phone,
      successUrl: `${process.env.NEXTAUTH_URL}/payment/success`,
      failUrl: `${process.env.NEXTAUTH_URL}/payment/fail`,
    };
  }

  private generateOrderId(siteId: string): string {
    const timestamp = Date.now();
    const random = Math.random().toString(36).substring(2, 8);
    return `${siteId}_${timestamp}_${random}`;
  }

  private async sendPaymentSuccessEmail(order: any, paymentInfo: PaymentResponse) {
    try {
      const emailContent = `
        <h2>결제가 완료되었습니다</h2>
        <p>안녕하세요 ${order.customerName}님,</p>
        <p>주문하신 상품의 결제가 성공적으로 완료되었습니다.</p>
        
        <h3>주문 정보</h3>
        <ul>
          <li>주문번호: ${order.id}</li>
          <li>결제금액: ${order.totalAmount.toLocaleString()}원</li>
          <li>결제방법: ${paymentInfo.method}</li>
          <li>결제일시: ${paymentInfo.approvedAt}</li>
        </ul>

        <h3>배송 정보</h3>
        <ul>
          <li>받는분: ${order.shippingName}</li>
          <li>주소: (${order.shippingPostalCode}) ${order.shippingAddress} ${order.shippingDetailAddress}</li>
          <li>연락처: ${order.shippingPhone}</li>
        </ul>

        <p>상품 준비가 완료되면 배송 안내 메일을 보내드리겠습니다.</p>
        <p>감사합니다.</p>
      `;

      await sendEmail({
        to: order.customerEmail,
        subject: `[${order.site.name}] 결제 완료 안내`,
        html: emailContent,
      });
    } catch (error) {
      console.error('결제 완료 이메일 발송 오류:', error);
    }
  }

  private async sendPaymentFailureEmail(order: any, reason?: string) {
    try {
      const emailContent = `
        <h2>결제가 실패했습니다</h2>
        <p>안녕하세요 ${order.customerName}님,</p>
        <p>주문하신 상품의 결제가 실패했습니다.</p>
        
        <h3>주문 정보</h3>
        <ul>
          <li>주문번호: ${order.id}</li>
          <li>결제금액: ${order.totalAmount.toLocaleString()}원</li>
          ${reason ? `<li>실패 사유: ${reason}</li>` : ''}
        </ul>

        <p>다시 결제를 시도하시거나 문의사항이 있으시면 고객센터로 연락해주세요.</p>
        <p>감사합니다.</p>
      `;

      await sendEmail({
        to: order.customerEmail,
        subject: `[${order.site.name}] 결제 실패 안내`,
        html: emailContent,
      });
    } catch (error) {
      console.error('결제 실패 이메일 발송 오류:', error);
    }
  }

  private async sendRefundEmail(order: any, refundAmount: number, reason?: string) {
    try {
      const emailContent = `
        <h2>환불이 완료되었습니다</h2>
        <p>안녕하세요 ${order.customerName}님,</p>
        <p>요청하신 환불이 완료되었습니다.</p>
        
        <h3>환불 정보</h3>
        <ul>
          <li>주문번호: ${order.id}</li>
          <li>환불금액: ${refundAmount.toLocaleString()}원</li>
          ${reason ? `<li>환불 사유: ${reason}</li>` : ''}
        </ul>

        <p>환불 금액은 결제하신 수단으로 3-5영업일 내에 처리됩니다.</p>
        <p>감사합니다.</p>
      `;

      await sendEmail({
        to: order.customerEmail,
        subject: `[${order.site.name}] 환불 완료 안내`,
        html: emailContent,
      });
    } catch (error) {
      console.error('환불 완료 이메일 발송 오류:', error);
    }
  }
}