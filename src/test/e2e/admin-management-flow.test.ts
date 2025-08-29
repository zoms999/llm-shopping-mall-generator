import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { getServerSession } from 'next-auth';
import { prisma } from '@/lib/prisma';

// Import admin management API routes
import { POST as inviteAdmin } from '@/app/api/sites/[siteId]/admins/invite/route';
import { POST as acceptInvitation } from '@/app/api/admin-invitations/[token]/accept/route';
import { PATCH as updatePermissions } from '@/app/api/sites/[siteId]/admins/[adminId]/permissions/route';
import { DELETE as removeAdmin } from '@/app/api/sites/[siteId]/admins/[adminId]/route';
import { GET as getAdmins } from '@/app/api/sites/[siteId]/admins/route';

// Mock dependencies
vi.mock('next-auth', () => ({
  getServerSession: vi.fn(),
}));

vi.mock('@/lib/prisma', () => ({
  prisma: {
    $transaction: vi.fn(),
    user: {
      findUnique: vi.fn(),
      create: vi.fn(),
    },
    site: {
      findFirst: vi.fn(),
      findUnique: vi.fn(),
    },
    siteAdmin: {
      findFirst: vi.fn(),
      findMany: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
    adminInvitation: {
      create: vi.fn(),
      findFirst: vi.fn(),
      findUnique: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
  },
}));

vi.mock('@/lib/email', () => ({
  emailService: {
    sendAdminInvitation: vi.fn().mockResolvedValue(true),
  },
}));

vi.mock('node:crypto', () => ({
  randomBytes: vi.fn(() => ({
    toString: vi.fn(() => 'mock-token-123456')
  }))
}));

describe('Admin Management Flow E2E Tests', () => {
  let siteId: string;
  let ownerId: string;
  let adminId: string;
  let invitationToken: string;

  beforeEach(() => {
    vi.clearAllMocks();
    
    siteId = 'site-1';
    ownerId = 'owner-1';
    adminId = 'admin-1';
    invitationToken = 'invitation-token-123';

    // Default site setup
    (prisma.site.findUnique as any).mockResolvedValue({
      id: siteId,
      name: '테스트 쇼핑몰',
      ownerId,
      status: 'PUBLISHED'
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('Complete Admin Management Flow', () => {
    it('관리자 초대부터 권한 관리까지 전체 플로우가 정상 작동해야 함', async () => {
      // Step 1: Site owner invites a new admin
      console.log('Step 1: 사이트 소유자가 새 관리자 초대');
      
      (getServerSession as any).mockResolvedValue({
        user: { email: 'owner@example.com' }
      });

      (prisma.user.findUnique as any).mockResolvedValue({
        id: ownerId,
        email: 'owner@example.com'
      });

      // Site owner has full access
      (prisma.site.findFirst as any).mockResolvedValue({
        id: siteId,
        ownerId,
        name: '테스트 쇼핑몰'
      });

      // No existing invitation
      (prisma.adminInvitation.findFirst as any).mockResolvedValue(null);

      (prisma.adminInvitation.create as any).mockResolvedValue({
        id: 'invitation-1',
        siteId,
        email: 'newadmin@example.com',
        token: invitationToken,
        permissions: {
          canManageProducts: true,
          canManageOrders: false,
          canManageSettings: false,
          canManageAdmins: false,
          canViewAnalytics: true
        },
        invitedBy: ownerId,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        createdAt: new Date()
      });

      const inviteRequest = new NextRequest(`http://localhost/api/sites/${siteId}/admins/invite`, {
        method: 'POST',
        body: JSON.stringify({
          email: 'newadmin@example.com',
          permissions: {
            canManageProducts: true,
            canManageOrders: false,
            canManageSettings: false,
            canManageAdmins: false,
            canViewAnalytics: true
          }
        })
      });

      const inviteResponse = await inviteAdmin(inviteRequest, { params: { siteId } });
      const inviteData = await inviteResponse.json();

      expect(inviteResponse.status).toBe(200);
      expect(inviteData.success).toBe(true);
      expect(inviteData.message).toContain('초대가 성공적으로 발송');

      // Step 2: Invited user accepts the invitation
      console.log('Step 2: 초대받은 사용자가 초대 수락');

      (getServerSession as any).mockResolvedValue({
        user: { email: 'newadmin@example.com' }
      });

      (prisma.user.findUnique as any).mockResolvedValue({
        id: adminId,
        email: 'newadmin@example.com'
      });

      (prisma.adminInvitation.findUnique as any).mockResolvedValue({
        id: 'invitation-1',
        siteId,
        email: 'newadmin@example.com',
        token: invitationToken,
        permissions: {
          canManageProducts: true,
          canManageOrders: false,
          canManageSettings: false,
          canManageAdmins: false,
          canViewAnalytics: true
        },
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        acceptedAt: null,
        site: {
          id: siteId,
          name: '테스트 쇼핑몰'
        }
      });

      (prisma.$transaction as any).mockImplementation(async (callback) => {
        return await callback({
          siteAdmin: {
            create: vi.fn().mockResolvedValue({
              id: 'site-admin-1',
              siteId,
              userId: adminId,
              role: 'ADMIN',
              permissions: {
                canManageProducts: true,
                canManageOrders: false,
                canManageSettings: false,
                canManageAdmins: false,
                canViewAnalytics: true
              },
              invitedBy: ownerId,
              createdAt: new Date()
            })
          },
          adminInvitation: {
            update: vi.fn().mockResolvedValue({
              id: 'invitation-1',
              acceptedAt: new Date()
            })
          }
        });
      });

      const acceptRequest = new NextRequest(`http://localhost/api/admin-invitations/${invitationToken}/accept`, {
        method: 'POST'
      });

      const acceptResponse = await acceptInvitation(acceptRequest, { params: { token: invitationToken } });
      const acceptData = await acceptResponse.json();

      expect(acceptResponse.status).toBe(200);
      expect(acceptData.success).toBe(true);
      expect(acceptData.message).toContain('관리자로 등록되었습니다');

      // Step 3: Site owner views admin list
      console.log('Step 3: 사이트 소유자가 관리자 목록 조회');

      (getServerSession as any).mockResolvedValue({
        user: { email: 'owner@example.com' }
      });

      (prisma.user.findUnique as any).mockResolvedValue({
        id: ownerId,
        email: 'owner@example.com'
      });

      (prisma.site.findFirst as any).mockResolvedValue({
        id: siteId,
        ownerId,
        name: '테스트 쇼핑몰'
      });

      (prisma.siteAdmin.findMany as any).mockResolvedValue([
        {
          id: 'owner-admin',
          role: 'OWNER',
          permissions: null, // Owner has all permissions
          createdAt: new Date(),
          user: {
            id: ownerId,
            email: 'owner@example.com'
          }
        },
        {
          id: 'site-admin-1',
          role: 'ADMIN',
          permissions: {
            canManageProducts: true,
            canManageOrders: false,
            canManageSettings: false,
            canManageAdmins: false,
            canViewAnalytics: true
          },
          createdAt: new Date(),
          user: {
            id: adminId,
            email: 'newadmin@example.com'
          }
        }
      ]);

      const getAdminsRequest = new NextRequest(`http://localhost/api/sites/${siteId}/admins`);
      const getAdminsResponse = await getAdmins(getAdminsRequest, { params: { siteId } });
      const getAdminsData = await getAdminsResponse.json();

      expect(getAdminsResponse.status).toBe(200);
      expect(getAdminsData.success).toBe(true);
      expect(getAdminsData.admins).toHaveLength(2);
      expect(getAdminsData.admins[1].user.email).toBe('newadmin@example.com');

      // Step 4: Site owner updates admin permissions
      console.log('Step 4: 사이트 소유자가 관리자 권한 업데이트');

      (prisma.siteAdmin.findFirst as any).mockResolvedValue({
        id: 'site-admin-1',
        role: 'ADMIN',
        permissions: {
          canManageProducts: true,
          canManageOrders: false,
          canManageSettings: false,
          canManageAdmins: false,
          canViewAnalytics: true
        },
        user: {
          id: adminId,
          email: 'newadmin@example.com'
        }
      });

      (prisma.siteAdmin.update as any).mockResolvedValue({
        id: 'site-admin-1',
        permissions: {
          canManageProducts: true,
          canManageOrders: true, // 새로 추가된 권한
          canManageSettings: true, // 새로 추가된 권한
          canManageAdmins: false,
          canViewAnalytics: true
        },
        updatedAt: new Date()
      });

      const updatePermissionsRequest = new NextRequest(`http://localhost/api/sites/${siteId}/admins/site-admin-1/permissions`, {
        method: 'PATCH',
        body: JSON.stringify({
          permissions: {
            canManageProducts: true,
            canManageOrders: true,
            canManageSettings: true,
            canManageAdmins: false,
            canViewAnalytics: true
          }
        })
      });

      const updatePermissionsResponse = await updatePermissions(updatePermissionsRequest, { 
        params: { siteId, adminId: 'site-admin-1' } 
      });
      const updatePermissionsData = await updatePermissionsResponse.json();

      expect(updatePermissionsResponse.status).toBe(200);
      expect(updatePermissionsData.success).toBe(true);
      expect(updatePermissionsData.message).toContain('권한이 성공적으로 업데이트');

      // Step 5: Admin tests their new permissions (can now manage orders)
      console.log('Step 5: 관리자가 새로운 권한으로 주문 관리 테스트');

      (getServerSession as any).mockResolvedValue({
        user: { email: 'newadmin@example.com' }
      });

      (prisma.user.findUnique as any).mockResolvedValue({
        id: adminId,
        email: 'newadmin@example.com'
      });

      // Not site owner
      (prisma.site.findFirst as any).mockResolvedValue(null);

      // But has admin permissions
      (prisma.siteAdmin.findFirst as any).mockResolvedValue({
        id: 'site-admin-1',
        role: 'ADMIN',
        permissions: {
          canManageProducts: true,
          canManageOrders: true, // 업데이트된 권한
          canManageSettings: true, // 업데이트된 권한
          canManageAdmins: false,
          canViewAnalytics: true
        },
        user: {
          id: adminId,
          email: 'newadmin@example.com'
        }
      });

      // This would be tested by trying to access order management API
      // (Implementation would be in the actual order management tests)

      // Step 6: Site owner removes admin
      console.log('Step 6: 사이트 소유자가 관리자 제거');

      (getServerSession as any).mockResolvedValue({
        user: { email: 'owner@example.com' }
      });

      (prisma.user.findUnique as any).mockResolvedValue({
        id: ownerId,
        email: 'owner@example.com'
      });

      (prisma.site.findFirst as any).mockResolvedValue({
        id: siteId,
        ownerId,
        name: '테스트 쇼핑몰'
      });

      (prisma.siteAdmin.findFirst as any).mockResolvedValue({
        id: 'site-admin-1',
        role: 'ADMIN', // Not owner, can be removed
        user: {
          id: adminId,
          email: 'newadmin@example.com'
        }
      });

      (prisma.siteAdmin.delete as any).mockResolvedValue({
        id: 'site-admin-1'
      });

      const removeAdminRequest = new NextRequest(`http://localhost/api/sites/${siteId}/admins/site-admin-1`, {
        method: 'DELETE'
      });

      const removeAdminResponse = await removeAdmin(removeAdminRequest, { 
        params: { siteId, adminId: 'site-admin-1' } 
      });
      const removeAdminData = await removeAdminResponse.json();

      expect(removeAdminResponse.status).toBe(200);
      expect(removeAdminData.success).toBe(true);
      expect(removeAdminData.message).toContain('관리자가 제거되었습니다');

      console.log('✅ 전체 관리자 관리 플로우 완료');
    });
  });

  describe('Admin Permission Validation Flow', () => {
    it('권한별 접근 제어가 올바르게 작동해야 함', async () => {
      // Setup admin with limited permissions
      (getServerSession as any).mockResolvedValue({
        user: { email: 'limitedadmin@example.com' }
      });

      (prisma.user.findUnique as any).mockResolvedValue({
        id: 'limited-admin-1',
        email: 'limitedadmin@example.com'
      });

      (prisma.site.findFirst as any).mockResolvedValue(null); // Not owner

      (prisma.siteAdmin.findFirst as any).mockResolvedValue({
        id: 'limited-admin-1',
        role: 'ADMIN',
        permissions: {
          canManageProducts: true,
          canManageOrders: false, // No order management permission
          canManageSettings: false, // No settings permission
          canManageAdmins: false, // No admin management permission
          canViewAnalytics: true
        },
        user: {
          id: 'limited-admin-1',
          email: 'limitedadmin@example.com'
        }
      });

      // Test: Admin cannot invite other admins (no canManageAdmins permission)
      const unauthorizedInviteRequest = new NextRequest(`http://localhost/api/sites/${siteId}/admins/invite`, {
        method: 'POST',
        body: JSON.stringify({
          email: 'another@example.com',
          permissions: {
            canManageProducts: true,
            canManageOrders: false,
            canManageSettings: false,
            canManageAdmins: false
          }
        })
      });

      const unauthorizedInviteResponse = await inviteAdmin(unauthorizedInviteRequest, { params: { siteId } });
      expect(unauthorizedInviteResponse.status).toBe(403);

      // Test: Admin cannot update other admin permissions
      const unauthorizedUpdateRequest = new NextRequest(`http://localhost/api/sites/${siteId}/admins/other-admin/permissions`, {
        method: 'PATCH',
        body: JSON.stringify({
          permissions: {
            canManageProducts: false
          }
        })
      });

      const unauthorizedUpdateResponse = await updatePermissions(unauthorizedUpdateRequest, { 
        params: { siteId, adminId: 'other-admin' } 
      });
      expect(unauthorizedUpdateResponse.status).toBe(403);

      // Test: Admin cannot remove other admins
      const unauthorizedRemoveRequest = new NextRequest(`http://localhost/api/sites/${siteId}/admins/other-admin`, {
        method: 'DELETE'
      });

      const unauthorizedRemoveResponse = await removeAdmin(unauthorizedRemoveRequest, { 
        params: { siteId, adminId: 'other-admin' } 
      });
      expect(unauthorizedRemoveResponse.status).toBe(403);
    });
  });

  describe('Invitation Expiration and Security', () => {
    it('만료된 초대는 수락할 수 없어야 함', async () => {
      (getServerSession as any).mockResolvedValue({
        user: { email: 'newadmin@example.com' }
      });

      (prisma.user.findUnique as any).mockResolvedValue({
        id: adminId,
        email: 'newadmin@example.com'
      });

      // Expired invitation
      (prisma.adminInvitation.findUnique as any).mockResolvedValue({
        id: 'invitation-1',
        siteId,
        email: 'newadmin@example.com',
        token: invitationToken,
        expiresAt: new Date(Date.now() - 24 * 60 * 60 * 1000), // Expired yesterday
        acceptedAt: null,
        site: {
          id: siteId,
          name: '테스트 쇼핑몰'
        }
      });

      const expiredAcceptRequest = new NextRequest(`http://localhost/api/admin-invitations/${invitationToken}/accept`, {
        method: 'POST'
      });

      const expiredAcceptResponse = await acceptInvitation(expiredAcceptRequest, { params: { token: invitationToken } });
      const expiredAcceptData = await expiredAcceptResponse.json();

      expect(expiredAcceptResponse.status).toBe(400);
      expect(expiredAcceptData.error).toContain('만료되었습니다');
    });

    it('이미 수락된 초대는 다시 수락할 수 없어야 함', async () => {
      (getServerSession as any).mockResolvedValue({
        user: { email: 'newadmin@example.com' }
      });

      (prisma.user.findUnique as any).mockResolvedValue({
        id: adminId,
        email: 'newadmin@example.com'
      });

      // Already accepted invitation
      (prisma.adminInvitation.findUnique as any).mockResolvedValue({
        id: 'invitation-1',
        siteId,
        email: 'newadmin@example.com',
        token: invitationToken,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        acceptedAt: new Date(), // Already accepted
        site: {
          id: siteId,
          name: '테스트 쇼핑몰'
        }
      });

      const alreadyAcceptedRequest = new NextRequest(`http://localhost/api/admin-invitations/${invitationToken}/accept`, {
        method: 'POST'
      });

      const alreadyAcceptedResponse = await acceptInvitation(alreadyAcceptedRequest, { params: { token: invitationToken } });
      const alreadyAcceptedData = await alreadyAcceptedResponse.json();

      expect(alreadyAcceptedResponse.status).toBe(400);
      expect(alreadyAcceptedData.error).toContain('이미 수락된 초대입니다');
    });

    it('잘못된 이메일로는 초대를 수락할 수 없어야 함', async () => {
      (getServerSession as any).mockResolvedValue({
        user: { email: 'wrongemail@example.com' } // Different email
      });

      (prisma.user.findUnique as any).mockResolvedValue({
        id: 'wrong-user-1',
        email: 'wrongemail@example.com'
      });

      (prisma.adminInvitation.findUnique as any).mockResolvedValue({
        id: 'invitation-1',
        siteId,
        email: 'newadmin@example.com', // Invitation for different email
        token: invitationToken,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        acceptedAt: null,
        site: {
          id: siteId,
          name: '테스트 쇼핑몰'
        }
      });

      const wrongEmailRequest = new NextRequest(`http://localhost/api/admin-invitations/${invitationToken}/accept`, {
        method: 'POST'
      });

      const wrongEmailResponse = await acceptInvitation(wrongEmailRequest, { params: { token: invitationToken } });
      const wrongEmailData = await wrongEmailResponse.json();

      expect(wrongEmailResponse.status).toBe(403);
      expect(wrongEmailData.error).toContain('이메일이 일치하지 않습니다');
    });
  });

  describe('Cross-Site Admin Isolation', () => {
    it('다른 사이트의 관리자는 접근할 수 없어야 함', async () => {
      (getServerSession as any).mockResolvedValue({
        user: { email: 'otheradmin@example.com' }
      });

      (prisma.user.findUnique as any).mockResolvedValue({
        id: 'other-admin-1',
        email: 'otheradmin@example.com'
      });

      // Not owner of this site
      (prisma.site.findFirst as any).mockResolvedValue(null);

      // Admin of different site
      (prisma.siteAdmin.findFirst as any).mockResolvedValue(null);

      const crossSiteRequest = new NextRequest(`http://localhost/api/sites/${siteId}/admins/invite`, {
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

      const crossSiteResponse = await inviteAdmin(crossSiteRequest, { params: { siteId } });
      expect(crossSiteResponse.status).toBe(403);
    });
  });

  describe('Owner Protection', () => {
    it('사이트 소유자는 자신의 권한을 변경할 수 없어야 함', async () => {
      (getServerSession as any).mockResolvedValue({
        user: { email: 'owner@example.com' }
      });

      (prisma.user.findUnique as any).mockResolvedValue({
        id: ownerId,
        email: 'owner@example.com'
      });

      (prisma.site.findFirst as any).mockResolvedValue({
        id: siteId,
        ownerId,
        name: '테스트 쇼핑몰'
      });

      (prisma.siteAdmin.findFirst as any).mockResolvedValue({
        id: 'owner-admin',
        role: 'OWNER', // Owner role
        user: {
          id: ownerId,
          email: 'owner@example.com'
        }
      });

      const ownerPermissionRequest = new NextRequest(`http://localhost/api/sites/${siteId}/admins/owner-admin/permissions`, {
        method: 'PATCH',
        body: JSON.stringify({
          permissions: {
            canManageProducts: false // Try to limit owner permissions
          }
        })
      });

      const ownerPermissionResponse = await updatePermissions(ownerPermissionRequest, { 
        params: { siteId, adminId: 'owner-admin' } 
      });

      expect(ownerPermissionResponse.status).toBe(403);
    });

    it('사이트 소유자는 제거될 수 없어야 함', async () => {
      (getServerSession as any).mockResolvedValue({
        user: { email: 'owner@example.com' }
      });

      (prisma.user.findUnique as any).mockResolvedValue({
        id: ownerId,
        email: 'owner@example.com'
      });

      (prisma.site.findFirst as any).mockResolvedValue({
        id: siteId,
        ownerId,
        name: '테스트 쇼핑몰'
      });

      (prisma.siteAdmin.findFirst as any).mockResolvedValue({
        id: 'owner-admin',
        role: 'OWNER', // Owner role
        user: {
          id: ownerId,
          email: 'owner@example.com'
        }
      });

      const removeOwnerRequest = new NextRequest(`http://localhost/api/sites/${siteId}/admins/owner-admin`, {
        method: 'DELETE'
      });

      const removeOwnerResponse = await removeAdmin(removeOwnerRequest, { 
        params: { siteId, adminId: 'owner-admin' } 
      });

      expect(removeOwnerResponse.status).toBe(403);
    });
  });
});