import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { getServerSession } from 'next-auth';
import { prisma } from '@/lib/prisma';

// Import payment-related API routes
import { POST as initializePayment } from '@/app/api/sites/[siteId]/payments/initialize/route';
import { POST as handleWebhook } from '@/app/api/sites/[siteId]/payments/webhook/route';
import { POST as processRefund } from '@/app/api/sites/[siteId]/payments/[paymentId]/refund/route';
import { POST as cancelPayment } from '@/app/api/sites/[siteId]/payments/[paymentId]/cancel/route';

// Mock dependencies
vi.mock('next-auth', () => ({
  getServerSession: vi.fn(),
}));

vi.mock('@/lib/prisma', () => ({
  prisma: {
    $transaction: vi.fn(),
    user: {
      findUnique: vi.fn(),
    },
    site: {
      findFirst: vi.fn(),
      findUnique: vi.fn(),
    },
    order: {
      create: vi.fn(),
      findFirst: vi.fn(),
      findUnique: vi.fn(),
      update: vi.fn(),
    },
    orderItem: {
      createMany: vi.fn(),
    },
    payment: {
      create: vi.fn(),
      findUnique: vi.fn(),
      update: vi.fn(),
    },
    product: {
      findMany: vi.fn(),
      update: vi.fn(),
    },
    paymentCancel: {
      create: vi.fn(),
    },
  },
}));

vi.mock('@/lib/payment/payment-service', () => ({
  getPaymentService: vi.fn(() => ({
    getProvider: vi.fn((provider) => ({
      initializePayment: vi.fn().mockResolvedValue({
        paymentKey: 'test-payment-key',
        paymentUrl: 'https://payment.test.com/pay',
        status: 'READY'
      }),
      verifyPayment: vi.fn().mockResolvedValue({
        status: 'DONE',
        approvedAt: new Date().toISOString(),
        method: '신용카드',
        receipt: { url: 'https://receipt.test.com' }
      }),
      cancelPayment: vi.fn().mockResolvedValue({
        status: 'CANCELED',
        canceledAt: new Date().toISOString(),
        cancelReason: '고객 요청'
      }),
      refundPayment: vi.fn().mockResolvedValue({
        status: 'REFUNDED',
        refundedAt: new Date().toISOString(),
        refundAmount: 50000
      })
    }))
  }))
}));

vi.mock('@/lib/notification-triggers', () => ({
  triggerPaymentCompletedNotification: vi.fn(),
  triggerPaymentFailedNotification: vi.fn(),
  triggerOrderCompletedNotification: vi.fn(),
}));

describe('Payment System Integration Tests', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    
    // Default successful session
    (getServerSession as any).mockResolvedValue({
      user: { email: 'customer@example.com' }
    });

    // Default user lookup
    (prisma.user.findUnique as any).mockResolvedValue({
      id: 'customer-1',
      email: 'customer@example.com'
    });

    // Default site
    (prisma.site.findUnique as any).mockResolvedValue({
      id: 'site-1',
      name: '테스트 쇼핑몰',
      slug: 'test-shop',
      status: 'PUBLISHED'
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('Payment Initialization', () => {
    it('유효한 주문으로 결제를 성공적으로 초기화해야 함', async () => {
      // Mock products
      (prisma.product.findMany as any).mockResolvedValue([
        {
          id: 'product-1',
          title: '테스트 상품',
          price: 25000,
          stock: 10
        }
      ]);

      // Mock order creation
      (prisma.order.create as any).mockResolvedValue({
        id: 'order-1',
        siteId: 'site-1',
        customerEmail: 'customer@example.com',
        customerName: '홍길동',
        totalAmount: 50000,
        paymentMethod: 'card',
        paymentProvider: 'toss'
      });

      // Mock payment creation
      (prisma.payment.create as any).mockResolvedValue({
        id: 'payment-1',
        orderId: 'order-1',
        paymentKey: 'test-payment-key',
        amount: 50000,
        status: 'READY'
      });

      const request = new NextRequest('http://localhost/api/sites/site-1/payments/initialize', {
        method: 'POST',
        body: JSON.stringify({
          items: [
            { productId: 'product-1', quantity: 2 }
          ],
          customerInfo: {
            name: '홍길동',
            email: 'customer@example.com',
            phone: '010-1234-5678'
          },
          shippingInfo: {
            name: '홍길동',
            address: '서울시 강남구',
            detailAddress: '123번지',
            postalCode: '12345',
            phone: '010-1234-5678'
          },
          paymentMethod: 'card',
          paymentProvider: 'toss'
        })
      });

      const response = await initializePayment(request, { params: { siteId: 'site-1' } });
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.success).toBe(true);
      expect(data.paymentUrl).toBeDefined();
      expect(data.orderId).toBe('order-1');
      expect(data.paymentKey).toBe('test-payment-key');
    });

    it('재고가 부족한 상품은 주문을 거부해야 함', async () => {
      (prisma.product.findMany as any).mockResolvedValue([
        {
          id: 'product-1',
          title: '테스트 상품',
          price: 25000,
          stock: 1 // 재고 부족
        }
      ]);

      const request = new NextRequest('http://localhost/api/sites/site-1/payments/initialize', {
        method: 'POST',
        body: JSON.stringify({
          items: [
            { productId: 'product-1', quantity: 5 } // 재고보다 많은 수량
          ],
          customerInfo: {
            name: '홍길동',
            email: 'customer@example.com',
            phone: '010-1234-5678'
          },
          shippingInfo: {
            name: '홍길동',
            address: '서울시 강남구',
            detailAddress: '123번지',
            postalCode: '12345',
            phone: '010-1234-5678'
          },
          paymentMethod: 'card',
          paymentProvider: 'toss'
        })
      });

      const response = await initializePayment(request, { params: { siteId: 'site-1' } });
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toContain('재고가 부족');
    });

    it('존재하지 않는 상품은 주문을 거부해야 함', async () => {
      (prisma.product.findMany as any).mockResolvedValue([]); // 상품 없음

      const request = new NextRequest('http://localhost/api/sites/site-1/payments/initialize', {
        method: 'POST',
        body: JSON.stringify({
          items: [
            { productId: 'nonexistent-product', quantity: 1 }
          ],
          customerInfo: {
            name: '홍길동',
            email: 'customer@example.com',
            phone: '010-1234-5678'
          },
          shippingInfo: {
            name: '홍길동',
            address: '서울시 강남구',
            detailAddress: '123번지',
            postalCode: '12345',
            phone: '010-1234-5678'
          },
          paymentMethod: 'card',
          paymentProvider: 'toss'
        })
      });

      const response = await initializePayment(request, { params: { siteId: 'site-1' } });
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toContain('상품을 찾을 수 없습니다');
    });

    it('잘못된 입력 데이터는 400 오류를 반환해야 함', async () => {
      const request = new NextRequest('http://localhost/api/sites/site-1/payments/initialize', {
        method: 'POST',
        body: JSON.stringify({
          items: [], // 빈 아이템 배열
          customerInfo: {
            name: '', // 빈 이름
            email: 'invalid-email', // 잘못된 이메일
            phone: '123' // 잘못된 전화번호
          }
        })
      });

      const response = await initializePayment(request, { params: { siteId: 'site-1' } });

      expect(response.status).toBe(400);
    });
  });

  describe('Payment Webhook Processing', () => {
    it('결제 완료 웹훅을 성공적으로 처리해야 함', async () => {
      // Mock order with items
      (prisma.order.findFirst as any).mockResolvedValue({
        id: 'order-1',
        siteId: 'site-1',
        totalAmount: 50000,
        status: 'PENDING',
        items: [
          {
            productId: 'product-1',
            quantity: 2,
            product: { id: 'product-1', stock: 10 }
          }
        ]
      });

      // Mock transaction
      (prisma.$transaction as any).mockImplementation(async (callback) => {
        return await callback({
          payment: {
            update: vi.fn().mockResolvedValue({
              id: 'payment-1',
              status: 'DONE'
            })
          },
          order: {
            update: vi.fn().mockResolvedValue({
              id: 'order-1',
              status: 'COMPLETED'
            })
          },
          product: {
            update: vi.fn().mockResolvedValue({
              id: 'product-1',
              stock: 8
            })
          }
        });
      });

      const webhookData = {
        eventType: 'PAYMENT_CONFIRMED',
        data: {
          paymentKey: 'test-payment-key',
          orderId: 'order-1',
          status: 'DONE'
        }
      };

      const request = new NextRequest('http://localhost/api/sites/site-1/payments/webhook', {
        method: 'POST',
        body: JSON.stringify(webhookData),
        headers: {
          'x-payment-provider': 'toss'
        }
      });

      const response = await handleWebhook(request, { params: { siteId: 'site-1' } });
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.success).toBe(true);
      expect(data.orderId).toBe('order-1');
      expect(data.status).toBe('DONE');
    });

    it('결제 실패 웹훅을 성공적으로 처리해야 함', async () => {
      (prisma.order.findFirst as any).mockResolvedValue({
        id: 'order-1',
        siteId: 'site-1',
        totalAmount: 50000,
        status: 'PENDING'
      });

      (prisma.$transaction as any).mockImplementation(async (callback) => {
        return await callback({
          payment: {
            update: vi.fn().mockResolvedValue({
              id: 'payment-1',
              status: 'FAILED'
            })
          },
          order: {
            update: vi.fn().mockResolvedValue({
              id: 'order-1',
              status: 'FAILED'
            })
          }
        });
      });

      const webhookData = {
        eventType: 'PAYMENT_FAILED',
        data: {
          paymentKey: 'test-payment-key',
          orderId: 'order-1',
          status: 'FAILED'
        }
      };

      const request = new NextRequest('http://localhost/api/sites/site-1/payments/webhook', {
        method: 'POST',
        body: JSON.stringify(webhookData),
        headers: {
          'x-payment-provider': 'toss'
        }
      });

      const response = await handleWebhook(request, { params: { siteId: 'site-1' } });
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.success).toBe(true);
    });

    it('존재하지 않는 주문의 웹훅은 404 오류를 반환해야 함', async () => {
      (prisma.order.findFirst as any).mockResolvedValue(null);

      const webhookData = {
        eventType: 'PAYMENT_CONFIRMED',
        data: {
          paymentKey: 'test-payment-key',
          orderId: 'nonexistent-order'
        }
      };

      const request = new NextRequest('http://localhost/api/sites/site-1/payments/webhook', {
        method: 'POST',
        body: JSON.stringify(webhookData)
      });

      const response = await handleWebhook(request, { params: { siteId: 'site-1' } });

      expect(response.status).toBe(404);
    });

    it('이미 처리된 결제의 웹훅은 중복 처리를 방지해야 함', async () => {
      (prisma.order.findFirst as any).mockResolvedValue({
        id: 'order-1',
        siteId: 'site-1',
        status: 'COMPLETED' // 이미 완료된 주문
      });

      const webhookData = {
        eventType: 'PAYMENT_CONFIRMED',
        data: {
          paymentKey: 'test-payment-key',
          orderId: 'order-1'
        }
      };

      const request = new NextRequest('http://localhost/api/sites/site-1/payments/webhook', {
        method: 'POST',
        body: JSON.stringify(webhookData)
      });

      const response = await handleWebhook(request, { params: { siteId: 'site-1' } });
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.message).toContain('이미 처리된 결제');
    });
  });

  describe('Payment Cancellation', () => {
    it('결제를 성공적으로 취소해야 함', async () => {
      (prisma.payment.findUnique as any).mockResolvedValue({
        id: 'payment-1',
        orderId: 'order-1',
        paymentKey: 'test-payment-key',
        status: 'DONE',
        amount: 50000,
        order: {
          id: 'order-1',
          siteId: 'site-1',
          status: 'COMPLETED'
        }
      });

      (prisma.payment.update as any).mockResolvedValue({
        id: 'payment-1',
        status: 'CANCELED'
      });

      (prisma.paymentCancel.create as any).mockResolvedValue({
        id: 'cancel-1',
        paymentId: 'payment-1',
        amount: 50000,
        reason: '고객 요청'
      });

      const request = new NextRequest('http://localhost/api/sites/site-1/payments/payment-1/cancel', {
        method: 'POST',
        body: JSON.stringify({
          reason: '고객 요청',
          cancelAmount: 50000
        })
      });

      const response = await cancelPayment(request, { 
        params: { siteId: 'site-1', paymentId: 'payment-1' } 
      });
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.success).toBe(true);
      expect(data.message).toContain('취소되었습니다');
    });

    it('이미 취소된 결제는 다시 취소할 수 없어야 함', async () => {
      (prisma.payment.findUnique as any).mockResolvedValue({
        id: 'payment-1',
        status: 'CANCELED', // 이미 취소됨
        order: {
          siteId: 'site-1'
        }
      });

      const request = new NextRequest('http://localhost/api/sites/site-1/payments/payment-1/cancel', {
        method: 'POST',
        body: JSON.stringify({
          reason: '고객 요청',
          cancelAmount: 50000
        })
      });

      const response = await cancelPayment(request, { 
        params: { siteId: 'site-1', paymentId: 'payment-1' } 
      });

      expect(response.status).toBe(400);
    });
  });

  describe('Payment Refund', () => {
    it('결제를 성공적으로 환불해야 함', async () => {
      (prisma.payment.findUnique as any).mockResolvedValue({
        id: 'payment-1',
        orderId: 'order-1',
        paymentKey: 'test-payment-key',
        status: 'DONE',
        amount: 50000,
        order: {
          id: 'order-1',
          siteId: 'site-1',
          status: 'DELIVERED'
        }
      });

      (prisma.payment.update as any).mockResolvedValue({
        id: 'payment-1',
        status: 'REFUNDED'
      });

      const request = new NextRequest('http://localhost/api/sites/site-1/payments/payment-1/refund', {
        method: 'POST',
        body: JSON.stringify({
          reason: '상품 불량',
          refundAmount: 25000 // 부분 환불
        })
      });

      const response = await processRefund(request, { 
        params: { siteId: 'site-1', paymentId: 'payment-1' } 
      });
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.success).toBe(true);
      expect(data.message).toContain('환불이 처리되었습니다');
    });

    it('환불 금액이 결제 금액을 초과하면 거부해야 함', async () => {
      (prisma.payment.findUnique as any).mockResolvedValue({
        id: 'payment-1',
        status: 'DONE',
        amount: 50000,
        order: {
          siteId: 'site-1'
        }
      });

      const request = new NextRequest('http://localhost/api/sites/site-1/payments/payment-1/refund', {
        method: 'POST',
        body: JSON.stringify({
          reason: '상품 불량',
          refundAmount: 100000 // 결제 금액 초과
        })
      });

      const response = await processRefund(request, { 
        params: { siteId: 'site-1', paymentId: 'payment-1' } 
      });

      expect(response.status).toBe(400);
    });
  });

  describe('Payment Security', () => {
    it('다른 사이트의 결제에는 접근할 수 없어야 함', async () => {
      (prisma.payment.findUnique as any).mockResolvedValue({
        id: 'payment-1',
        order: {
          siteId: 'different-site' // 다른 사이트
        }
      });

      const request = new NextRequest('http://localhost/api/sites/site-1/payments/payment-1/cancel', {
        method: 'POST',
        body: JSON.stringify({
          reason: '고객 요청',
          cancelAmount: 50000
        })
      });

      const response = await cancelPayment(request, { 
        params: { siteId: 'site-1', paymentId: 'payment-1' } 
      });

      expect(response.status).toBe(404);
    });

    it('웹훅 서명 검증이 실패하면 거부해야 함', async () => {
      // Set webhook secret for signature verification
      process.env.TOSS_WEBHOOK_SECRET = 'test-webhook-secret';

      const webhookData = {
        eventType: 'PAYMENT_CONFIRMED',
        data: {
          paymentKey: 'test-payment-key',
          orderId: 'order-1'
        }
      };

      const request = new NextRequest('http://localhost/api/sites/site-1/payments/webhook', {
        method: 'POST',
        body: JSON.stringify(webhookData),
        headers: {
          'toss-signature': 'invalid-signature', // 잘못된 서명
          'x-payment-provider': 'toss'
        }
      });

      const response = await handleWebhook(request, { params: { siteId: 'site-1' } });

      expect(response.status).toBe(401);
    });
  });

  describe('Payment Notifications', () => {
    it('결제 완료 시 알림이 발송되어야 함', async () => {
      const { triggerPaymentCompletedNotification, triggerOrderCompletedNotification } = 
        await import('@/lib/notification-triggers');

      (prisma.order.findFirst as any).mockResolvedValue({
        id: 'order-1',
        siteId: 'site-1',
        totalAmount: 50000,
        status: 'PENDING',
        items: []
      });

      (prisma.$transaction as any).mockImplementation(async (callback) => {
        return await callback({
          payment: { update: vi.fn() },
          order: { update: vi.fn() }
        });
      });

      const webhookData = {
        eventType: 'PAYMENT_CONFIRMED',
        data: {
          paymentKey: 'test-payment-key',
          orderId: 'order-1',
          status: 'DONE'
        }
      };

      const request = new NextRequest('http://localhost/api/sites/site-1/payments/webhook', {
        method: 'POST',
        body: JSON.stringify(webhookData)
      });

      await handleWebhook(request, { params: { siteId: 'site-1' } });

      expect(triggerPaymentCompletedNotification).toHaveBeenCalledWith('order-1');
      expect(triggerOrderCompletedNotification).toHaveBeenCalledWith('order-1');
    });

    it('결제 실패 시 알림이 발송되어야 함', async () => {
      const { triggerPaymentFailedNotification } = 
        await import('@/lib/notification-triggers');

      (prisma.order.findFirst as any).mockResolvedValue({
        id: 'order-1',
        siteId: 'site-1',
        status: 'PENDING'
      });

      (prisma.$transaction as any).mockImplementation(async (callback) => {
        return await callback({
          payment: { update: vi.fn() },
          order: { update: vi.fn() }
        });
      });

      const webhookData = {
        eventType: 'PAYMENT_FAILED',
        data: {
          paymentKey: 'test-payment-key',
          orderId: 'order-1',
          status: 'FAILED'
        }
      };

      const request = new NextRequest('http://localhost/api/sites/site-1/payments/webhook', {
        method: 'POST',
        body: JSON.stringify(webhookData)
      });

      await handleWebhook(request, { params: { siteId: 'site-1' } });

      expect(triggerPaymentFailedNotification).toHaveBeenCalledWith(
        'order-1', 
        '결제 처리 중 오류가 발생했습니다'
      );
    });
  });
});