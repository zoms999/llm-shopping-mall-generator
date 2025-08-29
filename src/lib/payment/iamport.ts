import { PaymentProvider, PaymentRequest, PaymentResponse } from '@/types/payment';

export class IamportProvider implements PaymentProvider {
  name: 'iamport' = 'iamport';
  private impKey: string = '';
  private impSecret: string = '';
  private merchantId: string = '';
  private baseUrl = 'https://api.iamport.kr';
  private accessToken: string = '';

  initialize(config: { impKey: string; impSecret: string; merchantId: string }) {
    this.impKey = config.impKey;
    this.impSecret = config.impSecret;
    this.merchantId = config.merchantId;
  }

  private async getAccessToken(): Promise<string> {
    if (this.accessToken) {
      return this.accessToken;
    }

    try {
      const response = await fetch(`${this.baseUrl}/users/getToken`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          imp_key: this.impKey,
          imp_secret: this.impSecret,
        }),
      });

      if (!response.ok) {
        throw new Error('아임포트 토큰 발급에 실패했습니다');
      }

      const data = await response.json();
      this.accessToken = data.response.access_token;
      
      // 토큰 만료 시간 고려하여 자동 갱신 (보통 30분)
      setTimeout(() => {
        this.accessToken = '';
      }, 25 * 60 * 1000); // 25분 후 토큰 초기화

      return this.accessToken;
    } catch (error) {
      console.error('아임포트 토큰 발급 오류:', error);
      throw error;
    }
  }

  async createPayment(request: PaymentRequest): Promise<PaymentResponse> {
    try {
      // 아임포트는 클라이언트 사이드에서 결제창을 호출하므로
      // 서버에서는 결제 준비 상태만 반환
      return {
        success: true,
        orderId: request.orderId,
        amount: request.amount,
        status: 'READY',
        requestedAt: new Date().toISOString(),
      };
    } catch (error) {
      console.error('아임포트 결제 생성 오류:', error);
      throw new Error('결제 생성에 실패했습니다');
    }
  }

  async verifyPayment(paymentKey: string, orderId: string, amount: number): Promise<PaymentResponse> {
    try {
      const token = await this.getAccessToken();
      
      const response = await fetch(`${this.baseUrl}/payments/${paymentKey}`, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        throw new Error('결제 정보 조회에 실패했습니다');
      }

      const data = await response.json();
      const payment = data.response;

      // 결제 금액 검증
      if (payment.amount !== amount) {
        throw new Error('결제 금액이 일치하지 않습니다');
      }

      // 주문 ID 검증
      if (payment.merchant_uid !== orderId) {
        throw new Error('주문 ID가 일치하지 않습니다');
      }

      return {
        success: payment.status === 'paid',
        paymentKey: payment.imp_uid,
        orderId: payment.merchant_uid,
        amount: payment.amount,
        status: this.mapIamportStatus(payment.status),
        requestedAt: new Date(payment.started_at * 1000).toISOString(),
        approvedAt: payment.paid_at ? new Date(payment.paid_at * 1000).toISOString() : undefined,
        method: payment.pay_method,
        receipt: payment.receipt_url ? { url: payment.receipt_url } : undefined,
      };
    } catch (error) {
      console.error('아임포트 결제 검증 오류:', error);
      throw error;
    }
  }

  async cancelPayment(paymentKey: string, reason: string): Promise<PaymentResponse> {
    try {
      const token = await this.getAccessToken();
      
      const response = await fetch(`${this.baseUrl}/payments/cancel`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          imp_uid: paymentKey,
          reason: reason,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || '결제 취소에 실패했습니다');
      }

      const data = await response.json();
      const payment = data.response;
      
      return {
        success: true,
        paymentKey: payment.imp_uid,
        orderId: payment.merchant_uid,
        amount: payment.amount,
        status: this.mapIamportStatus(payment.status),
        requestedAt: new Date(payment.started_at * 1000).toISOString(),
        approvedAt: payment.cancelled_at ? new Date(payment.cancelled_at * 1000).toISOString() : undefined,
      };
    } catch (error) {
      console.error('아임포트 결제 취소 오류:', error);
      throw error;
    }
  }

  private mapIamportStatus(status: string): PaymentResponse['status'] {
    switch (status) {
      case 'ready':
        return 'READY';
      case 'paid':
        return 'DONE';
      case 'cancelled':
        return 'CANCELED';
      case 'failed':
        return 'ABORTED';
      default:
        return 'IN_PROGRESS';
    }
  }

  async getPayment(paymentKey: string): Promise<PaymentResponse> {
    try {
      const token = await this.getAccessToken();
      
      const response = await fetch(`${this.baseUrl}/payments/${paymentKey}`, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        throw new Error('결제 정보 조회에 실패했습니다');
      }

      const data = await response.json();
      const payment = data.response;
      
      return {
        success: payment.status === 'paid',
        paymentKey: payment.imp_uid,
        orderId: payment.merchant_uid,
        amount: payment.amount,
        status: this.mapIamportStatus(payment.status),
        requestedAt: new Date(payment.started_at * 1000).toISOString(),
        approvedAt: payment.paid_at ? new Date(payment.paid_at * 1000).toISOString() : undefined,
        method: payment.pay_method,
        receipt: payment.receipt_url ? { url: payment.receipt_url } : undefined,
      };
    } catch (error) {
      console.error('아임포트 결제 조회 오류:', error);
      throw error;
    }
  }
}