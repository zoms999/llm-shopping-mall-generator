import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { getServerSession } from 'next-auth';
import { prisma } from '@/lib/prisma';

// Import all order-related API routes
import { POST as initializePayment } from '@/app/api/sites/[siteId]/payments/initialize/route';
import { POST as handleWebhook } from '@/app/api/sites/[siteId]/payments/webhook/route';
import { GET as getOrders } from '@/app/api/sites/[siteId]/orders/route';
import { GET as getOrderDetails } from '@/app/api/sites/[siteId]/orders/[orderId]/route';
import { PATCH as updateOrderStatus } from '@/app/api/sites/[siteId]/orders/[orderId]/status/route';
import { POST as addShippingInfo } from '@/app/api/sites/[siteId]/orders/[orderId]/shipping/route';
import { GET as exportOrders } from '@/app/api/sites/[siteId]/orders/export/route';

// Mock dependencies
vi.mock('next-auth', () => ({
  getServerSession: vi.fn(),
}));

vi.mock('@/lib/prisma', () => ({
  prisma: {
    $transaction: vi.fn(),
    $executeRaw: vi.fn(),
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
      findMany: vi.fn(),
      update: vi.fn(),
      count: vi.fn(),
    },
    orderItem: {
      createMany: vi.fn(),
    },
    orderShipping: {
      create: vi.fn(),
      update: vi.fn(),
    },
    payment: {
      create: vi.fn(),
      update: vi.fn(),
    },
    product: {
      findMany: vi.fn(),
      update: vi.fn(),
    },
  },
}));

vi.mock('@/lib/payment/payment-service', () => ({
  getPaymentService: vi.fn(() => ({
    getProvider: vi.fn(() => ({
      initializePayment: vi.fn().mockResolvedValue({
        paymentKey: 'test-payment-key',
        paymentUrl: 'https://payment.test.com/pay',
        status: 'READY'
      }),
      verifyPayment: vi.fn().mockResolvedValue({
        status: 'DONE',
        approvedAt: new Date().toISOString(),
        method: '신용카드'
      })
    }))
  }))
}));

vi.mock('@/lib/notification-triggers', () => ({
  triggerOrderCompletedNotification: vi.fn(),
  triggerOrderShippedNotification: vi.fn(),
  triggerOrderDeliveredNotification: vi.fn(),
  triggerPaymentCompletedNotification: vi.fn(),
}));

vi.mock('@/lib/email', () => ({
  sendEmail: vi.fn().mockResolvedValue(true),
}));

describe('Order Processing Flow E2E Tests', () => {
  let orderId: string;
  let paymentKey: string;
  let siteId: string;

  beforeEach(() => {
    vi.clearAllMocks();
    
    orderId = 'order-test-123';
    paymentKey = 'payment-key-123';
    siteId = 'site-1';

    // Default site setup
    (prisma.site.findUnique as any).mockResolvedValue({
      id: siteId,
      name: '테스트 쇼핑몰',
      slug: 'test-shop',
      status: 'PUBLISHED'
    });

    (prisma.site.findFirst as any).mockResolvedValue({
      id: siteId,
      ownerId: 'owner-1',
      name: '테스트 쇼핑몰'
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('Complete Order Processing Flow', () => {
    it('주문 생성부터 배송 완료까지 전체 플로우가 정상 작동해야 함', async () => {
      // Step 1: Customer places order and initializes payment
      console.log('Step 1: 고객이 주문을 생성하고 결제를 초기화');
      
      (getServerSession as any).mockResolvedValue({
        user: { email: 'customer@example.com' }
      });

      (prisma.user.findUnique as any).mockResolvedValue({
        id: 'customer-1',
        email: 'customer@example.com'
      });

      (prisma.product.findMany as any).mockResolvedValue([
        {
          id: 'product-1',
          title: '테스트 상품 1',
          price: 25000,
          stock: 10
        },
        {
          id: 'product-2',
          title: '테스트 상품 2',
          price: 15000,
          stock: 5
        }
      ]);

      (prisma.order.create as any).mockResolvedValue({
        id: orderId,
        siteId,
        customerEmail: 'customer@example.com',
        customerName: '홍길동',
        customerPhone: '010-1234-5678',
        shippingName: '홍길동',
        shippingAddress: '서울시 강남구',
        shippingDetailAddress: '123번지',
        shippingPostalCode: '12345',
        shippingPhone: '010-1234-5678',
        totalAmount: 65000,
        paymentMethod: 'card',
        paymentProvider: 'toss',
        status: 'PENDING'
      });

      (prisma.payment.create as any).mockResolvedValue({
        id: 'payment-1',
        orderId,
        paymentKey,
        amount: 65000,
        status: 'READY'
      });

      const initPaymentRequest = new NextRequest(`http://localhost/api/sites/${siteId}/payments/initialize`, {
        method: 'POST',
        body: JSON.stringify({
          items: [
            { productId: 'product-1', quantity: 2 },
            { productId: 'product-2', quantity: 1 }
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

      const initPaymentResponse = await initializePayment(initPaymentRequest, { params: { siteId } });
      const initPaymentData = await initPaymentResponse.json();

      expect(initPaymentResponse.status).toBe(200);
      expect(initPaymentData.success).toBe(true);
      expect(initPaymentData.orderId).toBe(orderId);
      expect(initPaymentData.paymentKey).toBe(paymentKey);

      // Step 2: Payment webhook confirms successful payment
      console.log('Step 2: 결제 완료 웹훅 처리');

      (prisma.order.findFirst as any).mockResolvedValue({
        id: orderId,
        siteId,
        totalAmount: 65000,
        status: 'PENDING',
        items: [
          {
            productId: 'product-1',
            quantity: 2,
            product: { id: 'product-1', stock: 10 }
          },
          {
            productId: 'product-2',
            quantity: 1,
            product: { id: 'product-2', stock: 5 }
          }
        ]
      });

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
              id: orderId,
              status: 'COMPLETED'
            })
          },
          product: {
            update: vi.fn()
          }
        });
      });

      const webhookRequest = new NextRequest(`http://localhost/api/sites/${siteId}/payments/webhook`, {
        method: 'POST',
        body: JSON.stringify({
          eventType: 'PAYMENT_CONFIRMED',
          data: {
            paymentKey,
            orderId,
            status: 'DONE'
          }
        })
      });

      const webhookResponse = await handleWebhook(webhookRequest, { params: { siteId } });
      const webhookData = await webhookResponse.json();

      expect(webhookResponse.status).toBe(200);
      expect(webhookData.success).toBe(true);

      // Step 3: Admin views orders
      console.log('Step 3: 관리자가 주문 목록 조회');

      (getServerSession as any).mockResolvedValue({
        user: { email: 'admin@example.com' }
      });

      (prisma.user.findUnique as any).mockResolvedValue({
        id: 'admin-1',
        email: 'admin@example.com'
      });

      (prisma.order.findMany as any).mockResolvedValue([
        {
          id: orderId,
          customerName: '홍길동',
          customerEmail: 'customer@example.com',
          totalAmount: 65000,
          status: 'COMPLETED',
          createdAt: new Date(),
          items: [
            {
              id: 'item-1',
              title: '테스트 상품 1',
              quantity: 2,
              price: 25000,
              amount: 50000
            },
            {
              id: 'item-2',
              title: '테스트 상품 2',
              quantity: 1,
              price: 15000,
              amount: 15000
            }
          ]
        }
      ]);

      (prisma.order.count as any).mockResolvedValue(1);

      const getOrdersRequest = new NextRequest(`http://localhost/api/sites/${siteId}/orders`);
      const getOrdersResponse = await getOrders(getOrdersRequest, { params: { siteId } });
      const getOrdersData = await getOrdersResponse.json();

      expect(getOrdersResponse.status).toBe(200);
      expect(getOrdersData.success).toBe(true);
      expect(getOrdersData.orders).toHaveLength(1);
      expect(getOrdersData.orders[0].id).toBe(orderId);

      // Step 4: Admin views order details
      console.log('Step 4: 관리자가 주문 상세 정보 조회');

      (prisma.order.findFirst as any).mockResolvedValue({
        id: orderId,
        siteId,
        customerName: '홍길동',
        customerEmail: 'customer@example.com',
        customerPhone: '010-1234-5678',
        shippingName: '홍길동',
        shippingAddress: '서울시 강남구',
        shippingDetailAddress: '123번지',
        shippingPostalCode: '12345',
        shippingPhone: '010-1234-5678',
        totalAmount: 65000,
        status: 'COMPLETED',
        paymentMethod: 'card',
        createdAt: new Date(),
        completedAt: new Date(),
        items: [
          {
            id: 'item-1',
            title: '테스트 상품 1',
            quantity: 2,
            price: 25000,
            amount: 50000,
            product: {
              id: 'product-1',
              title: '테스트 상품 1'
            }
          }
        ],
        payment: {
          id: 'payment-1',
          paymentKey,
          method: '신용카드',
          status: 'DONE',
          approvedAt: new Date()
        }
      });

      const getOrderDetailsRequest = new NextRequest(`http://localhost/api/sites/${siteId}/orders/${orderId}`);
      const getOrderDetailsResponse = await getOrderDetails(getOrderDetailsRequest, { 
        params: { siteId, orderId } 
      });
      const getOrderDetailsData = await getOrderDetailsResponse.json();

      expect(getOrderDetailsResponse.status).toBe(200);
      expect(getOrderDetailsData.success).toBe(true);
      expect(getOrderDetailsData.order.id).toBe(orderId);
      expect(getOrderDetailsData.order.status).toBe('COMPLETED');

      // Step 5: Admin updates order status to SHIPPED
      console.log('Step 5: 관리자가 주문 상태를 배송중으로 변경');

      (prisma.order.findFirst as any).mockResolvedValue({
        id: orderId,
        siteId,
        status: 'COMPLETED',
        items: [],
        site: { name: '테스트 쇼핑몰' }
      });

      (prisma.order.update as any).mockResolvedValue({
        id: orderId,
        status: 'SHIPPED',
        updatedAt: new Date()
      });

      (prisma.$executeRaw as any).mockResolvedValue(1);

      const updateStatusRequest = new NextRequest(`http://localhost/api/sites/${siteId}/orders/${orderId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: 'SHIPPED',
          notifyCustomer: true
        })
      });

      const updateStatusResponse = await updateOrderStatus(updateStatusRequest, { 
        params: { siteId, orderId } 
      });
      const updateStatusData = await updateStatusResponse.json();

      expect(updateStatusResponse.status).toBe(200);
      expect(updateStatusData.success).toBe(true);
      expect(updateStatusData.order.status).toBe('SHIPPED');

      // Step 6: Admin adds shipping information
      console.log('Step 6: 관리자가 배송 정보 추가');

      (prisma.orderShipping.create as any).mockResolvedValue({
        id: 'shipping-1',
        orderId,
        trackingNumber: '1234567890',
        carrier: 'CJ대한통운',
        shippedAt: new Date(),
        estimatedDelivery: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000)
      });

      const addShippingRequest = new NextRequest(`http://localhost/api/sites/${siteId}/orders/${orderId}/shipping`, {
        method: 'POST',
        body: JSON.stringify({
          trackingNumber: '1234567890',
          carrier: 'CJ대한통운',
          estimatedDelivery: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString(),
          notes: '안전하게 배송하겠습니다'
        })
      });

      const addShippingResponse = await addShippingInfo(addShippingRequest, { 
        params: { siteId, orderId } 
      });
      const addShippingData = await addShippingResponse.json();

      expect(addShippingResponse.status).toBe(200);
      expect(addShippingData.success).toBe(true);
      expect(addShippingData.shipping.trackingNumber).toBe('1234567890');

      // Step 7: Admin updates order status to DELIVERED
      console.log('Step 7: 관리자가 주문 상태를 배송완료로 변경');

      (prisma.order.findFirst as any).mockResolvedValue({
        id: orderId,
        siteId,
        status: 'SHIPPED',
        items: [],
        site: { name: '테스트 쇼핑몰' }
      });

      (prisma.order.update as any).mockResolvedValue({
        id: orderId,
        status: 'DELIVERED',
        updatedAt: new Date()
      });

      const updateToDeliveredRequest = new NextRequest(`http://localhost/api/sites/${siteId}/orders/${orderId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: 'DELIVERED',
          notifyCustomer: true
        })
      });

      const updateToDeliveredResponse = await updateOrderStatus(updateToDeliveredRequest, { 
        params: { siteId, orderId } 
      });
      const updateToDeliveredData = await updateToDeliveredResponse.json();

      expect(updateToDeliveredResponse.status).toBe(200);
      expect(updateToDeliveredData.success).toBe(true);
      expect(updateToDeliveredData.order.status).toBe('DELIVERED');

      // Step 8: Admin exports order data
      console.log('Step 8: 관리자가 주문 데이터 내보내기');

      (prisma.order.findMany as any).mockResolvedValue([
        {
          id: orderId,
          customerName: '홍길동',
          customerEmail: 'customer@example.com',
          totalAmount: 65000,
          status: 'DELIVERED',
          createdAt: new Date(),
          items: [
            {
              title: '테스트 상품 1',
              quantity: 2,
              price: 25000,
              amount: 50000
            }
          ]
        }
      ]);

      const exportOrdersRequest = new NextRequest(`http://localhost/api/sites/${siteId}/orders/export?format=csv`);
      const exportOrdersResponse = await exportOrders(exportOrdersRequest, { params: { siteId } });

      expect(exportOrdersResponse.status).toBe(200);
      expect(exportOrdersResponse.headers.get('content-type')).toBe('text/csv');

      console.log('✅ 전체 주문 처리 플로우 완료');
    });
  });

  describe('Order Status Transition Validation', () => {
    beforeEach(() => {
      (getServerSession as any).mockResolvedValue({
        user: { email: 'admin@example.com' }
      });

      (prisma.user.findUnique as any).mockResolvedValue({
        id: 'admin-1',
        email: 'admin@example.com'
      });
    });

    it('유효하지 않은 상태 전환은 거부되어야 함', async () => {
      (prisma.order.findFirst as any).mockResolvedValue({
        id: orderId,
        siteId,
        status: 'DELIVERED', // 이미 배송 완료
        items: [],
        site: { name: '테스트 쇼핑몰' }
      });

      const invalidStatusRequest = new NextRequest(`http://localhost/api/sites/${siteId}/orders/${orderId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: 'PENDING' // 배송완료에서 대기중으로 되돌리기 시도
        })
      });

      const response = await updateOrderStatus(invalidStatusRequest, { 
        params: { siteId, orderId } 
      });
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toContain('변경할 수 없습니다');
    });

    it('올바른 상태 전환 순서를 따라야 함', async () => {
      // PENDING -> PROCESSING
      (prisma.order.findFirst as any).mockResolvedValue({
        id: orderId,
        siteId,
        status: 'PENDING',
        items: [],
        site: { name: '테스트 쇼핑몰' }
      });

      (prisma.order.update as any).mockResolvedValue({
        id: orderId,
        status: 'PROCESSING'
      });

      const toProcRequest = new NextRequest(`http://localhost/api/sites/${siteId}/orders/${orderId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: 'PROCESSING'
        })
      });

      const toProcResponse = await updateOrderStatus(toProcRequest, { 
        params: { siteId, orderId } 
      });

      expect(toProcResponse.status).toBe(200);

      // PROCESSING -> COMPLETED
      (prisma.order.findFirst as any).mockResolvedValue({
        id: orderId,
        siteId,
        status: 'PROCESSING',
        items: [],
        site: { name: '테스트 쇼핑몰' }
      });

      (prisma.order.update as any).mockResolvedValue({
        id: orderId,
        status: 'COMPLETED'
      });

      const toCompRequest = new NextRequest(`http://localhost/api/sites/${siteId}/orders/${orderId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: 'COMPLETED'
        })
      });

      const toCompResponse = await updateOrderStatus(toCompRequest, { 
        params: { siteId, orderId } 
      });

      expect(toCompResponse.status).toBe(200);
    });
  });

  describe('Order Cancellation Flow', () => {
    it('주문 취소 플로우가 정상 작동해야 함', async () => {
      (getServerSession as any).mockResolvedValue({
        user: { email: 'admin@example.com' }
      });

      (prisma.user.findUnique as any).mockResolvedValue({
        id: 'admin-1',
        email: 'admin@example.com'
      });

      (prisma.order.findFirst as any).mockResolvedValue({
        id: orderId,
        siteId,
        status: 'PROCESSING',
        items: [],
        site: { name: '테스트 쇼핑몰' }
      });

      (prisma.order.update as any).mockResolvedValue({
        id: orderId,
        status: 'CANCELED',
        canceledAt: new Date()
      });

      const cancelRequest = new NextRequest(`http://localhost/api/sites/${siteId}/orders/${orderId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: 'CANCELED',
          reason: '고객 요청으로 인한 취소',
          notifyCustomer: true
        })
      });

      const cancelResponse = await updateOrderStatus(cancelRequest, { 
        params: { siteId, orderId } 
      });
      const cancelData = await cancelResponse.json();

      expect(cancelResponse.status).toBe(200);
      expect(cancelData.success).toBe(true);
      expect(cancelData.order.status).toBe('CANCELED');
    });
  });

  describe('Notification Integration', () => {
    it('주문 상태 변경 시 적절한 알림이 발송되어야 함', async () => {
      const { 
        triggerOrderCompletedNotification,
        triggerOrderShippedNotification,
        triggerOrderDeliveredNotification 
      } = await import('@/lib/notification-triggers');

      (getServerSession as any).mockResolvedValue({
        user: { email: 'admin@example.com' }
      });

      (prisma.user.findUnique as any).mockResolvedValue({
        id: 'admin-1',
        email: 'admin@example.com'
      });

      // Test COMPLETED notification
      (prisma.order.findFirst as any).mockResolvedValue({
        id: orderId,
        siteId,
        status: 'PROCESSING',
        items: [],
        site: { name: '테스트 쇼핑몰' }
      });

      (prisma.order.update as any).mockResolvedValue({
        id: orderId,
        status: 'COMPLETED'
      });

      const toCompletedRequest = new NextRequest(`http://localhost/api/sites/${siteId}/orders/${orderId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: 'COMPLETED',
          notifyCustomer: true
        })
      });

      await updateOrderStatus(toCompletedRequest, { params: { siteId, orderId } });
      expect(triggerOrderCompletedNotification).toHaveBeenCalledWith(orderId);

      // Test SHIPPED notification
      (prisma.order.findFirst as any).mockResolvedValue({
        id: orderId,
        siteId,
        status: 'COMPLETED',
        items: [],
        site: { name: '테스트 쇼핑몰' }
      });

      (prisma.order.update as any).mockResolvedValue({
        id: orderId,
        status: 'SHIPPED'
      });

      const toShippedRequest = new NextRequest(`http://localhost/api/sites/${siteId}/orders/${orderId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: 'SHIPPED',
          notifyCustomer: true
        })
      });

      await updateOrderStatus(toShippedRequest, { params: { siteId, orderId } });
      expect(triggerOrderShippedNotification).toHaveBeenCalledWith(orderId);

      // Test DELIVERED notification
      (prisma.order.findFirst as any).mockResolvedValue({
        id: orderId,
        siteId,
        status: 'SHIPPED',
        items: [],
        site: { name: '테스트 쇼핑몰' }
      });

      (prisma.order.update as any).mockResolvedValue({
        id: orderId,
        status: 'DELIVERED'
      });

      const toDeliveredRequest = new NextRequest(`http://localhost/api/sites/${siteId}/orders/${orderId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: 'DELIVERED',
          notifyCustomer: true
        })
      });

      await updateOrderStatus(toDeliveredRequest, { params: { siteId, orderId } });
      expect(triggerOrderDeliveredNotification).toHaveBeenCalledWith(orderId);
    });
  });

  describe('Error Handling and Recovery', () => {
    it('결제 실패 시 주문이 올바르게 처리되어야 함', async () => {
      (prisma.order.findFirst as any).mockResolvedValue({
        id: orderId,
        siteId,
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
              id: orderId,
              status: 'FAILED'
            })
          }
        });
      });

      const failedWebhookRequest = new NextRequest(`http://localhost/api/sites/${siteId}/payments/webhook`, {
        method: 'POST',
        body: JSON.stringify({
          eventType: 'PAYMENT_FAILED',
          data: {
            paymentKey,
            orderId,
            status: 'FAILED'
          }
        })
      });

      const response = await handleWebhook(failedWebhookRequest, { params: { siteId } });
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.success).toBe(true);
    });

    it('재고 부족으로 인한 주문 실패가 올바르게 처리되어야 함', async () => {
      (getServerSession as any).mockResolvedValue({
        user: { email: 'customer@example.com' }
      });

      (prisma.user.findUnique as any).mockResolvedValue({
        id: 'customer-1',
        email: 'customer@example.com'
      });

      (prisma.product.findMany as any).mockResolvedValue([
        {
          id: 'product-1',
          title: '테스트 상품',
          price: 25000,
          stock: 1 // 재고 부족
        }
      ]);

      const insufficientStockRequest = new NextRequest(`http://localhost/api/sites/${siteId}/payments/initialize`, {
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

      const response = await initializePayment(insufficientStockRequest, { params: { siteId } });
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toContain('재고가 부족');
    });
  });
});