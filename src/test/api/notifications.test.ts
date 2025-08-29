import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { GET, PATCH, DELETE } from '@/app/api/notifications/route';
import { GET as getSettings, PATCH as updateSettings } from '@/app/api/notifications/settings/route';
import { getServerSession } from 'next-auth';
import { prisma } from '@/lib/prisma';

// Mock dependencies
vi.mock('next-auth', () => ({
  getServerSession: vi.fn(),
}));

vi.mock('@/lib/prisma', () => ({
  prisma: {
    notification: {
      findMany: vi.fn(),
      count: vi.fn(),
      updateMany: vi.fn(),
      deleteMany: vi.fn(),
    },
    user: {
      findUnique: vi.fn(),
      update: vi.fn(),
    },
  },
}));

describe('/api/notifications', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('GET /api/notifications', () => {
    it('인증된 사용자의 알림 목록을 반환해야 함', async () => {
      const mockSession = {
        user: { id: 'user-1', email: 'user@example.com' },
      };

      const mockNotifications = [
        {
          id: 'notif-1',
          type: 'ORDER_COMPLETED',
          title: '주문이 완료되었습니다',
          message: '주문번호 ORD-001의 주문이 완료되었습니다.',
          data: { orderNumber: 'ORD-001' },
          isRead: false,
          createdAt: new Date('2024-01-01T10:00:00Z'),
          readAt: null,
          site: { id: 'site-1', name: '테스트 쇼핑몰', slug: 'test-shop' },
          order: { id: 'order-1', customerName: '홍길동', totalAmount: 50000 },
          product: null,
        },
      ];

      (getServerSession as any).mockResolvedValue(mockSession);
      (prisma.notification.findMany as any).mockResolvedValue(mockNotifications);
      (prisma.notification.count as any).mockResolvedValue(1);

      const request = new NextRequest('http://localhost/api/notifications?page=1&limit=20');
      const response = await GET(request);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.success).toBe(true);
      expect(data.notifications).toHaveLength(1);
      expect(data.notifications[0]).toMatchObject({
        id: 'notif-1',
        type: 'ORDER_COMPLETED',
        title: '주문이 완료되었습니다',
        isRead: false,
      });
      expect(data.pagination).toMatchObject({
        page: 1,
        limit: 20,
        total: 1,
        totalPages: 1,
      });
    });

    it('읽지 않은 알림만 필터링해야 함', async () => {
      const mockSession = {
        user: { id: 'user-1', email: 'user@example.com' },
      };

      (getServerSession as any).mockResolvedValue(mockSession);
      (prisma.notification.findMany as any).mockResolvedValue([]);
      (prisma.notification.count as any).mockResolvedValue(0);

      const request = new NextRequest('http://localhost/api/notifications?unreadOnly=true');
      await GET(request);

      expect(prisma.notification.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            userId: 'user-1',
            isRead: false,
          }),
        })
      );
    });

    it('특정 사이트의 알림만 필터링해야 함', async () => {
      const mockSession = {
        user: { id: 'user-1', email: 'user@example.com' },
      };

      (getServerSession as any).mockResolvedValue(mockSession);
      (prisma.notification.findMany as any).mockResolvedValue([]);
      (prisma.notification.count as any).mockResolvedValue(0);

      const request = new NextRequest('http://localhost/api/notifications?siteId=site-1');
      await GET(request);

      expect(prisma.notification.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            userId: 'user-1',
            siteId: 'site-1',
          }),
        })
      );
    });

    it('인증되지 않은 사용자는 401 오류를 반환해야 함', async () => {
      (getServerSession as any).mockResolvedValue(null);

      const request = new NextRequest('http://localhost/api/notifications');
      const response = await GET(request);

      expect(response.status).toBe(401);
    });
  });

  describe('PATCH /api/notifications', () => {
    it('알림을 읽음으로 표시해야 함', async () => {
      const mockSession = {
        user: { id: 'user-1', email: 'user@example.com' },
      };

      const mockNotifications = [
        { id: 'notif-1', userId: 'user-1' },
        { id: 'notif-2', userId: 'user-1' },
      ];

      (getServerSession as any).mockResolvedValue(mockSession);
      (prisma.notification.findMany as any).mockResolvedValue(mockNotifications);
      (prisma.notification.updateMany as any).mockResolvedValue({ count: 2 });

      const request = new NextRequest('http://localhost/api/notifications', {
        method: 'PATCH',
        body: JSON.stringify({
          notificationIds: ['notif-1', 'notif-2'],
          markAsRead: true,
        }),
      });

      const response = await PATCH(request);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.success).toBe(true);
      expect(data.updatedCount).toBe(2);
      expect(prisma.notification.updateMany).toHaveBeenCalledWith({
        where: {
          id: { in: ['notif-1', 'notif-2'] },
          userId: 'user-1',
        },
        data: {
          isRead: true,
          readAt: expect.any(Date),
        },
      });
    });

    it('존재하지 않는 알림 ID가 포함되면 404 오류를 반환해야 함', async () => {
      const mockSession = {
        user: { id: 'user-1', email: 'user@example.com' },
      };

      (getServerSession as any).mockResolvedValue(mockSession);
      (prisma.notification.findMany as any).mockResolvedValue([
        { id: 'notif-1', userId: 'user-1' },
      ]);

      const request = new NextRequest('http://localhost/api/notifications', {
        method: 'PATCH',
        body: JSON.stringify({
          notificationIds: ['notif-1', 'notif-nonexistent'],
        }),
      });

      const response = await PATCH(request);

      expect(response.status).toBe(404);
    });
  });

  describe('DELETE /api/notifications', () => {
    it('특정 알림들을 삭제해야 함', async () => {
      const mockSession = {
        user: { id: 'user-1', email: 'user@example.com' },
      };

      (getServerSession as any).mockResolvedValue(mockSession);
      (prisma.notification.deleteMany as any).mockResolvedValue({ count: 2 });

      const request = new NextRequest('http://localhost/api/notifications?ids=notif-1,notif-2');
      const response = await DELETE(request);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.success).toBe(true);
      expect(data.deletedCount).toBe(2);
      expect(prisma.notification.deleteMany).toHaveBeenCalledWith({
        where: {
          id: { in: ['notif-1', 'notif-2'] },
          userId: 'user-1',
        },
      });
    });

    it('모든 알림을 삭제해야 함', async () => {
      const mockSession = {
        user: { id: 'user-1', email: 'user@example.com' },
      };

      (getServerSession as any).mockResolvedValue(mockSession);
      (prisma.notification.deleteMany as any).mockResolvedValue({ count: 5 });

      const request = new NextRequest('http://localhost/api/notifications?deleteAll=true');
      const response = await DELETE(request);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.deletedCount).toBe(5);
      expect(prisma.notification.deleteMany).toHaveBeenCalledWith({
        where: {
          userId: 'user-1',
        },
      });
    });
  });
});

describe('/api/notifications/settings', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('GET /api/notifications/settings', () => {
    it('사용자의 알림 설정을 반환해야 함', async () => {
      const mockSession = {
        user: { id: 'user-1', email: 'user@example.com' },
      };

      const mockUser = {
        id: 'user-1',
        email: 'user@example.com',
        notificationSettings: {
          emailNotifications: {
            orderCompleted: true,
            orderShipped: false,
          },
        },
      };

      (getServerSession as any).mockResolvedValue(mockSession);
      (prisma.user.findUnique as any).mockResolvedValue(mockUser);

      const request = new NextRequest('http://localhost/api/notifications/settings');
      const response = await getSettings(request);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.success).toBe(true);
      expect(data.settings.emailNotifications.orderCompleted).toBe(true);
      expect(data.settings.emailNotifications.orderShipped).toBe(false);
    });

    it('설정이 없는 사용자는 기본 설정을 반환해야 함', async () => {
      const mockSession = {
        user: { id: 'user-1', email: 'user@example.com' },
      };

      const mockUser = {
        id: 'user-1',
        email: 'user@example.com',
        notificationSettings: null,
      };

      (getServerSession as any).mockResolvedValue(mockSession);
      (prisma.user.findUnique as any).mockResolvedValue(mockUser);

      const request = new NextRequest('http://localhost/api/notifications/settings');
      const response = await getSettings(request);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.settings.emailNotifications.orderCompleted).toBe(true);
      expect(data.settings.smsNotifications.orderCompleted).toBe(false);
    });
  });

  describe('PATCH /api/notifications/settings', () => {
    it('알림 설정을 업데이트해야 함', async () => {
      const mockSession = {
        user: { id: 'user-1', email: 'user@example.com' },
      };

      const mockCurrentUser = {
        notificationSettings: {
          emailNotifications: {
            orderCompleted: true,
          },
        },
      };

      const mockUpdatedUser = {
        id: 'user-1',
        email: 'user@example.com',
        notificationSettings: {
          emailNotifications: {
            orderCompleted: false,
            orderShipped: true,
          },
        },
      };

      (getServerSession as any).mockResolvedValue(mockSession);
      (prisma.user.findUnique as any).mockResolvedValue(mockCurrentUser);
      (prisma.user.update as any).mockResolvedValue(mockUpdatedUser);

      const request = new NextRequest('http://localhost/api/notifications/settings', {
        method: 'PATCH',
        body: JSON.stringify({
          emailNotifications: {
            orderCompleted: false,
            orderShipped: true,
          },
        }),
      });

      const response = await updateSettings(request);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.success).toBe(true);
      expect(data.message).toBe('알림 설정이 업데이트되었습니다');
      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: 'user-1' },
        data: {
          notificationSettings: expect.objectContaining({
            emailNotifications: {
              orderCompleted: false,
              orderShipped: true,
            },
          }),
        },
        select: {
          id: true,
          email: true,
          notificationSettings: true,
        },
      });
    });

    it('잘못된 설정 데이터는 400 오류를 반환해야 함', async () => {
      const mockSession = {
        user: { id: 'user-1', email: 'user@example.com' },
      };

      (getServerSession as any).mockResolvedValue(mockSession);

      const request = new NextRequest('http://localhost/api/notifications/settings', {
        method: 'PATCH',
        body: JSON.stringify({
          emailNotifications: {
            invalidField: 'invalid',
          },
        }),
      });

      const response = await updateSettings(request);

      expect(response.status).toBe(400);
    });
  });
});