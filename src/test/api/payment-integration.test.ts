import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { POST as initializePayment } from '@/app/api/sites/[siteId]/payments/initialize/route';
import { POST as webhookHandler, GET as confirmPayment } from '@/app/api/sites/[siteId]/payments/webhook/route';
import { POST as cancelPayment } from '@/app/api/sites/[siteId]/payments/[paymentId]/cancel/route';
import { prisma } from '@/lib/prisma';
import { getServerSession } from 'next-auth';

// Mock dependencies
vi.mock('next-auth', () => ({
  getServerSession: vi.fn(),
}));

vi.mock('@/lib/prisma', () => ({
  prisma: {
    site: {
      findUnique: vi.fn(),
      findFirst: vi.fn(),
    },
    product: {
      findMany: vi.fn(),
      update: vi.fn(),
    },
    order: {
      create: vi.fn(),
      findFirst: vi.fn(),
      update: vi.fn(),
    },
    payment: {
      create: vi.fn(),
      findFirst: vi.fn(),
      update: vi.fn(),
    },
    paymentCancel: {
      create: vi.fn(),
    },
    $transaction: vi.fn(),
  },
}));

// Mock payment service
vi.mock('@/lib/payment/payment-service', () => ({
  getPaymentService: vi.fn(() => ({
    getProvider: vi.fn(() => ({
      createPayment: vi.fn().mockResolvedValue({
        success: true,
        orderId: 'test-order-123',
        amount: 10000,
        status: 'READY',
        requestedAt: new Date().toISOString(),
        paymentKey: 'test-payment-key',
      }),
      verifyPayment: vi.fn().mockResolvedValue({
        success: true,
        paymentKey: 'test-payment-key',
        orderId: 'test-order-123',
        amount: 10000,
        status: 'DONE',
        requestedAt: new Date().toISOString(),
        approvedAt: new Date().toISOString(),
        method: 'CARD',
        receipt: { url: 'https://example.com/receipt' },
      }),
      cancelPayment: vi.fn().mockResolvedValue({
        success: true,
        paymentKey: 'test-payment-key',
        orderId: 'test-order-123',
        amount: 10000,
        status: 'CANCELED',
        requestedAt: new Date().toISOString(),
      }),
    })),
  })),
  generateOrderId: vi.fn(() => 'test-order-123'),
  validatePaymentAmount: vi.fn(() => true),
}));

const mockSession = {
  user: {
    id: 'user-1',
    email: 'test@example.com',
  },
};

const mockSite = {
  id: 'site-1',
  name: 'Test Site',
  status: 'PUBLISHED',
};

const mockProducts = [
  {
    id: 'product-1',
    title: '테스트 상품 1',
    price: 5000,
    stock: 100,
  },
  {
    id: 'product-2',
    title: '테스트 상품 2',
    price: 5000,
    stock: 50,
  },
];

const mockOrder = {
  id: 'test-order-123',
  siteId: 'site-1',
  customerName: '홍길동',
  customerEmail: 'customer@example.com',
  totalAmount: 10000,
  status: 'PENDING',
  paymentMethod: 'CARD',
  paymentProvider: 'toss',
  items: [
    {
      productId: 'product-1',
      title: '테스트 상품 1',
      price: 5000,
      quantity: 1,
      amount: 5000,
      product: mockProducts[0],
    },
    {
      productId: 'product-2',
      title: '테스트 상품 2',
      price: 5000,
      quantity: 1,
      amount: 5000,
      product: mockProducts[1],
    },
  ],
  payment: {
    id: 'payment-1',
    orderId: 'test-order-123',
    paymentKey: 'test-payment-key',
    provider: 'toss',
    amount: 10000,
    status: 'DONE',
  },
};

describe('Payment Integration API', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    (getServerSession as any).mockResolvedValue(mockSession);
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('POST /api/sites/[siteId]/payments/initialize', () => {
    const validPaymentData = {
      items: [
        { productId: 'product-1', quantity: 1, price: 5000 },
        { productId: 'product-2', quantity: 1, price: 5000 },
      ],
      customerInfo: {
        name: '홍길동',
        email: 'customer@example.com',
        phone: '010-1234-5678',
      },
      shippingAddress: {
        name: '홍길동',
        address: '서울시 강남구 테헤란로 123',
        detailAddress: '456호',
        postalCode: '12345',
        phone: '010-1234-5678',
      },
      paymentMethod: 'CARD',
      provider: 'toss',
    };

    it('should initialize payment successfully', async () => {
      (prisma.site.findUnique as any).mockResolvedValue(mockSite);
      (prisma.product.findMany as any).mockResolvedValue(mockProducts);
      (prisma.order.create as any).mockResolvedValue(mockOrder);
      (prisma.payment.create as any).mockResolvedValue({});

      const request = new NextRequest('http://localhost/api/sites/site-1/payments/initialize', {
        method: 'POST',
        body: JSON.stringify(validPaymentData),
      });

      const response = await initializePayment(request, { params: { siteId: 'site-1' } });
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.success).toBe(true);
      expect(data.orderId).toBe('test-order-123');
      expect(data.amount).toBe(10000);
      expect(data.clientConfig).toBeDefined();
    });

    it('should return 404 for non-existent site', async () => {
      (prisma.site.findUnique as any).mockResolvedValue(null);

      const request = new NextRequest('http://localhost/api/sites/site-1/payments/initialize', {
        method: 'POST',
        body: JSON.stringify(validPaymentData),
      });

      const response = await initializePayment(request, { params: { siteId: 'site-1' } });
      const data = await response.json();

      expect(response.status).toBe(404);
      expect(data.error).toBe('사이트를 찾을 수 없습니다');
    });

    it('should return 400 for insufficient stock', async () => {
      (prisma.site.findUnique as any).mockResolvedValue(mockSite);
      (prisma.product.findMany as any).mockResolvedValue([
        { ...mockProducts[0], stock: 0 }, // 재고 부족
        mockProducts[1],
      ]);

      const request = new NextRequest('http://localhost/api/sites/site-1/payments/initialize', {
        method: 'POST',
        body: JSON.stringify(validPaymentData),
      });

      const response = await initializePayment(request, { params: { siteId: 'site-1' } });
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toContain('재고가 부족합니다');
    });

    it('should return 400 for invalid input data', async () => {
      const invalidData = {
        ...validPaymentData,
        items: [], // 빈 배열
      };

      const request = new NextRequest('http://localhost/api/sites/site-1/payments/initialize', {
        method: 'POST',
        body: JSON.stringify(invalidData),
      });

      const response = await initializePayment(request, { params: { siteId: 'site-1' } });
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toBe('입력 데이터가 올바르지 않습니다');
    });
  });

  describe('POST /api/sites/[siteId]/payments/webhook', () => {
    it('should handle Toss Payments webhook successfully', async () => {
      const webhookData = {
        eventType: 'PAYMENT_CONFIRMED',
        data: {
          paymentKey: 'test-payment-key',
          orderId: 'test-order-123',
          status: 'DONE',
          totalAmount: 10000,
        },
      };

      (prisma.order.findFirst as any).mockResolvedValue(mockOrder);
      (prisma.$transaction as any).mockImplementation(async (callback) => {
        return await callback({
          payment: { update: vi.fn() },
          order: { update: vi.fn() },
          product: { update: vi.fn() },
        });
      });

      const request = new NextRequest('http://localhost/api/sites/site-1/payments/webhook', {
        method: 'POST',
        body: JSON.stringify(webhookData),
        headers: {
          'x-payment-provider': 'toss',
        },
      });

      const response = await webhookHandler(request, { params: { siteId: 'site-1' } });
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.success).toBe(true);
      expect(data.orderId).toBe('test-order-123');
    });

    it('should return 404 for non-existent order', async () => {
      const webhookData = {
        eventType: 'PAYMENT_CONFIRMED',
        data: {
          paymentKey: 'test-payment-key',
          orderId: 'non-existent-order',
          status: 'DONE',
        },
      };

      (prisma.order.findFirst as any).mockResolvedValue(null);

      const request = new NextRequest('http://localhost/api/sites/site-1/payments/webhook', {
        method: 'POST',
        body: JSON.stringify(webhookData),
        headers: {
          'x-payment-provider': 'toss',
        },
      });

      const response = await webhookHandler(request, { params: { siteId: 'site-1' } });
      const data = await response.json();

      expect(response.status).toBe(404);
      expect(data.error).toBe('주문을 찾을 수 없습니다');
    });
  });

  describe('GET /api/sites/[siteId]/payments/webhook', () => {
    it('should confirm payment successfully', async () => {
      (prisma.order.findFirst as any).mockResolvedValue(mockOrder);
      (prisma.payment.update as any).mockResolvedValue({});

      const request = new NextRequest(
        'http://localhost/api/sites/site-1/payments/webhook?paymentKey=test-payment-key&orderId=test-order-123&amount=10000'
      );

      const response = await confirmPayment(request, { params: { siteId: 'site-1' } });
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.success).toBe(true);
      expect(data.payment).toBeDefined();
      expect(data.order).toBeDefined();
    });

    it('should return 400 for missing parameters', async () => {
      const request = new NextRequest(
        'http://localhost/api/sites/site-1/payments/webhook?paymentKey=test-payment-key'
      );

      const response = await confirmPayment(request, { params: { siteId: 'site-1' } });
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toBe('필수 파라미터가 누락되었습니다');
    });
  });

  describe('POST /api/sites/[siteId]/payments/[paymentId]/cancel', () => {
    it('should cancel payment successfully', async () => {
      (prisma.site.findFirst as any).mockResolvedValue({ id: 'site-1', ownerId: 'user-1' });
      (prisma.payment.findFirst as any).mockResolvedValue(mockOrder.payment);
      (prisma.$transaction as any).mockImplementation(async (callback) => {
        return await callback({
          payment: { update: vi.fn() },
          order: { update: vi.fn() },
          product: { update: vi.fn() },
          paymentCancel: { create: vi.fn() },
        });
      });

      const cancelData = {
        reason: '고객 요청에 의한 취소',
      };

      const request = new NextRequest('http://localhost/api/sites/site-1/payments/payment-1/cancel', {
        method: 'POST',
        body: JSON.stringify(cancelData),
      });

      const response = await cancelPayment(request, {
        params: { siteId: 'site-1', paymentId: 'payment-1' },
      });
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.success).toBe(true);
      expect(data.message).toBe('결제가 취소되었습니다');
    });

    it('should return 401 for unauthenticated user', async () => {
      (getServerSession as any).mockResolvedValue(null);

      const request = new NextRequest('http://localhost/api/sites/site-1/payments/payment-1/cancel', {
        method: 'POST',
        body: JSON.stringify({ reason: '취소' }),
      });

      const response = await cancelPayment(request, {
        params: { siteId: 'site-1', paymentId: 'payment-1' },
      });
      const data = await response.json();

      expect(response.status).toBe(401);
      expect(data.error).toBe('인증이 필요합니다');
    });

    it('should return 404 for non-existent payment', async () => {
      (prisma.site.findFirst as any).mockResolvedValue({ id: 'site-1', ownerId: 'user-1' });
      (prisma.payment.findFirst as any).mockResolvedValue(null);

      const request = new NextRequest('http://localhost/api/sites/site-1/payments/payment-1/cancel', {
        method: 'POST',
        body: JSON.stringify({ reason: '취소' }),
      });

      const response = await cancelPayment(request, {
        params: { siteId: 'site-1', paymentId: 'payment-1' },
      });
      const data = await response.json();

      expect(response.status).toBe(404);
      expect(data.error).toBe('결제 정보를 찾을 수 없습니다');
    });
  });
});