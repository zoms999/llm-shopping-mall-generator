import { PaymentProvider, PaymentRequest, PaymentResponse } from '@/types/payment';

export class TossPaymentsProvider implements PaymentProvider {
  name: 'toss' = 'toss';
  private clientKey: string = '';
  private secretKey: string = '';
  private baseUrl = 'https://api.tosspayments.com/v1';

  initialize(config: { clientKey: string; secretKey: string }) {
    this.clientKey = config.clientKey;
    this.secretKey = config.secretKey;
  }

  async createPayment(request: PaymentRequest): Promise<PaymentResponse> {
    try {
      // Toss Payments는 클라이언트 사이드에서 결제창을 호출하므로
      // 서버에서는 결제 준비 상태만 반환
      return {
        success: true,
        orderId: request.orderId,
        amount: request.amount,
        status: 'READY',
        requestedAt: new Date().toISOString(),
      };
    } catch (error) {
      console.error('Toss Payments 결제 생성 오류:', error);
      throw new Error('결제 생성에 실패했습니다');
    }
  }

  async verifyPayment(paymentKey: string, orderId: string, amount: number): Promise<PaymentResponse> {
    try {
      const response = await fetch(`${this.baseUrl}/payments/confirm`, {
        method: 'POST',
        headers: {
          'Authorization': `Basic ${Buffer.from(`${this.secretKey}:`).toString('base64')}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          paymentKey,
          orderId,
          amount,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || '결제 승인에 실패했습니다');
      }

      const data = await response.json();
      
      return {
        success: true,
        paymentKey: data.paymentKey,
        orderId: data.orderId,
        amount: data.totalAmount,
        status: data.status,
        requestedAt: data.requestedAt,
        approvedAt: data.approvedAt,
        method: data.method,
        receipt: data.receipt,
      };
    } catch (error) {
      console.error('Toss Payments 결제 검증 오류:', error);
      throw error;
    }
  }

  async cancelPayment(paymentKey: string, reason: string): Promise<PaymentResponse> {
    try {
      const response = await fetch(`${this.baseUrl}/payments/${paymentKey}/cancel`, {
        method: 'POST',
        headers: {
          'Authorization': `Basic ${Buffer.from(`${this.secretKey}:`).toString('base64')}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          cancelReason: reason,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || '결제 취소에 실패했습니다');
      }

      const data = await response.json();
      
      return {
        success: true,
        paymentKey: data.paymentKey,
        orderId: data.orderId,
        amount: data.totalAmount,
        status: data.status,
        requestedAt: data.requestedAt,
        approvedAt: data.approvedAt,
      };
    } catch (error) {
      console.error('Toss Payments 결제 취소 오류:', error);
      throw error;
    }
  }

  async getPayment(paymentKey: string): Promise<PaymentResponse> {
    try {
      const response = await fetch(`${this.baseUrl}/payments/${paymentKey}`, {
        method: 'GET',
        headers: {
          'Authorization': `Basic ${Buffer.from(`${this.secretKey}:`).toString('base64')}`,
        },
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || '결제 정보 조회에 실패했습니다');
      }

      const data = await response.json();
      
      return {
        success: true,
        paymentKey: data.paymentKey,
        orderId: data.orderId,
        amount: data.totalAmount,
        status: data.status,
        requestedAt: data.requestedAt,
        approvedAt: data.approvedAt,
        method: data.method,
        receipt: data.receipt,
      };
    } catch (error) {
      console.error('Toss Payments 결제 조회 오류:', error);
      throw error;
    }
  }
}