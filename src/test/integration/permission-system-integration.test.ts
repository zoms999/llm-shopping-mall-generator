import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { getServerSession } from 'next-auth';
import { prisma } from '@/lib/prisma';

// Import various API routes to test permissions
import { POST as inviteAdmin } from '@/app/api/sites/[siteId]/admins/invite/route';
import { PATCH as updatePermissions } from '@/app/api/sites/[siteId]/admins/[adminId]/permissions/route';
import { DELETE as removeAdmin } from '@/app/api/sites/[siteId]/admins/[adminId]/route';
import { POST as createProduct } from '@/app/api/sites/[siteId]/products/route';
import { PATCH as updateProduct } from '@/app/api/sites/[siteId]/products/[productId]/route';
import { GET as getOrders } from '@/app/api/sites/[siteId]/orders/route';
import { PATCH as updateOrderStatus } from '@/app/api/sites/[siteId]/orders/[orderId]/status/route';
import { PATCH as updateSiteSettings } from '@/app/api/sites/[siteId]/settings/route';

// Mock dependencies
vi.mock('next-auth', () => ({
  getServerSession: vi.fn(),
}));

vi.mock('@/lib/prisma', () => ({
  prisma: {
    user: {
      findUnique: vi.fn(),
    },
    site: {
      findFirst: vi.fn(),
      findUnique: vi.fn(),
    },
    siteAdmin: {
      findFirst: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
    adminInvitation: {
      create: vi.fn(),
      findFirst: vi.fn(),
    },
    product: {
      findMany: vi.fn(),
      create: vi.fn(),
      findFirst: vi.fn(),
      update: vi.fn(),
    },
    order: {
      findMany: vi.fn(),
      findFirst: vi.fn(),
      update: vi.fn(),
    },
    siteSettings: {
      upsert: vi.fn(),
    },
  },
}));

vi.mock('@/lib/email', () => ({
  emailService: {
    sendAdminInvitation: vi.fn().mockResolvedValue(true),
  },
}));

describe('Permission System Integration Tests', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('Site Owner Permissions', () => {
    beforeEach(() => {
      // Setup site owner session
      (getServerSession as any).mockResolvedValue({
        user: { email: 'owner@example.com' }
      });

      (prisma.user.findUnique as any).mockResolvedValue({
        id: 'owner-1',
        email: 'owner@example.com'
      });

      // Site owner has full access
      (prisma.site.findFirst as any).mockResolvedValue({
        id: 'site-1',
        ownerId: 'owner-1',
        name: '테스트 쇼핑몰'
      });
    });

    it('사이트 소유자는 관리자를 초대할 수 있어야 함', async () => {
      (prisma.adminInvitation.findFirst as any).mockResolvedValue(null);
      (prisma.adminInvitation.create as any).mockResolvedValue({
        id: 'invitation-1',
        email: 'newadmin@example.com',
        token: 'invitation-token',
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
      });

      const request = new NextRequest('http://localhost/api/sites/site-1/admins/invite', {
        method: 'POST',
        body: JSON.stringify({
          email: 'newadmin@example.com',
          permissions: {
            canManageProducts: true,
            canManageOrders: false,
            canManageSettings: false,
            canManageAdmins: false
          }
        })
      });

      const response = await inviteAdmin(request, { params: { siteId: 'site-1' } });
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.message).toContain('초대가 성공적으로 발송');
    });

    it('사이트 소유자는 관리자 권한을 변경할 수 있어야 함', async () => {
      (prisma.siteAdmin.findFirst as any).mockResolvedValue({
        id: 'admin-1',
        role: 'admin',
        user: { id: 'admin-user-1', email: 'admin@example.com' }
      });

      (prisma.siteAdmin.update as any).mockResolvedValue({
        id: 'admin-1',
        permissions: {
          canManageProducts: false,
          canManageOrders: true,
          canManageSettings: true,
          canManageAdmins: false
        }
      });

      const request = new NextRequest('http://localhost/api/sites/site-1/admins/admin-1/permissions', {
        method: 'PATCH',
        body: JSON.stringify({
          permissions: {
            canManageProducts: false,
            canManageOrders: true,
            canManageSettings: true,
            canManageAdmins: false,
            canViewAnalytics: true
          }
        })
      });

      const response = await updatePermissions(request, { 
        params: { siteId: 'site-1', adminId: 'admin-1' } 
      });
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.message).toContain('권한이 성공적으로 업데이트');
    });

    it('사이트 소유자는 관리자를 제거할 수 있어야 함', async () => {
      (prisma.siteAdmin.findFirst as any).mockResolvedValue({
        id: 'admin-1',
        role: 'admin',
        user: { id: 'admin-user-1', email: 'admin@example.com' }
      });

      (prisma.siteAdmin.delete as any).mockResolvedValue({
        id: 'admin-1'
      });

      const request = new NextRequest('http://localhost/api/sites/site-1/admins/admin-1', {
        method: 'DELETE'
      });

      const response = await removeAdmin(request, { 
        params: { siteId: 'site-1', adminId: 'admin-1' } 
      });
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.message).toContain('관리자가 제거되었습니다');
    });

    it('사이트 소유자는 모든 기능에 접근할 수 있어야 함', async () => {
      // Test product creation
      (prisma.product.create as any).mockResolvedValue({
        id: 'product-1',
        title: '새 상품',
        price: 10000
      });

      const productRequest = new NextRequest('http://localhost/api/sites/site-1/products', {
        method: 'POST',
        body: JSON.stringify({
          title: '새 상품',
          price: 10000,
          category: '테스트',
          stock: 100
        })
      });

      const productResponse = await createProduct(productRequest, { params: { siteId: 'site-1' } });
      expect(productResponse.status).toBe(201);

      // Test order access
      (prisma.order.findMany as any).mockResolvedValue([]);

      const orderRequest = new NextRequest('http://localhost/api/sites/site-1/orders');
      const orderResponse = await getOrders(orderRequest, { params: { siteId: 'site-1' } });
      expect(orderResponse.status).toBe(200);

      // Test settings update
      (prisma.siteSettings.upsert as any).mockResolvedValue({
        id: 'settings-1',
        siteId: 'site-1'
      });

      const settingsRequest = new NextRequest('http://localhost/api/sites/site-1/settings', {
        method: 'PATCH',
        body: JSON.stringify({
          name: '업데이트된 사이트명'
        })
      });

      const settingsResponse = await updateSiteSettings(settingsRequest, { params: { siteId: 'site-1' } });
      expect(settingsResponse.status).toBe(200);
    });
  });

  describe('Admin Permissions', () => {
    beforeEach(() => {
      // Setup admin session
      (getServerSession as any).mockResolvedValue({
        user: { email: 'admin@example.com' }
      });

      (prisma.user.findUnique as any).mockResolvedValue({
        id: 'admin-1',
        email: 'admin@example.com'
      });

      // Not site owner
      (prisma.site.findFirst as any).mockResolvedValue(null);
    });

    it('상품 관리 권한이 있는 관리자는 상품을 관리할 수 있어야 함', async () => {
      (prisma.siteAdmin.findFirst as any).mockResolvedValue({
        id: 'admin-1',
        role: 'admin',
        permissions: {
          canManageProducts: true,
          canManageOrders: false,
          canManageSettings: false,
          canManageAdmins: false
        },
        user: { id: 'admin-1', email: 'admin@example.com' }
      });

      (prisma.product.create as any).mockResolvedValue({
        id: 'product-1',
        title: '새 상품'
      });

      const request = new NextRequest('http://localhost/api/sites/site-1/products', {
        method: 'POST',
        body: JSON.stringify({
          title: '새 상품',
          price: 10000,
          category: '테스트',
          stock: 100
        })
      });

      const response = await createProduct(request, { params: { siteId: 'site-1' } });
      expect(response.status).toBe(201);
    });

    it('상품 관리 권한이 없는 관리자는 상품을 관리할 수 없어야 함', async () => {
      (prisma.siteAdmin.findFirst as any).mockResolvedValue({
        id: 'admin-1',
        role: 'admin',
        permissions: {
          canManageProducts: false, // 권한 없음
          canManageOrders: true,
          canManageSettings: false,
          canManageAdmins: false
        },
        user: { id: 'admin-1', email: 'admin@example.com' }
      });

      const request = new NextRequest('http://localhost/api/sites/site-1/products', {
        method: 'POST',
        body: JSON.stringify({
          title: '새 상품',
          price: 10000
        })
      });

      const response = await createProduct(request, { params: { siteId: 'site-1' } });
      expect(response.status).toBe(403);
    });

    it('주문 관리 권한이 있는 관리자는 주문을 관리할 수 있어야 함', async () => {
      (prisma.siteAdmin.findFirst as any).mockResolvedValue({
        id: 'admin-1',
        role: 'admin',
        permissions: {
          canManageProducts: false,
          canManageOrders: true, // 권한 있음
          canManageSettings: false,
          canManageAdmins: false
        },
        user: { id: 'admin-1', email: 'admin@example.com' }
      });

      (prisma.order.findMany as any).mockResolvedValue([
        { id: 'order-1', status: 'PENDING' }
      ]);

      const request = new NextRequest('http://localhost/api/sites/site-1/orders');
      const response = await getOrders(request, { params: { siteId: 'site-1' } });
      
      expect(response.status).toBe(200);
    });

    it('설정 관리 권한이 있는 관리자는 사이트 설정을 변경할 수 있어야 함', async () => {
      (prisma.siteAdmin.findFirst as any).mockResolvedValue({
        id: 'admin-1',
        role: 'admin',
        permissions: {
          canManageProducts: false,
          canManageOrders: false,
          canManageSettings: true, // 권한 있음
          canManageAdmins: false
        },
        user: { id: 'admin-1', email: 'admin@example.com' }
      });

      (prisma.siteSettings.upsert as any).mockResolvedValue({
        id: 'settings-1',
        siteId: 'site-1'
      });

      const request = new NextRequest('http://localhost/api/sites/site-1/settings', {
        method: 'PATCH',
        body: JSON.stringify({
          name: '업데이트된 사이트명'
        })
      });

      const response = await updateSiteSettings(request, { params: { siteId: 'site-1' } });
      expect(response.status).toBe(200);
    });

    it('관리자 관리 권한이 없는 관리자는 다른 관리자를 초대할 수 없어야 함', async () => {
      (prisma.siteAdmin.findFirst as any).mockResolvedValue({
        id: 'admin-1',
        role: 'admin',
        permissions: {
          canManageProducts: true,
          canManageOrders: true,
          canManageSettings: true,
          canManageAdmins: false // 권한 없음
        },
        user: { id: 'admin-1', email: 'admin@example.com' }
      });

      const request = new NextRequest('http://localhost/api/sites/site-1/admins/invite', {
        method: 'POST',
        body: JSON.stringify({
          email: 'newadmin@example.com',
          permissions: {
            canManageProducts: true,
            canManageOrders: false,
            canManageSettings: false,
            canManageAdmins: false
          }
        })
      });

      const response = await inviteAdmin(request, { params: { siteId: 'site-1' } });
      expect(response.status).toBe(403);
    });
  });

  describe('Unauthorized Access', () => {
    beforeEach(() => {
      // Setup unauthorized user session
      (getServerSession as any).mockResolvedValue({
        user: { email: 'unauthorized@example.com' }
      });

      (prisma.user.findUnique as any).mockResolvedValue({
        id: 'unauthorized-1',
        email: 'unauthorized@example.com'
      });

      // Not site owner and not admin
      (prisma.site.findFirst as any).mockResolvedValue(null);
      (prisma.siteAdmin.findFirst as any).mockResolvedValue(null);
    });

    it('권한이 없는 사용자는 모든 관리 기능에 접근할 수 없어야 함', async () => {
      // Test product creation
      const productRequest = new NextRequest('http://localhost/api/sites/site-1/products', {
        method: 'POST',
        body: JSON.stringify({
          title: '새 상품',
          price: 10000
        })
      });

      const productResponse = await createProduct(productRequest, { params: { siteId: 'site-1' } });
      expect(productResponse.status).toBe(403);

      // Test order access
      const orderRequest = new NextRequest('http://localhost/api/sites/site-1/orders');
      const orderResponse = await getOrders(orderRequest, { params: { siteId: 'site-1' } });
      expect(orderResponse.status).toBe(403);

      // Test admin invitation
      const adminRequest = new NextRequest('http://localhost/api/sites/site-1/admins/invite', {
        method: 'POST',
        body: JSON.stringify({
          email: 'newadmin@example.com',
          permissions: {}
        })
      });

      const adminResponse = await inviteAdmin(adminRequest, { params: { siteId: 'site-1' } });
      expect(adminResponse.status).toBe(403);
    });
  });

  describe('Permission Inheritance and Hierarchy', () => {
    it('사이트 소유자는 자신의 권한을 변경할 수 없어야 함', async () => {
      (getServerSession as any).mockResolvedValue({
        user: { email: 'owner@example.com' }
      });

      (prisma.user.findUnique as any).mockResolvedValue({
        id: 'owner-1',
        email: 'owner@example.com'
      });

      (prisma.site.findFirst as any).mockResolvedValue({
        id: 'site-1',
        ownerId: 'owner-1'
      });

      (prisma.siteAdmin.findFirst as any).mockResolvedValue({
        id: 'owner-admin-1',
        role: 'OWNER',
        user: { id: 'owner-1', email: 'owner@example.com' }
      });

      const request = new NextRequest('http://localhost/api/sites/site-1/admins/owner-admin-1/permissions', {
        method: 'PATCH',
        body: JSON.stringify({
          permissions: {
            canManageProducts: false // 소유자 권한 제한 시도
          }
        })
      });

      const response = await updatePermissions(request, { 
        params: { siteId: 'site-1', adminId: 'owner-admin-1' } 
      });

      expect(response.status).toBe(403);
    });

    it('관리자는 자신보다 높은 권한을 가진 관리자를 관리할 수 없어야 함', async () => {
      (getServerSession as any).mockResolvedValue({
        user: { email: 'admin@example.com' }
      });

      (prisma.user.findUnique as any).mockResolvedValue({
        id: 'admin-1',
        email: 'admin@example.com'
      });

      (prisma.site.findFirst as any).mockResolvedValue(null);

      // 현재 사용자는 일반 관리자
      (prisma.siteAdmin.findFirst as any)
        .mockResolvedValueOnce({
          id: 'admin-1',
          role: 'admin',
          permissions: {
            canManageAdmins: true // 관리자 관리 권한 있음
          },
          user: { id: 'admin-1', email: 'admin@example.com' }
        })
        // 대상은 소유자
        .mockResolvedValueOnce({
          id: 'owner-admin-1',
          role: 'OWNER', // 소유자 역할
          user: { id: 'owner-1', email: 'owner@example.com' }
        });

      const request = new NextRequest('http://localhost/api/sites/site-1/admins/owner-admin-1/permissions', {
        method: 'PATCH',
        body: JSON.stringify({
          permissions: {
            canManageProducts: false
          }
        })
      });

      const response = await updatePermissions(request, { 
        params: { siteId: 'site-1', adminId: 'owner-admin-1' } 
      });

      expect(response.status).toBe(403);
    });
  });

  describe('Cross-Site Permission Isolation', () => {
    it('다른 사이트의 관리자는 접근할 수 없어야 함', async () => {
      (getServerSession as any).mockResolvedValue({
        user: { email: 'admin@example.com' }
      });

      (prisma.user.findUnique as any).mockResolvedValue({
        id: 'admin-1',
        email: 'admin@example.com'
      });

      // 다른 사이트(site-2)의 관리자
      (prisma.site.findFirst as any).mockResolvedValue(null);
      (prisma.siteAdmin.findFirst as any).mockResolvedValue(null);

      const request = new NextRequest('http://localhost/api/sites/site-1/products', {
        method: 'POST',
        body: JSON.stringify({
          title: '새 상품',
          price: 10000
        })
      });

      const response = await createProduct(request, { params: { siteId: 'site-1' } });
      expect(response.status).toBe(403);
    });
  });
});