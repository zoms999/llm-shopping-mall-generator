import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { NotificationSystem, NotificationType, NotificationChannel, NotificationPriority } from '@/lib/notification-system';
import { prisma } from '@/lib/prisma';

// Mock nodemailer
vi.mock('nodemailer', () => ({
  default: {
    createTransporter: vi.fn(() => ({
      sendMail: vi.fn().mockResolvedValue({ messageId: 'test-message-id' }),
    })),
  },
}));

// Mock prisma
vi.mock('@/lib/prisma', () => ({
  prisma: {
    notification: {
      create: vi.fn(),
    },
    notificationLog: {
      create: vi.fn(),
    },
  },
}));

describe('NotificationSystem', () => {
  let notificationSystem: NotificationSystem;

  beforeEach(() => {
    // 환경 변수 설정
    process.env.EMAIL_HOST = 'smtp.test.com';
    process.env.EMAIL_PORT = '587';
    process.env.EMAIL_USER = 'test@example.com';
    process.env.EMAIL_PASS = 'password';
    process.env.EMAIL_FROM_NAME = 'Q.Shop Test';

    notificationSystem = new NotificationSystem();
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('sendNotification', () => {
    it('주문 완료 이메일 알림을 성공적으로 발송해야 함', async () => {
      const notificationData = {
        type: NotificationType.ORDER_COMPLETED,
        recipient: {
          email: 'customer@example.com',
          name: '홍길동',
        },
        data: {
          orderNumber: 'ORD-001',
          customerName: '홍길동',
          totalAmount: 50000,
          siteName: '테스트 쇼핑몰',
          items: [
            { name: '테스트 상품', quantity: 2, price: 25000 },
          ],
        },
        channels: [NotificationChannel.EMAIL],
        priority: NotificationPriority.HIGH,
        siteId: 'site-1',
        orderId: 'order-1',
      };

      const result = await notificationSystem.sendNotification(notificationData);

      expect(result.success).toBe(true);
      expect(result.results[NotificationChannel.EMAIL]).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('재고 부족 알림을 성공적으로 발송해야 함', async () => {
      const notificationData = {
        type: NotificationType.STOCK_LOW,
        recipient: {
          email: 'admin@example.com',
          userId: 'user-1',
        },
        data: {
          productName: '테스트 상품',
          currentStock: 3,
          threshold: 5,
          siteName: '테스트 쇼핑몰',
        },
        channels: [NotificationChannel.EMAIL, NotificationChannel.IN_APP],
        priority: NotificationPriority.HIGH,
        siteId: 'site-1',
        productId: 'product-1',
      };

      const result = await notificationSystem.sendNotification(notificationData);

      expect(result.success).toBe(true);
      expect(result.results[NotificationChannel.EMAIL]).toBe(true);
      expect(result.results[NotificationChannel.IN_APP]).toBe(true);
      expect(prisma.notification.create).toHaveBeenCalledWith({
        data: {
          userId: 'user-1',
          type: NotificationType.STOCK_LOW,
          title: '재고가 부족합니다',
          message: '테스트 상품의 재고가 부족합니다. (현재: 3개)',
          data: notificationData.data,
          isRead: false,
          siteId: 'site-1',
          orderId: undefined,
          productId: 'product-1',
        },
      });
    });

    it('관리자 초대 알림을 성공적으로 발송해야 함', async () => {
      const notificationData = {
        type: NotificationType.ADMIN_INVITED,
        recipient: {
          email: 'newadmin@example.com',
        },
        data: {
          inviterName: 'admin@example.com',
          siteName: '테스트 쇼핑몰',
          invitationUrl: 'https://example.com/invitation/token123',
          expiresAt: '2024년 1월 15일 오후 2:00',
        },
        channels: [NotificationChannel.EMAIL],
        priority: NotificationPriority.HIGH,
        siteId: 'site-1',
      };

      const result = await notificationSystem.sendNotification(notificationData);

      expect(result.success).toBe(true);
      expect(result.results[NotificationChannel.EMAIL]).toBe(true);
    });

    it('결제 완료 알림을 성공적으로 발송해야 함', async () => {
      const notificationData = {
        type: NotificationType.PAYMENT_COMPLETED,
        recipient: {
          email: 'customer@example.com',
          name: '홍길동',
        },
        data: {
          orderNumber: 'ORD-001',
          customerName: '홍길동',
          paymentMethod: '신용카드',
          amount: 50000,
          siteName: '테스트 쇼핑몰',
        },
        channels: [NotificationChannel.EMAIL],
        priority: NotificationPriority.HIGH,
        siteId: 'site-1',
        orderId: 'order-1',
      };

      const result = await notificationSystem.sendNotification(notificationData);

      expect(result.success).toBe(true);
      expect(result.results[NotificationChannel.EMAIL]).toBe(true);
    });

    it('배송 시작 알림을 성공적으로 발송해야 함', async () => {
      const notificationData = {
        type: NotificationType.ORDER_SHIPPED,
        recipient: {
          email: 'customer@example.com',
          name: '홍길동',
        },
        data: {
          orderNumber: 'ORD-001',
          customerName: '홍길동',
          trackingNumber: '1234567890',
          courier: 'CJ대한통운',
          siteName: '테스트 쇼핑몰',
        },
        channels: [NotificationChannel.EMAIL],
        priority: NotificationPriority.HIGH,
        siteId: 'site-1',
        orderId: 'order-1',
      };

      const result = await notificationSystem.sendNotification(notificationData);

      expect(result.success).toBe(true);
      expect(result.results[NotificationChannel.EMAIL]).toBe(true);
    });

    it('이메일 설정이 없으면 이메일 알림을 비활성화해야 함', async () => {
      // 환경 변수 제거
      delete process.env.EMAIL_HOST;
      
      const notificationSystemWithoutEmail = new NotificationSystem();
      
      const notificationData = {
        type: NotificationType.ORDER_COMPLETED,
        recipient: {
          email: 'customer@example.com',
          name: '홍길동',
        },
        data: {
          orderNumber: 'ORD-001',
          customerName: '홍길동',
          totalAmount: 50000,
          siteName: '테스트 쇼핑몰',
          items: [],
        },
        channels: [NotificationChannel.EMAIL],
        priority: NotificationPriority.HIGH,
      };

      const result = await notificationSystemWithoutEmail.sendNotification(notificationData);

      expect(result.success).toBe(false);
      expect(result.results[NotificationChannel.EMAIL]).toBe(false);
      expect(result.errors).toContain('EMAIL: Email transporter not configured');
    });

    it('알림 로그를 저장해야 함', async () => {
      const notificationData = {
        type: NotificationType.ORDER_COMPLETED,
        recipient: {
          email: 'customer@example.com',
          name: '홍길동',
        },
        data: {
          orderNumber: 'ORD-001',
          customerName: '홍길동',
          totalAmount: 50000,
          siteName: '테스트 쇼핑몰',
          items: [],
        },
        channels: [NotificationChannel.EMAIL],
        priority: NotificationPriority.HIGH,
        siteId: 'site-1',
        orderId: 'order-1',
      };

      await notificationSystem.sendNotification(notificationData);

      expect(prisma.notificationLog.create).toHaveBeenCalledWith({
        data: {
          type: NotificationType.ORDER_COMPLETED,
          recipientEmail: 'customer@example.com',
          channels: [NotificationChannel.EMAIL],
          results: { EMAIL: true },
          errors: null,
          siteId: 'site-1',
          orderId: 'order-1',
          productId: undefined,
        },
      });
    });
  });

  describe('getNotificationTitle', () => {
    it('알림 타입별 올바른 제목을 반환해야 함', () => {
      const testCases = [
        { type: NotificationType.ORDER_COMPLETED, expected: '주문이 완료되었습니다' },
        { type: NotificationType.ORDER_SHIPPED, expected: '상품이 발송되었습니다' },
        { type: NotificationType.STOCK_LOW, expected: '재고가 부족합니다' },
        { type: NotificationType.ADMIN_INVITED, expected: '관리자로 초대되었습니다' },
      ];

      testCases.forEach(({ type, expected }) => {
        // private 메서드 테스트를 위해 any로 캐스팅
        const title = (notificationSystem as any).getNotificationTitle(type);
        expect(title).toBe(expected);
      });
    });
  });

  describe('getNotificationMessage', () => {
    it('알림 타입별 올바른 메시지를 반환해야 함', () => {
      const testCases = [
        {
          type: NotificationType.ORDER_COMPLETED,
          data: { orderNumber: 'ORD-001' },
          expected: '주문번호 ORD-001의 주문이 완료되었습니다.',
        },
        {
          type: NotificationType.STOCK_LOW,
          data: { productName: '테스트 상품', currentStock: 3 },
          expected: '테스트 상품의 재고가 부족합니다. (현재: 3개)',
        },
        {
          type: NotificationType.ADMIN_INVITED,
          data: { siteName: '테스트 쇼핑몰' },
          expected: '테스트 쇼핑몰 사이트의 관리자로 초대되었습니다.',
        },
      ];

      testCases.forEach(({ type, data, expected }) => {
        // private 메서드 테스트를 위해 any로 캐스팅
        const message = (notificationSystem as any).getNotificationMessage(type, data);
        expect(message).toBe(expected);
      });
    });
  });
});