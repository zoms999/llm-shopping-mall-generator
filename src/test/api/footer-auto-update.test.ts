import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';
import { POST, GET } from '@/app/api/sites/[siteId]/footer/auto-update/route';

// Mock dependencies
vi.mock('next-auth', () => ({
  getServerSession: vi.fn(),
}));

vi.mock('@/lib/prisma', () => ({
  prisma: {
    site: {
      findFirst: vi.fn(),
    },
    section: {
      update: vi.fn(),
      create: vi.fn(),
      findFirst: vi.fn(),
    },
  },
}));

vi.mock('@/lib/footer-generator', () => ({
  generateFooterTemplate: vi.fn(),
  updateFooterSectionData: vi.fn(),
  generateLegalNotice: vi.fn(),
}));

vi.mock('@/lib/footer-auto-updater', () => ({
  forceUpdateAllFooters: vi.fn(),
}));

describe('/api/sites/[siteId]/footer/auto-update', () => {
  const mockSiteId = 'site-123';
  const mockBusinessInfo = {
    companyName: '테스트 회사',
    businessNumber: '123-45-67890',
    ceoName: '홍길동',
  };

  const mockSite = {
    id: mockSiteId,
    name: '테스트 사이트',
    brief: '테스트 설명',
    ownerId: 'user-123',
    settings: {
      businessInfo: mockBusinessInfo,
    },
    pages: [
      {
        id: 'page-1',
        path: '/',
        sections: [
          {
            id: 'section-1',
            type: 'FOOTER',
            data: {
              companyName: '기존 회사',
            },
          },
        ],
      },
    ],
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('POST /api/sites/[siteId]/footer/auto-update', () => {
    it('should update existing footer section', async () => {
      const { getServerSession } = await import('next-auth');
      const { prisma } = await import('@/lib/prisma');
      const { updateFooterSectionData } = await import('@/lib/footer-generator');

      // Mock session
      (getServerSession as any).mockResolvedValue({
        user: { id: 'user-123' },
      });

      // Mock site query
      (prisma.site.findFirst as any).mockResolvedValue(mockSite);

      // Mock footer data update
      (updateFooterSectionData as any).mockReturnValue({
        companyName: mockBusinessInfo.companyName,
        businessInfo: mockBusinessInfo,
      });

      // Mock section update
      (prisma.section.update as any).mockResolvedValue({
        id: 'section-1',
        type: 'FOOTER',
        data: {
          companyName: mockBusinessInfo.companyName,
          businessInfo: mockBusinessInfo,
        },
        updatedAt: new Date(),
      });

      const request = new NextRequest('http://localhost/api/sites/site-123/footer/auto-update', {
        method: 'POST',
        body: JSON.stringify({
          businessInfo: mockBusinessInfo,
          preserveCustomLinks: true,
          updateLegalNotice: true,
        }),
      });

      const response = await POST(request, { params: { siteId: mockSiteId } });
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.success).toBe(true);
      expect(data.message).toContain('성공적으로 업데이트');
      expect(prisma.section.update).toHaveBeenCalledWith({
        where: { id: 'section-1' },
        data: {
          data: {
            companyName: mockBusinessInfo.companyName,
            businessInfo: mockBusinessInfo,
          },
          updatedAt: expect.any(Date),
        },
      });
    });

    it('should create new footer section if none exists', async () => {
      const { getServerSession } = await import('next-auth');
      const { prisma } = await import('@/lib/prisma');
      const { generateFooterTemplate } = await import('@/lib/footer-generator');

      // Mock session
      (getServerSession as any).mockResolvedValue({
        user: { id: 'user-123' },
      });

      // Mock site without footer section
      const siteWithoutFooter = {
        ...mockSite,
        pages: [
          {
            id: 'page-1',
            path: '/',
            sections: [], // 푸터 섹션 없음
          },
        ],
      };

      (prisma.site.findFirst as any).mockResolvedValue(siteWithoutFooter);

      // Mock footer template generation
      (generateFooterTemplate as any).mockReturnValue({
        companyName: mockBusinessInfo.companyName,
        businessInfo: mockBusinessInfo,
      });

      // Mock last section query
      (prisma.section.findFirst as any).mockResolvedValue({
        order: 5,
      });

      // Mock section creation
      (prisma.section.create as any).mockResolvedValue({
        id: 'new-section',
        type: 'FOOTER',
        order: 6,
        data: {
          companyName: mockBusinessInfo.companyName,
          businessInfo: mockBusinessInfo,
        },
      });

      const request = new NextRequest('http://localhost/api/sites/site-123/footer/auto-update', {
        method: 'POST',
        body: JSON.stringify({
          businessInfo: mockBusinessInfo,
        }),
      });

      const response = await POST(request, { params: { siteId: mockSiteId } });
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.success).toBe(true);
      expect(prisma.section.create).toHaveBeenCalledWith({
        data: {
          pageId: 'page-1',
          type: 'FOOTER',
          order: 6,
          data: {
            companyName: mockBusinessInfo.companyName,
            businessInfo: mockBusinessInfo,
          },
        },
      });
    });

    it('should use force update when requested', async () => {
      const { getServerSession } = await import('next-auth');
      const { forceUpdateAllFooters } = await import('@/lib/footer-auto-updater');

      // Mock session
      (getServerSession as any).mockResolvedValue({
        user: { id: 'user-123' },
      });

      // Mock force update
      (forceUpdateAllFooters as any).mockResolvedValue({
        success: true,
        message: '강제 업데이트 완료',
        updatedSections: 2,
      });

      const request = new NextRequest('http://localhost/api/sites/site-123/footer/auto-update', {
        method: 'POST',
        body: JSON.stringify({
          businessInfo: mockBusinessInfo,
          forceUpdate: true,
        }),
      });

      const response = await POST(request, { params: { siteId: mockSiteId } });
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.success).toBe(true);
      expect(data.message).toBe('강제 업데이트 완료');
      expect(data.updatedSections).toBe(2);
      expect(forceUpdateAllFooters).toHaveBeenCalledWith(mockSiteId, {
        preserveCustomLinks: true,
        preserveCustomStyling: true,
        updateLegalNotice: true,
        notifyUsers: true,
      });
    });

    it('should return 401 for unauthenticated requests', async () => {
      const { getServerSession } = await import('next-auth');

      (getServerSession as any).mockResolvedValue(null);

      const request = new NextRequest('http://localhost/api/sites/site-123/footer/auto-update', {
        method: 'POST',
        body: JSON.stringify({}),
      });

      const response = await POST(request, { params: { siteId: mockSiteId } });
      const data = await response.json();

      expect(response.status).toBe(401);
      expect(data.error).toBe('인증이 필요합니다');
    });

    it('should return 404 for non-existent site', async () => {
      const { getServerSession } = await import('next-auth');
      const { prisma } = await import('@/lib/prisma');

      (getServerSession as any).mockResolvedValue({
        user: { id: 'user-123' },
      });

      (prisma.site.findFirst as any).mockResolvedValue(null);

      const request = new NextRequest('http://localhost/api/sites/site-123/footer/auto-update', {
        method: 'POST',
        body: JSON.stringify({
          businessInfo: mockBusinessInfo,
        }),
      });

      const response = await POST(request, { params: { siteId: mockSiteId } });
      const data = await response.json();

      expect(response.status).toBe(404);
      expect(data.error).toContain('사이트를 찾을 수 없거나');
    });

    it('should return 404 when home page is missing', async () => {
      const { getServerSession } = await import('next-auth');
      const { prisma } = await import('@/lib/prisma');

      (getServerSession as any).mockResolvedValue({
        user: { id: 'user-123' },
      });

      // Mock site without home page
      const siteWithoutHomePage = {
        ...mockSite,
        pages: [
          {
            id: 'page-1',
            path: '/about', // 홈페이지가 아님
            sections: [],
          },
        ],
      };

      (prisma.site.findFirst as any).mockResolvedValue(siteWithoutHomePage);

      const request = new NextRequest('http://localhost/api/sites/site-123/footer/auto-update', {
        method: 'POST',
        body: JSON.stringify({
          businessInfo: mockBusinessInfo,
        }),
      });

      const response = await POST(request, { params: { siteId: mockSiteId } });
      const data = await response.json();

      expect(response.status).toBe(404);
      expect(data.error).toBe('홈페이지를 찾을 수 없습니다');
    });
  });

  describe('GET /api/sites/[siteId]/footer/auto-update', () => {
    it('should return footer template preview', async () => {
      const { getServerSession } = await import('next-auth');
      const { prisma } = await import('@/lib/prisma');
      const { generateFooterTemplate, generateLegalNotice } = await import('@/lib/footer-generator');

      // Mock session
      (getServerSession as any).mockResolvedValue({
        user: { id: 'user-123' },
      });

      // Mock site query
      (prisma.site.findFirst as any).mockResolvedValue(mockSite);

      // Mock template generation
      const mockTemplate = {
        companyName: mockBusinessInfo.companyName,
        businessInfo: mockBusinessInfo,
        links: [
          { title: '이용약관', url: '/terms' },
        ],
      };

      (generateFooterTemplate as any).mockReturnValue(mockTemplate);
      (generateLegalNotice as any).mockReturnValue('법적 고지사항 텍스트');

      const request = new NextRequest('http://localhost/api/sites/site-123/footer/auto-update?style=standard');

      const response = await GET(request, { params: { siteId: mockSiteId } });
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.success).toBe(true);
      expect(data.template).toEqual(mockTemplate);
      expect(data.legalNotice).toBe('법적 고지사항 텍스트');
      expect(generateFooterTemplate).toHaveBeenCalledWith(
        {
          name: mockSite.name,
          brief: mockSite.brief,
          businessInfo: mockSite.settings.businessInfo,
        },
        {
          includeBusinessInfo: true,
          includeLegalNotices: true,
          footerStyle: 'standard',
        }
      );
    });

    it('should handle different footer styles', async () => {
      const { getServerSession } = await import('next-auth');
      const { prisma } = await import('@/lib/prisma');
      const { generateFooterTemplate } = await import('@/lib/footer-generator');

      (getServerSession as any).mockResolvedValue({
        user: { id: 'user-123' },
      });
      (prisma.site.findFirst as any).mockResolvedValue(mockSite);
      (generateFooterTemplate as any).mockReturnValue({});

      const request = new NextRequest('http://localhost/api/sites/site-123/footer/auto-update?style=minimal');

      await GET(request, { params: { siteId: mockSiteId } });

      expect(generateFooterTemplate).toHaveBeenCalledWith(
        expect.any(Object),
        expect.objectContaining({
          footerStyle: 'minimal',
        })
      );
    });

    it('should default to standard style when no style specified', async () => {
      const { getServerSession } = await import('next-auth');
      const { prisma } = await import('@/lib/prisma');
      const { generateFooterTemplate } = await import('@/lib/footer-generator');

      (getServerSession as any).mockResolvedValue({
        user: { id: 'user-123' },
      });
      (prisma.site.findFirst as any).mockResolvedValue(mockSite);
      (generateFooterTemplate as any).mockReturnValue({});

      const request = new NextRequest('http://localhost/api/sites/site-123/footer/auto-update');

      await GET(request, { params: { siteId: mockSiteId } });

      expect(generateFooterTemplate).toHaveBeenCalledWith(
        expect.any(Object),
        expect.objectContaining({
          footerStyle: 'standard',
        })
      );
    });
  });

  describe('Error Handling', () => {
    it('should handle database errors gracefully', async () => {
      const { getServerSession } = await import('next-auth');
      const { prisma } = await import('@/lib/prisma');

      (getServerSession as any).mockResolvedValue({
        user: { id: 'user-123' },
      });

      (prisma.site.findFirst as any).mockRejectedValue(new Error('Database error'));

      const request = new NextRequest('http://localhost/api/sites/site-123/footer/auto-update', {
        method: 'POST',
        body: JSON.stringify({
          businessInfo: mockBusinessInfo,
        }),
      });

      const response = await POST(request, { params: { siteId: mockSiteId } });
      const data = await response.json();

      expect(response.status).toBe(500);
      expect(data.error).toBe('푸터 업데이트에 실패했습니다');
    });

    it('should handle invalid JSON in request body', async () => {
      const { getServerSession } = await import('next-auth');

      (getServerSession as any).mockResolvedValue({
        user: { id: 'user-123' },
      });

      const request = new NextRequest('http://localhost/api/sites/site-123/footer/auto-update', {
        method: 'POST',
        body: 'invalid json',
      });

      const response = await POST(request, { params: { siteId: mockSiteId } });
      const data = await response.json();

      expect(response.status).toBe(500);
      expect(data.error).toBe('푸터 업데이트에 실패했습니다');
    });
  });
});