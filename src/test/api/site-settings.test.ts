import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { NextRequest } from 'next/server';
import { PATCH as settingsPatch } from '@/app/api/sites/[siteId]/settings/route';
import { PATCH as businessInfoPatch } from '@/app/api/sites/[siteId]/business-info/route';
import { POST as faviconPost } from '@/app/api/sites/[siteId]/upload/favicon/route';
import { POST as ogImagePost } from '@/app/api/sites/[siteId]/upload/og-image/route';
import { prisma } from '@/lib/prisma';
import { getServerSession } from 'next-auth';

// Mock next-auth
vi.mock('next-auth', () => ({
  getServerSession: vi.fn(),
}));

// Mock prisma
vi.mock('@/lib/prisma', () => ({
  prisma: {
    site: {
      findFirst: vi.fn(),
      update: vi.fn(),
    },
    siteSettings: {
      upsert: vi.fn(),
    },
    section: {
      findFirst: vi.fn(),
      update: vi.fn(),
    },
  },
}));

describe('Site Settings API', () => {
  const mockSession = {
    user: { email: 'test@example.com' }
  };

  const mockSite = {
    id: 'site-123',
    name: 'Test Site',
    brief: 'Test Description',
    ownerId: 'user-123'
  };

  beforeEach(() => {
    vi.mocked(getServerSession).mockResolvedValue(mockSession);
    vi.mocked(prisma.site.findFirst).mockResolvedValue(mockSite);
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('PATCH /api/sites/[siteId]/settings', () => {
    it('should update site basic information successfully', async () => {
      const updatedSite = {
        id: 'site-123',
        name: 'Updated Site Name',
        brief: 'Updated Description',
        updatedAt: new Date()
      };

      vi.mocked(prisma.site.update).mockResolvedValue(updatedSite);

      const request = new NextRequest('http://localhost:3000/api/sites/site-123/settings', {
        method: 'PATCH',
        body: JSON.stringify({
          name: 'Updated Site Name',
          brief: 'Updated Description'
        }),
        headers: {
          'Content-Type': 'application/json'
        }
      });

      const response = await settingsPatch(request, { params: { siteId: 'site-123' } });
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.success).toBe(true);
      expect(data.message).toBe('사이트 정보가 성공적으로 업데이트되었습니다');
      expect(prisma.site.update).toHaveBeenCalledWith({
        where: { id: 'site-123' },
        data: {
          name: 'Updated Site Name',
          brief: 'Updated Description'
        },
        select: {
          id: true,
          name: true,
          brief: true
        }
      });
    });

    it('should return 401 when user is not authenticated', async () => {
      vi.mocked(getServerSession).mockResolvedValue(null);

      const request = new NextRequest('http://localhost:3000/api/sites/site-123/settings', {
        method: 'PATCH',
        body: JSON.stringify({
          name: 'Updated Site Name',
          brief: 'Updated Description'
        })
      });

      const response = await settingsPatch(request, { params: { siteId: 'site-123' } });
      const data = await response.json();

      expect(response.status).toBe(401);
      expect(data.error).toBe('인증이 필요합니다');
    });

    it('should return 403 when user does not own the site', async () => {
      vi.mocked(prisma.site.findFirst).mockResolvedValue(null);

      const request = new NextRequest('http://localhost:3000/api/sites/site-123/settings', {
        method: 'PATCH',
        body: JSON.stringify({
          name: 'Updated Site Name',
          brief: 'Updated Description'
        })
      });

      const response = await settingsPatch(request, { params: { siteId: 'site-123' } });
      const data = await response.json();

      expect(response.status).toBe(403);
      expect(data.error).toBe('사이트를 찾을 수 없거나 권한이 없습니다');
    });

    it('should return 400 for invalid input data', async () => {
      const request = new NextRequest('http://localhost:3000/api/sites/site-123/settings', {
        method: 'PATCH',
        body: JSON.stringify({
          name: '', // Invalid: empty name
          brief: 'Updated Description'
        }),
        headers: {
          'Content-Type': 'application/json'
        }
      });

      const response = await settingsPatch(request, { params: { siteId: 'site-123' } });
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toBe('입력 데이터가 유효하지 않습니다');
      expect(data.details).toBeDefined();
    });
  });

  describe('PATCH /api/sites/[siteId]/business-info', () => {
    it('should update business information successfully', async () => {
      const mockSettings = {
        id: 'settings-123',
        businessInfo: {
          businessNumber: '220-81-62517',
          companyName: 'Test Company',
          address: 'Test Address',
          phone: '02-1234-5678'
        },
        updatedAt: new Date()
      };

      vi.mocked(prisma.siteSettings.upsert).mockResolvedValue(mockSettings);
      vi.mocked(prisma.section.findFirst).mockResolvedValue(null); // No footer section

      const request = new NextRequest('http://localhost:3000/api/sites/site-123/business-info', {
        method: 'PATCH',
        body: JSON.stringify({
          businessNumber: '220-81-62517', // Valid business registration number
          companyName: 'Test Company',
          address: 'Test Address',
          postalCode: '12345',
          phone: '02-1234-5678',
          ecommerceNumber: 'TEST-2023-001',
          ceoName: 'Test CEO'
        }),
        headers: {
          'Content-Type': 'application/json'
        }
      });

      const response = await businessInfoPatch(request, { params: { siteId: 'site-123' } });
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.success).toBe(true);
      expect(data.message).toBe('사업자 정보가 성공적으로 업데이트되었습니다');
      expect(prisma.siteSettings.upsert).toHaveBeenCalled();
    });

    it('should return 400 for invalid business registration number', async () => {
      const request = new NextRequest('http://localhost:3000/api/sites/site-123/business-info', {
        method: 'PATCH',
        body: JSON.stringify({
          businessNumber: '000-00-00000', // Invalid business number
          companyName: 'Test Company',
          address: 'Test Address',
          postalCode: '12345',
          phone: '02-1234-5678'
        }),
        headers: {
          'Content-Type': 'application/json'
        }
      });

      const response = await businessInfoPatch(request, { params: { siteId: 'site-123' } });
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toBe('유효하지 않은 사업자등록번호입니다');
    });
  });
});