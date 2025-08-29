import { describe, it, expect, vi } from 'vitest';
import { hasPermission, withSitePermission, withOwnerPermission } from '@/lib/permissions';
import type { SiteAccess } from '@/lib/permissions';

// Mock next-auth
vi.mock('next-auth', () => ({
  getServerSession: vi.fn(),
}));

// Mock prisma
vi.mock('@/lib/prisma', () => ({
  prisma: {
    site: {
      findFirst: vi.fn(),
    },
    siteAdmin: {
      findFirst: vi.fn(),
    },
  },
}));

const { getServerSession } = await import('next-auth');
const { prisma } = await import('@/lib/prisma');

describe('Permission System Unit Tests', () => {
  describe('hasPermission', () => {
    it('should return true for owner regardless of specific permission', () => {
      const ownerAccess: SiteAccess = {
        isOwner: true,
        isAdmin: true,
        permissions: {
          canManageProducts: true,
          canManageOrders: true,
          canManageSettings: true,
          canManageAdmins: true,
        },
      };

      expect(hasPermission(ownerAccess, 'canManageProducts')).toBe(true);
      expect(hasPermission(ownerAccess, 'canManageOrders')).toBe(true);
      expect(hasPermission(ownerAccess, 'canManageSettings')).toBe(true);
      expect(hasPermission(ownerAccess, 'canManageAdmins')).toBe(true);
    });

    it('should return correct permission for admin', () => {
      const adminAccess: SiteAccess = {
        isOwner: false,
        isAdmin: true,
        permissions: {
          canManageProducts: true,
          canManageOrders: false,
          canManageSettings: false,
          canManageAdmins: false,
        },
      };

      expect(hasPermission(adminAccess, 'canManageProducts')).toBe(true);
      expect(hasPermission(adminAccess, 'canManageOrders')).toBe(false);
      expect(hasPermission(adminAccess, 'canManageSettings')).toBe(false);
      expect(hasPermission(adminAccess, 'canManageAdmins')).toBe(false);
    });

    it('should return false for null access', () => {
      expect(hasPermission(null, 'canManageProducts')).toBe(false);
      expect(hasPermission(null, 'canManageOrders')).toBe(false);
      expect(hasPermission(null, 'canManageSettings')).toBe(false);
      expect(hasPermission(null, 'canManageAdmins')).toBe(false);
    });
  });

  describe('withSitePermission', () => {
    const mockSession = {
      user: {
        id: 'test-user-id',
        email: 'owner@test.com',
      },
    };

    const mockSite = {
      id: 'test-site-id',
      name: 'Test Site',
      ownerId: 'test-user-id',
    };

    beforeEach(() => {
      vi.clearAllMocks();
    });

    it('should allow access for site owner', async () => {
      vi.mocked(getServerSession).mockResolvedValue(mockSession);
      vi.mocked(prisma.site.findFirst).mockResolvedValue(mockSite);
      vi.mocked(prisma.siteAdmin.findFirst).mockResolvedValue(null);

      const result = await withSitePermission('test-site-id');

      expect(result.success).toBe(true);
      expect(result.access?.isOwner).toBe(true);
      expect(result.session).toBeTruthy();
    });

    it('should allow access for admin with required permission', async () => {
      vi.mocked(getServerSession).mockResolvedValue(mockSession);
      vi.mocked(prisma.site.findFirst).mockResolvedValue(null); // Not owner
      vi.mocked(prisma.siteAdmin.findFirst).mockResolvedValue({
        id: 'admin-id',
        role: 'ADMIN',
        permissions: {
          canManageProducts: true,
          canManageOrders: false,
          canManageSettings: false,
          canManageAdmins: false,
        },
      } as any);

      const result = await withSitePermission('test-site-id', 'canManageProducts');

      expect(result.success).toBe(true);
      expect(result.access?.isAdmin).toBe(true);
      expect(result.access?.isOwner).toBe(false);
    });

    it('should deny access for admin without required permission', async () => {
      vi.mocked(getServerSession).mockResolvedValue(mockSession);
      vi.mocked(prisma.site.findFirst).mockResolvedValue(null); // Not owner
      vi.mocked(prisma.siteAdmin.findFirst).mockResolvedValue({
        id: 'admin-id',
        role: 'ADMIN',
        permissions: {
          canManageProducts: true,
          canManageOrders: false,
          canManageSettings: false,
          canManageAdmins: false,
        },
      } as any);

      const result = await withSitePermission('test-site-id', 'canManageOrders');

      expect(result.success).toBe(false);
      expect(result.response?.status).toBe(403);
    });

    it('should deny access for unauthenticated user', async () => {
      vi.mocked(getServerSession).mockResolvedValue(null);

      const result = await withSitePermission('test-site-id');

      expect(result.success).toBe(false);
      expect(result.response?.status).toBe(401);
    });

    it('should deny access for unauthorized user', async () => {
      vi.mocked(getServerSession).mockResolvedValue(mockSession);
      vi.mocked(prisma.site.findFirst).mockResolvedValue(null);
      vi.mocked(prisma.siteAdmin.findFirst).mockResolvedValue(null);

      const result = await withSitePermission('test-site-id');

      expect(result.success).toBe(false);
      expect(result.response?.status).toBe(404);
    });
  });

  describe('withOwnerPermission', () => {
    const mockSession = {
      user: {
        id: 'test-user-id',
        email: 'owner@test.com',
      },
    };

    const mockSite = {
      id: 'test-site-id',
      name: 'Test Site',
      ownerId: 'test-user-id',
    };

    beforeEach(() => {
      vi.clearAllMocks();
    });

    it('should allow access for site owner', async () => {
      vi.mocked(getServerSession).mockResolvedValue(mockSession);
      vi.mocked(prisma.site.findFirst).mockResolvedValue(mockSite);
      vi.mocked(prisma.siteAdmin.findFirst).mockResolvedValue(null);

      const result = await withOwnerPermission('test-site-id');

      expect(result.success).toBe(true);
      expect(result.access?.isOwner).toBe(true);
    });

    it('should deny access for admin (non-owner)', async () => {
      vi.mocked(getServerSession).mockResolvedValue(mockSession);
      vi.mocked(prisma.site.findFirst).mockResolvedValue(null); // Not owner
      vi.mocked(prisma.siteAdmin.findFirst).mockResolvedValue({
        id: 'admin-id',
        role: 'ADMIN',
        permissions: {
          canManageProducts: true,
          canManageOrders: true,
          canManageSettings: true,
          canManageAdmins: true,
        },
      } as any);

      const result = await withOwnerPermission('test-site-id');

      expect(result.success).toBe(false);
      expect(result.response?.status).toBe(403);
    });
  });
});