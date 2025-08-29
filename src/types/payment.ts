// 결제 관련 타입 정의

export interface PaymentRequest {
  orderId: string;
  amount: number;
  orderName: string;
  customerName: string;
  customerEmail: string;
  customerPhone?: string;
  successUrl: string;
  failUrl: string;
  paymentMethod?: 'CARD' | 'TRANSFER' | 'VIRTUAL_ACCOUNT' | 'MOBILE_PHONE' | 'CULTURE_GIFT_CERTIFICATE';
}

export interface TossPaymentRequest extends PaymentRequest {
  clientKey: string;
}

export interface IamportPaymentRequest extends PaymentRequest {
  pg: string;
  payMethod: 'card' | 'trans' | 'vbank' | 'phone' | 'cultureland';
  merchantUid: string;
  name: string;
  buyerName: string;
  buyerEmail: string;
  buyerTel?: string;
}

export interface PaymentResponse {
  success: boolean;
  paymentKey?: string;
  orderId: string;
  amount: number;
  status: 'READY' | 'IN_PROGRESS' | 'WAITING_FOR_DEPOSIT' | 'DONE' | 'CANCELED' | 'PARTIAL_CANCELED' | 'ABORTED' | 'EXPIRED';
  requestedAt: string;
  approvedAt?: string;
  method?: string;
  receipt?: {
    url: string;
  };
  failure?: {
    code: string;
    message: string;
  };
}

export interface WebhookPayload {
  eventType: 'PAYMENT_CONFIRMED' | 'PAYMENT_CANCELED' | 'PAYMENT_FAILED';
  data: {
    paymentKey: string;
    orderId: string;
    status: string;
    totalAmount: number;
    method: string;
    requestedAt: string;
    approvedAt?: string;
    receipt?: {
      url: string;
    };
  };
}

export interface PaymentProvider {
  name: 'toss' | 'iamport';
  initialize(config: any): void;
  createPayment(request: PaymentRequest): Promise<PaymentResponse>;
  verifyPayment(paymentKey: string, orderId: string, amount: number): Promise<PaymentResponse>;
  cancelPayment(paymentKey: string, reason: string): Promise<PaymentResponse>;
}

export interface PaymentConfig {
  toss?: {
    clientKey: string;
    secretKey: string;
    webhookSecret?: string;
  };
  iamport?: {
    impKey: string;
    impSecret: string;
    merchantId: string;
  };
}