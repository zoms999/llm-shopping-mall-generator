import { PaymentProvider, PaymentConfig } from '@/types/payment';
import { TossPaymentsProvider } from './toss-payments';
import { IamportProvider } from './iamport';

export class PaymentService {
  private providers: Map<string, PaymentProvider> = new Map();
  private defaultProvider: string = 'toss';

  constructor(config: PaymentConfig) {
    this.initializeProviders(config);
  }

  private initializeProviders(config: PaymentConfig) {
    // Toss Payments 초기화
    if (config.toss?.clientKey && config.toss?.secretKey) {
      const tossProvider = new TossPaymentsProvider();
      tossProvider.initialize({
        clientKey: config.toss.clientKey,
        secretKey: config.toss.secretKey,
      });
      this.providers.set('toss', tossProvider);
    }

    // 아임포트 초기화
    if (config.iamport?.impKey && config.iamport?.impSecret && config.iamport?.merchantId) {
      const iamportProvider = new IamportProvider();
      iamportProvider.initialize({
        impKey: config.iamport.impKey,
        impSecret: config.iamport.impSecret,
        merchantId: config.iamport.merchantId,
      });
      this.providers.set('iamport', iamportProvider);
    }

    // 기본 제공자 설정
    if (this.providers.has('toss')) {
      this.defaultProvider = 'toss';
    } else if (this.providers.has('iamport')) {
      this.defaultProvider = 'iamport';
    }
  }

  getProvider(name?: string): PaymentProvider {
    const providerName = name || this.defaultProvider;
    const provider = this.providers.get(providerName);
    
    if (!provider) {
      throw new Error(`결제 제공자 '${providerName}'를 찾을 수 없습니다`);
    }
    
    return provider;
  }

  getAvailableProviders(): string[] {
    return Array.from(this.providers.keys());
  }

  setDefaultProvider(name: string) {
    if (!this.providers.has(name)) {
      throw new Error(`결제 제공자 '${name}'를 찾을 수 없습니다`);
    }
    this.defaultProvider = name;
  }
}

// 싱글톤 인스턴스
let paymentServiceInstance: PaymentService | null = null;

export function getPaymentService(): PaymentService {
  if (!paymentServiceInstance) {
    const config: PaymentConfig = {
      toss: {
        clientKey: process.env.TOSS_CLIENT_KEY || '',
        secretKey: process.env.TOSS_SECRET_KEY || '',
        webhookSecret: process.env.TOSS_WEBHOOK_SECRET,
      },
      iamport: {
        impKey: process.env.IAMPORT_KEY || '',
        impSecret: process.env.IAMPORT_SECRET || '',
        merchantId: process.env.IAMPORT_MERCHANT_ID || '',
      },
    };

    paymentServiceInstance = new PaymentService(config);
  }

  return paymentServiceInstance;
}

// 결제 금액 검증 유틸리티
export function validatePaymentAmount(amount: number): boolean {
  return amount > 0 && amount <= 100000000; // 최대 1억원
}

// 주문 ID 생성 유틸리티
export function generateOrderId(siteId: string): string {
  const timestamp = Date.now();
  const random = Math.random().toString(36).substring(2, 8);
  return `${siteId}_${timestamp}_${random}`;
}

// 결제 방법 검증
export function validatePaymentMethod(method: string): boolean {
  const validMethods = ['CARD', 'TRANSFER', 'VIRTUAL_ACCOUNT', 'MOBILE_PHONE', 'CULTURE_GIFT_CERTIFICATE'];
  return validMethods.includes(method);
}