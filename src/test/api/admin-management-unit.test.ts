import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';
import { POST as inviteAdmin } from '@/app/api/sites/[siteId]/admins/invite/route';
import { POST as acceptInvitation } from '@/app/api/admin-invitations/[token]/accept/route';

// Mock dependencies
vi.mock('@/lib/prisma', () => ({
  prisma: {
    site: {
      findFirst: vi.fn(),
    },
    siteAdmin: {
      findFirst: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
      findMany: vi.fn(),
      findUnique: vi.fn(),
    },
    adminInvitation: {
      findFirst: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      findMany: vi.fn(),
      findUnique: vi.fn(),
    },
    user: {
      findUnique: vi.fn(),
    },
    $transaction: vi.fn(),
  },
}));

vi.mock('@/lib/email', () => ({
  emailService: {
    sendAdminInvitation: vi.fn().mockResolvedValue(true),
  },
}));

vi.mock('next-auth', () => ({
  getServerSession: vi.fn(),
}));

vi.mock('crypto', async (importOriginal) => {
  const actual = await importOriginal<typeof import('crypto')>();
  return {
    ...actual,
    randomBytes: vi.fn().mockReturnValue({
      toString: vi.fn().mockReturnValue('mock-token-123'),
    }),
  };
});

const { prisma } = await import('@/lib/prisma');
const { getServerSession } = await import('next-auth');

describe('Admin Management API Unit Tests', () => {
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

  describe('POST /api/sites/[siteId]/admins/invite', () => {
    it('should successfully invite an admin', async () => {
      // Setup mocks
      vi.mocked(getServerSession).mockResolvedValue(mockSession);
      vi.mocked(prisma.site.findFirst).mockResolvedValue(mockSite);
      vi.mocked(prisma.siteAdmin.findFirst).mockResolvedValue(null);
      vi.mocked(prisma.adminInvitation.findFirst).mockResolvedValue(null);
      vi.mocked(prisma.adminInvitation.create).mockResolvedValue({
        id: 'invitation-id',
        email: 'admin@test.com',
        token: 'mock-token-123',
        permissions: { canManageProducts: true },
        expiresAt: new Date(),
        createdAt: new Date(),
        site: mockSite,
        inviter: { email: 'owner@test.com' },
      } as any);

      const request = new NextRequest('http://localhost:3000/api/sites/test-site/admins/invite', {
        method: 'POST',
        body: JSON.stringify({
          email: 'admin@test.com',
          permissions: {
            canManageProducts: true,
            canManageOrders: false,
            canManageSettings: false,
            canManageAdmins: false,
          },
        }),
      });

      const response = await inviteAdmin(request, { params: { siteId: 'test-site-id' } });
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.message).toBe('초대가 성공적으로 발송되었습니다');
      expect(data.invitation.email).toBe('admin@test.com');
      expect(prisma.adminInvitation.create).toHaveBeenCalled();
    });

    it('should reject invitation for already existing admin', async () => {
      vi.mocked(getServerSession).mockResolvedValue(mockSession);
      vi.mocked(prisma.site.findFirst).mockResolvedValue(mockSite);
      vi.mocked(prisma.siteAdmin.findFirst).mockResolvedValue({
        id: 'existing-admin-id',
        userId: 'admin-user-id',
        siteId: 'test-site-id',
      } as any);

      const request = new NextRequest('http://localhost:3000/api/sites/test-site/admins/invite', {
        method: 'POST',
        body: JSON.stringify({
          email: 'admin@test.com',
          permissions: { canManageProducts: true },
        }),
      });

      const response = await inviteAdmin(request, { params: { siteId: 'test-site-id' } });
      const data = await response.json();

      expect(response.status).toBe(409);
      expect(data.error).toBe('이미 관리자로 등록된 사용자입니다');
    });

    it('should reject unauthorized access', async () => {
      vi.mocked(getServerSession).mockResolvedValue(null);

      const request = new NextRequest('http://localhost:3000/api/sites/test-site/admins/invite', {
        method: 'POST',
        body: JSON.stringify({
          email: 'admin@test.com',
          permissions: { canManageProducts: true },
        }),
      });

      const response = await inviteAdmin(request, { params: { siteId: 'test-site-id' } });
      const data = await response.json();

      expect(response.status).toBe(401);
      expect(data.error).toBe('로그인이 필요합니다');
    });

    it('should reject access for non-owner', async () => {
      vi.mocked(getServerSession).mockResolvedValue(mockSession);
      vi.mocked(prisma.site.findFirst).mockResolvedValue(null); // Site not found for this user

      const request = new NextRequest('http://localhost:3000/api/sites/test-site/admins/invite', {
        method: 'POST',
        body: JSON.stringify({
          email: 'admin@test.com',
          permissions: { canManageProducts: true },
        }),
      });

      const response = await inviteAdmin(request, { params: { siteId: 'test-site-id' } });
      const data = await response.json();

      expect(response.status).toBe(404);
      expect(data.error).toBe('사이트를 찾을 수 없거나 권한이 없습니다');
    });
  });

  describe('POST /api/admin-invitations/[token]/accept', () => {
    const mockInvitation = {
      id: 'invitation-id',
      siteId: 'test-site-id',
      email: 'admin@test.com',
      token: 'test-token-123',
      permissions: { canManageProducts: true },
      invitedBy: 'test-user-id',
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      site: mockSite,
    };

    const mockAdminSession = {
      user: {
        id: 'test-admin-id',
        email: 'admin@test.com',
      },
    };

    it('should successfully accept invitation', async () => {
      vi.mocked(getServerSession).mockResolvedValue(mockAdminSession);
      vi.mocked(prisma.adminInvitation.findFirst).mockResolvedValue(mockInvitation as any);
      vi.mocked(prisma.siteAdmin.findFirst).mockResolvedValue(null);
      
      const mockTransaction = vi.fn().mockImplementation(async (callback) => {
        return callback({
          siteAdmin: {
            create: vi.fn().mockResolvedValue({
              id: 'new-admin-id',
              role: 'ADMIN',
              permissions: { canManageProducts: true },
              site: mockSite,
              user: { id: 'test-admin-id', email: 'admin@test.com' },
              createdAt: new Date(),
            }),
          },
          adminInvitation: {
            update: vi.fn().mockResolvedValue({}),
          },
        });
      });
      
      vi.mocked(prisma.$transaction).mockImplementation(mockTransaction);

      const request = new NextRequest('http://localhost:3000/api/admin-invitations/test-token-123/accept', {
        method: 'POST',
      });

      const response = await acceptInvitation(request, { params: { token: 'test-token-123' } });
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.message).toBe('관리자 권한이 성공적으로 부여되었습니다');
      expect(prisma.$transaction).toHaveBeenCalled();
    });

    it('should reject invalid token', async () => {
      vi.mocked(getServerSession).mockResolvedValue(mockAdminSession);
      vi.mocked(prisma.adminInvitation.findFirst).mockResolvedValue(null);

      const request = new NextRequest('http://localhost:3000/api/admin-invitations/invalid-token/accept', {
        method: 'POST',
      });

      const response = await acceptInvitation(request, { params: { token: 'invalid-token' } });
      const data = await response.json();

      expect(response.status).toBe(404);
      expect(data.error).toBe('유효하지 않거나 만료된 초대입니다');
    });

    it('should reject mismatched email', async () => {
      const wrongUserSession = {
        user: {
          id: 'wrong-user-id',
          email: 'wrong@test.com',
        },
      };
      vi.mocked(getServerSession).mockResolvedValue(wrongUserSession);
      vi.mocked(prisma.adminInvitation.findFirst).mockResolvedValue(mockInvitation as any);

      const request = new NextRequest('http://localhost:3000/api/admin-invitations/test-token-123/accept', {
        method: 'POST',
      });

      const response = await acceptInvitation(request, { params: { token: 'test-token-123' } });
      const data = await response.json();

      expect(response.status).toBe(403);
      expect(data.error).toBe('초대받은 이메일과 로그인한 계정이 일치하지 않습니다');
    });

    it('should reject if user is already admin', async () => {
      vi.mocked(getServerSession).mockResolvedValue(mockAdminSession);
      vi.mocked(prisma.adminInvitation.findFirst).mockResolvedValue(mockInvitation as any);
      vi.mocked(prisma.siteAdmin.findFirst).mockResolvedValue({
        id: 'existing-admin-id',
        userId: 'test-admin-id',
        siteId: 'test-site-id',
      } as any);

      const request = new NextRequest('http://localhost:3000/api/admin-invitations/test-token-123/accept', {
        method: 'POST',
      });

      const response = await acceptInvitation(request, { params: { token: 'test-token-123' } });
      const data = await response.json();

      expect(response.status).toBe(409);
      expect(data.error).toBe('이미 관리자로 등록되어 있습니다');
    });
  });
});