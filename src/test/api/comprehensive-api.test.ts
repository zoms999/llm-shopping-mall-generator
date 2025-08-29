import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { getServerSession } from 'next-auth';
import { prisma } from '@/lib/prisma';

// Import API routes
import { GET as getSEO, PATCH as updateSEO } from '@/app/api/sites/[siteId]/seo/route';
import { GET as getRobots } from '@/app/api/sites/[siteId]/robots/route';
import { GET as getSitemap } from '@/app/api/sites/[siteId]/sitemap/route';
import { POST as uploadOGImage } from '@/app/api/sites/[siteId]/upload/og-image/route';
import { GET as getFooterSettings, PATCH as updateFooterSettings } from '@/app/api/sites/[siteId]/footer/settings/route';
import { POST as triggerFooterUpdate } from '@/app/api/sites/[siteId]/footer/auto-update/route';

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
    },
    siteSettings: {
      findUnique: vi.fn(),
      upsert: vi.fn(),
      update: vi.fn(),
    },
    page: {
      findMany: vi.fn(),
    },
    section: {
      findMany: vi.fn(),
      updateMany: vi.fn(),
    },
    product: {
      findMany: vi.fn(),
    },
  },
}));

vi.mock('sharp', () => ({
  default: vi.fn(() => ({
    metadata: vi.fn().mockResolvedValue({
      width: 1200,
      height: 630,
      format: 'jpeg'
    }),
    rotate: vi.fn().mockReturnThis(),
    withMetadata: vi.fn().mockReturnThis(),
    resize: vi.fn().mockReturnThis(),
    jpeg: vi.fn().mockReturnThis(),
    toBuffer: vi.fn().mockResolvedValue(Buffer.from('processed-og-image'))
  }))
}));

vi.mock('fs/promises', () => ({
  writeFile: vi.fn().mockResolvedValue(undefined),
  mkdir: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('fs', () => ({
  existsSync: vi.fn().mockReturnValue(true),
}));

describe('Comprehensive API Tests', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    
    // Default successful session
    (getServerSession as any).mockResolvedValue({
      user: { email: 'user@example.com' }
    });

    // Default user lookup
    (prisma.user.findUnique as any).mockResolvedValue({
      id: 'user-1',
      email: 'user@example.com'
    });

    // Default site ownership
    (prisma.site.findFirst as any).mockResolvedValue({
      id: 'site-1',
      ownerId: 'user-1',
      name: '테스트 쇼핑몰',
      slug: 'test-shop'
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('SEO API Tests', () => {
    describe('GET /api/sites/[siteId]/seo', () => {
      it('사이트 SEO 설정을 성공적으로 조회해야 함', async () => {
        (prisma.siteSettings.findUnique as any).mockResolvedValue({
          id: 'settings-1',
          siteId: 'site-1',
          seoSettings: {
            title: '테스트 쇼핑몰',
            description: '테스트 설명',
            keywords: ['테스트', '쇼핑몰'],
            ogImage: '/og-image.jpg'
          }
        });

        const request = new NextRequest('http://localhost/api/sites/site-1/seo');
        const response = await getSEO(request, { params: { siteId: 'site-1' } });
        const data = await response.json();

        expect(response.status).toBe(200);
        expect(data.success).toBe(true);
        expect(data.seoSettings.title).toBe('테스트 쇼핑몰');
        expect(data.seoSettings.keywords).toEqual(['테스트', '쇼핑몰']);
      });

      it('SEO 설정이 없으면 기본값을 반환해야 함', async () => {
        (prisma.siteSettings.findUnique as any).mockResolvedValue(null);

        const request = new NextRequest('http://localhost/api/sites/site-1/seo');
        const response = await getSEO(request, { params: { siteId: 'site-1' } });
        const data = await response.json();

        expect(response.status).toBe(200);
        expect(data.success).toBe(true);
        expect(data.seoSettings.title).toBe('테스트 쇼핑몰');
      });

      it('권한이 없으면 403 오류를 반환해야 함', async () => {
        (prisma.site.findFirst as any).mockResolvedValue(null);

        const request = new NextRequest('http://localhost/api/sites/site-1/seo');
        const response = await getSEO(request, { params: { siteId: 'site-1' } });

        expect(response.status).toBe(403);
      });
    });

    describe('PATCH /api/sites/[siteId]/seo', () => {
      it('SEO 설정을 성공적으로 업데이트해야 함', async () => {
        (prisma.siteSettings.upsert as any).mockResolvedValue({
          id: 'settings-1',
          siteId: 'site-1',
          seoSettings: {
            title: '업데이트된 제목',
            description: '업데이트된 설명',
            keywords: ['새로운', '키워드']
          }
        });

        const request = new NextRequest('http://localhost/api/sites/site-1/seo', {
          method: 'PATCH',
          body: JSON.stringify({
            title: '업데이트된 제목',
            description: '업데이트된 설명',
            keywords: ['새로운', '키워드']
          })
        });

        const response = await updateSEO(request, { params: { siteId: 'site-1' } });
        const data = await response.json();

        expect(response.status).toBe(200);
        expect(data.success).toBe(true);
        expect(data.seoSettings.title).toBe('업데이트된 제목');
      });

      it('잘못된 입력 데이터는 400 오류를 반환해야 함', async () => {
        const request = new NextRequest('http://localhost/api/sites/site-1/seo', {
          method: 'PATCH',
          body: JSON.stringify({
            title: '', // 빈 제목
            keywords: 'invalid-format' // 배열이 아닌 문자열
          })
        });

        const response = await updateSEO(request, { params: { siteId: 'site-1' } });

        expect(response.status).toBe(400);
      });
    });
  });

  describe('Robots.txt API Tests', () => {
    it('robots.txt를 성공적으로 생성해야 함', async () => {
      (prisma.site.findUnique as any).mockResolvedValue({
        id: 'site-1',
        slug: 'test-shop',
        status: 'PUBLISHED'
      });

      const request = new NextRequest('http://localhost/api/sites/site-1/robots');
      const response = await getRobots(request, { params: { siteId: 'site-1' } });
      const robotsContent = await response.text();

      expect(response.status).toBe(200);
      expect(response.headers.get('content-type')).toBe('text/plain');
      expect(robotsContent).toContain('User-agent: *');
      expect(robotsContent).toContain('Allow: /');
      expect(robotsContent).toContain('Sitemap:');
    });

    it('초안 상태 사이트는 크롤링을 차단해야 함', async () => {
      (prisma.site.findUnique as any).mockResolvedValue({
        id: 'site-1',
        slug: 'test-shop',
        status: 'DRAFT'
      });

      const request = new NextRequest('http://localhost/api/sites/site-1/robots');
      const response = await getRobots(request, { params: { siteId: 'site-1' } });
      const robotsContent = await response.text();

      expect(response.status).toBe(200);
      expect(robotsContent).toContain('Disallow: /');
    });
  });

  describe('Sitemap API Tests', () => {
    it('사이트맵을 성공적으로 생성해야 함', async () => {
      (prisma.site.findUnique as any).mockResolvedValue({
        id: 'site-1',
        slug: 'test-shop',
        status: 'PUBLISHED',
        updatedAt: new Date('2024-01-01')
      });

      (prisma.page.findMany as any).mockResolvedValue([
        { path: '/', updatedAt: new Date('2024-01-01') }
      ]);

      (prisma.product.findMany as any).mockResolvedValue([
        { id: 'product-1', updatedAt: new Date('2024-01-01') }
      ]);

      const request = new NextRequest('http://localhost/api/sites/site-1/sitemap');
      const response = await getSitemap(request, { params: { siteId: 'site-1' } });
      const sitemapContent = await response.text();

      expect(response.status).toBe(200);
      expect(response.headers.get('content-type')).toBe('application/xml');
      expect(sitemapContent).toContain('<?xml version="1.0" encoding="UTF-8"?>');
      expect(sitemapContent).toContain('<urlset');
      expect(sitemapContent).toContain('<url>');
    });

    it('존재하지 않는 사이트는 404 오류를 반환해야 함', async () => {
      (prisma.site.findUnique as any).mockResolvedValue(null);

      const request = new NextRequest('http://localhost/api/sites/site-1/sitemap');
      const response = await getSitemap(request, { params: { siteId: 'site-1' } });

      expect(response.status).toBe(404);
    });
  });

  describe('OG Image Upload API Tests', () => {
    it('OG 이미지를 성공적으로 업로드해야 함', async () => {
      (prisma.siteSettings.upsert as any).mockResolvedValue({
        id: 'settings-1',
        siteId: 'site-1',
        ogImageUrl: '/uploads/og-images/og-site-1-123456.jpg'
      });

      // 유효한 JPEG 시그니처로 시작하는 파일
      const validJpegData = new Uint8Array([0xFF, 0xD8, 0xFF, 0xE0, ...Array(100).fill(0)]);
      const formData = new FormData();
      formData.append('ogImage', new File([validJpegData], 'og-image.jpg', { type: 'image/jpeg' }));

      const request = new NextRequest('http://localhost/api/sites/site-1/upload/og-image', {
        method: 'POST',
        body: formData,
      });

      const response = await uploadOGImage(request, { params: { siteId: 'site-1' } });
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.success).toBe(true);
      expect(data.data.ogImageUrl).toBeDefined();
    });

    it('잘못된 파일 형식은 거부해야 함', async () => {
      const formData = new FormData();
      formData.append('ogImage', new File(['text content'], 'file.txt', { type: 'text/plain' }));

      const request = new NextRequest('http://localhost/api/sites/site-1/upload/og-image', {
        method: 'POST',
        body: formData,
      });

      const response = await uploadOGImage(request, { params: { siteId: 'site-1' } });

      expect(response.status).toBe(400);
    });
  });

  describe('Footer Settings API Tests', () => {
    describe('GET /api/sites/[siteId]/footer/settings', () => {
      it('푸터 설정을 성공적으로 조회해야 함', async () => {
        (prisma.siteSettings.findUnique as any).mockResolvedValue({
          id: 'settings-1',
          siteId: 'site-1',
          businessInfo: {
            companyName: '테스트 회사',
            businessNumber: '123-45-67890',
            address: '서울시 강남구',
            ecommerceNumber: '2024-서울강남-1234'
          }
        });

        const request = new NextRequest('http://localhost/api/sites/site-1/footer/settings');
        const response = await getFooterSettings(request, { params: { siteId: 'site-1' } });
        const data = await response.json();

        expect(response.status).toBe(200);
        expect(data.success).toBe(true);
        expect(data.settings.autoUpdate).toBeDefined();
        expect(data.settings.businessInfo).toBeDefined();
      });
    });

    describe('PATCH /api/sites/[siteId]/footer/settings', () => {
      it('푸터 설정을 성공적으로 업데이트해야 함', async () => {
        (prisma.siteSettings.upsert as any).mockResolvedValue({
          id: 'settings-1',
          siteId: 'site-1'
        });

        const request = new NextRequest('http://localhost/api/sites/site-1/footer/settings', {
          method: 'PATCH',
          body: JSON.stringify({
            autoUpdate: true,
            updateFrequency: 'weekly'
          })
        });

        const response = await updateFooterSettings(request, { params: { siteId: 'site-1' } });
        const data = await response.json();

        expect(response.status).toBe(200);
        expect(data.success).toBe(true);
      });
    });
  });

  describe('Footer Auto-Update API Tests', () => {
    it('푸터 자동 업데이트를 성공적으로 트리거해야 함', async () => {
      (prisma.siteSettings.findUnique as any).mockResolvedValue({
        id: 'settings-1',
        siteId: 'site-1',
        businessInfo: {
          companyName: '테스트 회사',
          businessNumber: '123-45-67890'
        }
      });

      (prisma.section.findMany as any).mockResolvedValue([
        {
          id: 'section-1',
          type: 'FOOTER',
          data: { content: '기존 푸터' }
        }
      ]);

      (prisma.section.updateMany as any).mockResolvedValue({ count: 1 });

      const request = new NextRequest('http://localhost/api/sites/site-1/footer/auto-update', {
        method: 'POST'
      });

      const response = await triggerFooterUpdate(request, { params: { siteId: 'site-1' } });
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.success).toBe(true);
      expect(data.updatedSections).toBeGreaterThan(0);
    });

    it('사업자 정보가 없으면 업데이트를 건너뛰어야 함', async () => {
      (prisma.siteSettings.findUnique as any).mockResolvedValue({
        id: 'settings-1',
        siteId: 'site-1',
        businessInfo: null
      });

      const request = new NextRequest('http://localhost/api/sites/site-1/footer/auto-update', {
        method: 'POST'
      });

      const response = await triggerFooterUpdate(request, { params: { siteId: 'site-1' } });
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.success).toBe(true);
      expect(data.message).toContain('사업자 정보가 없어');
    });
  });

  describe('Error Handling Tests', () => {
    it('인증되지 않은 요청은 401 오류를 반환해야 함', async () => {
      (getServerSession as any).mockResolvedValue(null);

      const request = new NextRequest('http://localhost/api/sites/site-1/seo');
      const response = await getSEO(request, { params: { siteId: 'site-1' } });

      expect(response.status).toBe(401);
    });

    it('존재하지 않는 사용자는 404 오류를 반환해야 함', async () => {
      (prisma.user.findUnique as any).mockResolvedValue(null);

      const request = new NextRequest('http://localhost/api/sites/site-1/seo');
      const response = await getSEO(request, { params: { siteId: 'site-1' } });

      expect(response.status).toBe(404);
    });

    it('데이터베이스 오류는 500 오류를 반환해야 함', async () => {
      (prisma.siteSettings.findUnique as any).mockRejectedValue(new Error('Database error'));

      const request = new NextRequest('http://localhost/api/sites/site-1/seo');
      const response = await getSEO(request, { params: { siteId: 'site-1' } });

      expect(response.status).toBe(500);
    });
  });

  describe('Security Headers Tests', () => {
    it('모든 API 응답에 보안 헤더가 포함되어야 함', async () => {
      const request = new NextRequest('http://localhost/api/sites/site-1/seo');
      const response = await getSEO(request, { params: { siteId: 'site-1' } });

      expect(response.headers.get('X-Content-Type-Options')).toBe('nosniff');
      expect(response.headers.get('X-Frame-Options')).toBe('DENY');
      expect(response.headers.get('X-XSS-Protection')).toBe('1; mode=block');
      expect(response.headers.get('Referrer-Policy')).toBe('strict-origin-when-cross-origin');
    });
  });
});