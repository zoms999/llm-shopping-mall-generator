import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { NextRequest } from 'next/server';
import { GET as getOrders } from '@/app/api/sites/[siteId]/orders/route';
import { GET as getOrderDetails } from '@/app/api/sites/[siteId]/orders/[orderId]/route';
import { PATCH as updateOrderStatus } from '@/app/api/sites/[siteId]/orders/[orderId]/status/route';
import { GET as getShipping, POST as updateShipping } from '@/app/api/sites/[siteId]/orders/[orderId]/shipping/route';
import { GET as exportOrders } from '@/app/api/sites/[siteId]/orders/export/route';

// Mock dependencies
vi.mock('next-auth', () => ({
  getServerSession: vi.fn(() => Promise.resolve({
    user: { id: 'user-1', email: 'test@example.com' }
  })),
}));

vi.mock('@/lib/prisma', () => ({
  prisma: {
    site: {
      findFirst: vi.fn(),
    },
    order: {
      findMany: vi.fn(),
      findFirst: vi.fn(),
      count: vi.fn(),
      groupBy: vi.fn(),
      update: vi.fn(),
    },
    orderShipping: {
      upsert: vi.fn(),
    },
    $transaction: vi.fn(),
    $executeRaw: vi.fn(),
    $queryRaw: vi.fn(),
  },
}));

vi.mock('@/lib/email', () => ({
  sendEmail: vi.fn(),
}));

const { prisma } = await import('@/lib/prisma');

describe('Order Management API Tests', () => {
  const mockSite = {
    id: 'site-1',
    name: 'Test Site',
    ownerId: 'user-1',
  };

  const mockOrder = {
    id: 'order-1',
    siteId: 'site-1',
    customerName: '홍길동',
    customerEmail: 'customer@example.com',
    customerPhone: '010-1234-5678',
    shippingName: '홍길동',
    shippingAddress: '서울시 강남구',
    shippingDetailAddress: '테헤란로 123',
    shippingPostalCode: '12345',
    shippingPhone: '010-1234-5678',
    status: 'PENDING',
    totalAmount: 50000,
    paymentMethod: 'CARD',
    paymentProvider: 'toss',
    createdAt: new Date('2024-01-01T10:00:00Z'),
    updatedAt: new Date('2024-01-01T10:00:00Z'),
    completedAt: null,
    canceledAt: null,
    items: [
      {
        id: 'item-1',
        productId: 'product-1',
        title: '테스트 상품',
        price: 25000,
        quantity: 2,
        amount: 50000,
        product: {
          id: 'product-1',
          title: '테스트 상품',
          imageUrl: '/test-image.jpg',
        },
      },
    ],
    payment: {
      id: 'payment-1',
      paymentKey: 'test-payment-key',
      method: '카드',
      status: 'DONE',
      approvedAt: new Date('2024-01-01T10:05:00Z'),
    },
  };

  beforeEach(() => {
    vi.clearAllMocks();
    (prisma.site.findFirst as any).mockResolvedValue(mockSite);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('GET /api/sites/[siteId]/orders', () => {
    it('should return paginated order list', async () => {
      (prisma.order.findMany as any).mockResolvedValue([mockOrder]);
      (prisma.order.count as any).mockResolvedValue(1);
      (prisma.order.groupBy as any).mockResolvedValue([
        { status: 'PENDING', _count: { status: 1 } },
      ]);

      const request = new NextRequest('http://localhost/api/sites/site-1/orders?page=1&limit=20');
      const response = await getOrders(request, { params: { siteId: 'site-1' } });
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.success).toBe(true);
      expect(data.orders).toHaveLength(1);
      expect(data.orders[0].id).toBe('order-1');
      expect(data.pagination.page).toBe(1);
      expect(data.pagination.totalCount).toBe(1);
      expect(data.statistics.totalOrders).toBe(1);
    });

    it('should filter orders by status', async () => {
      (prisma.order.findMany as any).mockResolvedValue([mockOrder]);
      (prisma.order.count as any).mockResolvedValue(1);
      (prisma.order.groupBy as any).mockResolvedValue([]);

      const request = new NextRequest('http://localhost/api/sites/site-1/orders?status=PENDING');
      const response = await getOrders(request, { params: { siteId: 'site-1' } });
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(prisma.order.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            siteId: 'site-1',
            status: 'PENDING',
          }),
        })
      );
    });

    it('should search orders by customer name', async () => {
      (prisma.order.findMany as any).mockResolvedValue([mockOrder]);
      (prisma.order.count as any).mockResolvedValue(1);
      (prisma.order.groupBy as any).mockResolvedValue([]);

      const request = new NextRequest('http://localhost/api/sites/site-1/orders?search=홍길동');
      const response = await getOrders(request, { params: { siteId: 'site-1' } });
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(prisma.order.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            siteId: 'site-1',
            OR: expect.arrayContaining([
              { customerName: { contains: '홍길동', mode: 'insensitive' } },
            ]),
          }),
        })
      );
    });

    it('should filter orders by date range', async () => {
      (prisma.order.findMany as any).mockResolvedValue([mockOrder]);
      (prisma.order.count as any).mockResolvedValue(1);
      (prisma.order.groupBy as any).mockResolvedValue([]);

      const request = new NextRequest('http://localhost/api/sites/site-1/orders?startDate=2024-01-01&endDate=2024-01-31');
      const response = await getOrders(request, { params: { siteId: 'site-1' } });
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(prisma.order.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            siteId: 'site-1',
            createdAt: {
              gte: new Date('2024-01-01'),
              lte: new Date('2024-01-31'),
            },
          }),
        })
      );
    });

    it('should return 401 for unauthenticated requests', async () => {
      const { getServerSession } = await import('next-auth');
      (getServerSession as any).mockResolvedValueOnce(null);

      const request = new NextRequest('http://localhost/api/sites/site-1/orders');
      const response = await getOrders(request, { params: { siteId: 'site-1' } });
      const data = await response.json();

      expect(response.status).toBe(401);
      expect(data.error).toBe('인증이 필요합니다');
    });

    it('should return 404 for unauthorized site access', async () => {
      (prisma.site.findFirst as any).mockResolvedValue(null);

      const request = new NextRequest('http://localhost/api/sites/site-1/orders');
      const response = await getOrders(request, { params: { siteId: 'site-1' } });
      const data = await response.json();

      expect(response.status).toBe(404);
      expect(data.error).toBe('사이트를 찾을 수 없거나 권한이 없습니다');
    });
  });

  describe('GET /api/sites/[siteId]/orders/[orderId]', () => {
    it('should return order details', async () => {
      const orderWithDetails = {
        ...mockOrder,
        site: mockSite,
        payment: {
          ...mockOrder.payment,
          cancels: [],
        },
      };

      (prisma.order.findFirst as any).mockResolvedValue(orderWithDetails);
      (prisma.$queryRaw as any).mockResolvedValue([]);

      const request = new NextRequest('http://localhost/api/sites/site-1/orders/order-1');
      const response = await getOrderDetails(request, { params: { siteId: 'site-1', orderId: 'order-1' } });
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.success).toBe(true);
      expect(data.order.id).toBe('order-1');
      expect(data.order.customer.name).toBe('홍길동');
      expect(data.order.shipping.name).toBe('홍길동');
      expect(data.order.items).toHaveLength(1);
    });

    it('should return 404 for non-existent order', async () => {
      (prisma.order.findFirst as any).mockResolvedValue(null);

      const request = new NextRequest('http://localhost/api/sites/site-1/orders/order-1');
      const response = await getOrderDetails(request, { params: { siteId: 'site-1', orderId: 'order-1' } });
      const data = await response.json();

      expect(response.status).toBe(404);
      expect(data.error).toBe('주문을 찾을 수 없습니다');
    });
  });

  describe('PATCH /api/sites/[siteId]/orders/[orderId]/status', () => {
    it('should update order status successfully', async () => {
      const updatedOrder = { ...mockOrder, status: 'PROCESSING' };
      (prisma.order.findFirst as any).mockResolvedValue(mockOrder);
      (prisma.order.update as any).mockResolvedValue(updatedOrder);
      (prisma.$executeRaw as any).mockResolvedValue(1);

      const request = new NextRequest('http://localhost/api/sites/site-1/orders/order-1/status', {
        method: 'PATCH',
        body: JSON.stringify({
          status: 'PROCESSING',
          reason: '상품 준비 시작',
          notifyCustomer: true,
        }),
      });

      const response = await updateOrderStatus(request, { params: { siteId: 'site-1', orderId: 'order-1' } });
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.success).toBe(true);
      expect(data.order.status).toBe('PROCESSING');
      expect(data.order.previousStatus).toBe('PENDING');
    });

    it('should reject invalid status transitions', async () => {
      const completedOrder = { ...mockOrder, status: 'DELIVERED' };
      (prisma.order.findFirst as any).mockResolvedValue(completedOrder);

      const request = new NextRequest('http://localhost/api/sites/site-1/orders/order-1/status', {
        method: 'PATCH',
        body: JSON.stringify({
          status: 'PENDING',
        }),
      });

      const response = await updateOrderStatus(request, { params: { siteId: 'site-1', orderId: 'order-1' } });
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toContain('현재 상태(DELIVERED)에서 PENDING로 변경할 수 없습니다');
    });

    it('should validate input data', async () => {
      const request = new NextRequest('http://localhost/api/sites/site-1/orders/order-1/status', {
        method: 'PATCH',
        body: JSON.stringify({
          status: 'INVALID_STATUS',
        }),
      });

      const response = await updateOrderStatus(request, { params: { siteId: 'site-1', orderId: 'order-1' } });
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toBe('입력 데이터가 올바르지 않습니다');
    });
  });

  describe('POST /api/sites/[siteId]/orders/[orderId]/shipping', () => {
    it('should create shipping information successfully', async () => {
      const orderWithSite = {
        ...mockOrder,
        status: 'COMPLETED',
        site: mockSite,
      };

      const mockShipping = {
        id: 'shipping-1',
        orderId: 'order-1',
        trackingNumber: '1234567890',
        carrier: 'CJ대한통운',
        shippedAt: new Date(),
        status: 'SHIPPED',
      };

      (prisma.order.findFirst as any).mockResolvedValue(orderWithSite);
      (prisma.$transaction as any).mockResolvedValue({
        shipping: mockShipping,
        order: { ...orderWithSite, status: 'SHIPPED' },
      });

      const request = new NextRequest('http://localhost/api/sites/site-1/orders/order-1/shipping', {
        method: 'POST',
        body: JSON.stringify({
          trackingNumber: '1234567890',
          carrier: 'CJ대한통운',
          notifyCustomer: true,
        }),
      });

      const response = await updateShipping(request, { params: { siteId: 'site-1', orderId: 'order-1' } });
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.success).toBe(true);
      expect(data.shipping.trackingNumber).toBe('1234567890');
      expect(data.shipping.carrier).toBe('CJ대한통운');
      expect(data.order.status).toBe('SHIPPED');
    });

    it('should reject shipping for invalid order status', async () => {
      const pendingOrder = { ...mockOrder, status: 'PENDING' };
      (prisma.order.findFirst as any).mockResolvedValue(pendingOrder);

      const request = new NextRequest('http://localhost/api/sites/site-1/orders/order-1/shipping', {
        method: 'POST',
        body: JSON.stringify({
          trackingNumber: '1234567890',
          carrier: 'CJ대한통운',
        }),
      });

      const response = await updateShipping(request, { params: { siteId: 'site-1', orderId: 'order-1' } });
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toBe('배송 처리할 수 없는 주문 상태입니다');
    });

    it('should validate shipping input data', async () => {
      const request = new NextRequest('http://localhost/api/sites/site-1/orders/order-1/shipping', {
        method: 'POST',
        body: JSON.stringify({
          trackingNumber: '',
          carrier: 'CJ대한통운',
        }),
      });

      const response = await updateShipping(request, { params: { siteId: 'site-1', orderId: 'order-1' } });
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toBe('입력 데이터가 올바르지 않습니다');
    });
  });

  describe('GET /api/sites/[siteId]/orders/[orderId]/shipping', () => {
    it('should return shipping information', async () => {
      const orderWithShipping = {
        ...mockOrder,
        shipping: {
          id: 'shipping-1',
          trackingNumber: '1234567890',
          carrier: 'CJ대한통운',
          shippedAt: new Date(),
          status: 'SHIPPED',
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      };

      (prisma.order.findFirst as any).mockResolvedValue(orderWithShipping);

      const request = new NextRequest('http://localhost/api/sites/site-1/orders/order-1/shipping');
      const response = await getShipping(request, { params: { siteId: 'site-1', orderId: 'order-1' } });
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.success).toBe(true);
      expect(data.shipping.trackingNumber).toBe('1234567890');
      expect(data.shipping.carrier).toBe('CJ대한통운');
      expect(data.shipping.trackingUrl).toContain('1234567890');
    });

    it('should return null shipping for order without shipping info', async () => {
      const orderWithoutShipping = { ...mockOrder, shipping: null };
      (prisma.order.findFirst as any).mockResolvedValue(orderWithoutShipping);

      const request = new NextRequest('http://localhost/api/sites/site-1/orders/order-1/shipping');
      const response = await getShipping(request, { params: { siteId: 'site-1', orderId: 'order-1' } });
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.success).toBe(true);
      expect(data.shipping).toBeNull();
    });
  });

  describe('GET /api/sites/[siteId]/orders/export', () => {
    it('should export orders as CSV', async () => {
      (prisma.order.findMany as any).mockResolvedValue([mockOrder]);

      const request = new NextRequest('http://localhost/api/sites/site-1/orders/export?format=csv');
      const response = await exportOrders(request, { params: { siteId: 'site-1' } });

      expect(response.status).toBe(200);
      expect(response.headers.get('Content-Type')).toContain('text/csv');
      expect(response.headers.get('Content-Disposition')).toContain('attachment');

      const csvContent = await response.text();
      expect(csvContent).toContain('주문번호');
      expect(csvContent).toContain('order-1');
      expect(csvContent).toContain('홍길동');
    });

    it('should export orders as Excel data', async () => {
      (prisma.order.findMany as any).mockResolvedValue([mockOrder]);

      const request = new NextRequest('http://localhost/api/sites/site-1/orders/export?format=excel');
      const response = await exportOrders(request, { params: { siteId: 'site-1' } });
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.success).toBe(true);
      expect(data.data).toHaveLength(1);
      expect(data.data[0].주문번호).toBe('order-1');
      expect(data.data[0].고객명).toBe('홍길동');
      expect(data.filename).toContain('.xlsx');
    });

    it('should filter exported orders by status', async () => {
      (prisma.order.findMany as any).mockResolvedValue([mockOrder]);

      const request = new NextRequest('http://localhost/api/sites/site-1/orders/export?status=PENDING');
      const response = await exportOrders(request, { params: { siteId: 'site-1' } });

      expect(response.status).toBe(200);
      expect(prisma.order.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            siteId: 'site-1',
            status: 'PENDING',
          }),
        })
      );
    });

    it('should filter exported orders by date range', async () => {
      (prisma.order.findMany as any).mockResolvedValue([mockOrder]);

      const request = new NextRequest('http://localhost/api/sites/site-1/orders/export?startDate=2024-01-01&endDate=2024-01-31');
      const response = await exportOrders(request, { params: { siteId: 'site-1' } });

      expect(response.status).toBe(200);
      expect(prisma.order.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            siteId: 'site-1',
            createdAt: {
              gte: new Date('2024-01-01'),
              lte: new Date('2024-01-31'),
            },
          }),
        })
      );
    });
  });

  describe('Error Handling', () => {
    it('should handle database errors gracefully', async () => {
      (prisma.order.findMany as any).mockRejectedValue(new Error('Database connection failed'));

      const request = new NextRequest('http://localhost/api/sites/site-1/orders');
      const response = await getOrders(request, { params: { siteId: 'site-1' } });
      const data = await response.json();

      expect(response.status).toBe(500);
      expect(data.error).toBe('주문 목록 조회에 실패했습니다');
    });

    it('should handle invalid query parameters', async () => {
      const request = new NextRequest('http://localhost/api/sites/site-1/orders?page=invalid');
      const response = await getOrders(request, { params: { siteId: 'site-1' } });
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toBe('잘못된 쿼리 파라미터입니다');
    });
  });
});