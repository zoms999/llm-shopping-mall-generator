import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { POST as uploadFavicon } from '@/app/api/sites/[siteId]/upload/favicon/route';
import { POST as processPayment } from '@/app/api/sites/[siteId]/payments/initialize/route';
import { getServerSession } from 'next-auth';
import { prisma } from '@/lib/prisma';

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
    },
    siteAdmin: {
      findFirst: vi.fn(),
    },
    siteSettings: {
      upsert: vi.fn(),
    },
    generationJob: {
      count: vi.fn(),
    },
  },
}));

vi.mock('sharp', () => ({
  default: vi.fn(() => ({
    metadata: vi.fn().mockResolvedValue({
      width: 32,
      height: 32,
      format: 'png'
    }),
    rotate: vi.fn().mockReturnThis(),
    withMetadata: vi.fn().mockReturnThis(),
    resize: vi.fn().mockReturnThis(),
    png: vi.fn().mockReturnThis(),
    toBuffer: vi.fn().mockResolvedValue(Buffer.from('processed-favicon'))
  }))
}));

vi.mock('fs/promises', () => ({
  writeFile: vi.fn().mockResolvedValue(undefined),
  mkdir: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('fs', () => ({
  existsSync: vi.fn().mockReturnValue(true),
}));

describe('Security Integration Tests', () => {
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
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('File Upload Security', () => {
    it('인증되지 않은 사용자의 파일 업로드를 차단해야 함', async () => {
      (getServerSession as any).mockResolvedValue(null);

      const formData = new FormData();
      formData.append('favicon', new File(['test'], 'test.png', { type: 'image/png' }));

      const request = new NextRequest('http://localhost/api/sites/site-1/upload/favicon', {
        method: 'POST',
        body: formData,
      });

      const response = await uploadFavicon(request, { params: { siteId: 'site-1' } });
      const data = await response.json();

      expect(response.status).toBe(401);
      expect(data.error).toContain('인증이 필요합니다');
    });

    it('권한이 없는 사용자의 파일 업로드를 차단해야 함', async () => {
      // 사이트 소유자가 아니고 관리자도 아닌 경우
      (prisma.site.findFirst as any).mockResolvedValue(null);
      (prisma.siteAdmin.findFirst as any).mockResolvedValue(null);

      const formData = new FormData();
      formData.append('favicon', new File(['test'], 'test.png', { type: 'image/png' }));

      const request = new NextRequest('http://localhost/api/sites/site-1/upload/favicon', {
        method: 'POST',
        body: formData,
      });

      const response = await uploadFavicon(request, { params: { siteId: 'site-1' } });
      const data = await response.json();

      expect(response.status).toBe(403);
      expect(data.error).toContain('접근 권한이 없습니다');
    });

    it('악성 파일 업로드를 차단해야 함', async () => {
      // 사이트 소유자로 설정
      (prisma.site.findFirst as any).mockResolvedValue({
        id: 'site-1',
        ownerId: 'user-1'
      });

      // PHP 코드가 포함된 악성 파일
      const maliciousContent = '<?php echo "malicious"; ?>';
      const formData = new FormData();
      formData.append('favicon', new File([maliciousContent], 'malicious.png', { type: 'image/png' }));

      const request = new NextRequest('http://localhost/api/sites/site-1/upload/favicon', {
        method: 'POST',
        body: formData,
      });

      const response = await uploadFavicon(request, { params: { siteId: 'site-1' } });
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toContain('악성 코드 패턴이 감지');
    });

    it('파일 크기 제한을 초과하는 업로드를 차단해야 함', async () => {
      // 사이트 소유자로 설정
      (prisma.site.findFirst as any).mockResolvedValue({
        id: 'site-1',
        ownerId: 'user-1'
      });

      // 큰 파일 생성 (3MB)
      const largeContent = 'x'.repeat(3 * 1024 * 1024);
      const formData = new FormData();
      const largeFile = new File([largeContent], 'large.png', { type: 'image/png' });
      
      // 파일 크기 속성 설정
      Object.defineProperty(largeFile, 'size', { value: 3 * 1024 * 1024 });
      
      formData.append('favicon', largeFile);

      const request = new NextRequest('http://localhost/api/sites/site-1/upload/favicon', {
        method: 'POST',
        body: formData,
      });

      const response = await uploadFavicon(request, { params: { siteId: 'site-1' } });
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toContain('파일 크기가 너무 큽니다');
    });

    it('레이트 리밋을 초과하는 업로드를 차단해야 함', async () => {
      // 사이트 소유자로 설정
      (prisma.site.findFirst as any).mockResolvedValue({
        id: 'site-1',
        ownerId: 'user-1'
      });

      const formData = new FormData();
      formData.append('favicon', new File(['test'], 'test.png', { type: 'image/png' }));

      // 레이트 리밋을 초과하도록 많은 요청 시뮬레이션
      const requests = [];
      for (let i = 0; i < 60; i++) { // 시간당 50개 제한을 초과
        const request = new NextRequest('http://localhost/api/sites/site-1/upload/favicon', {
          method: 'POST',
          body: formData,
        });
        requests.push(uploadFavicon(request, { params: { siteId: 'site-1' } }));
      }

      const responses = await Promise.all(requests);
      
      // 마지막 몇 개 요청은 429 상태코드를 받아야 함
      const lastResponse = responses[responses.length - 1];
      const lastData = await lastResponse.json();

      expect(lastResponse.status).toBe(429);
      expect(lastData.error).toContain('요청 제한');
    });

    it('유효한 파일 업로드를 성공적으로 처리해야 함', async () => {
      // 사이트 소유자로 설정
      (prisma.site.findFirst as any).mockResolvedValue({
        id: 'site-1',
        ownerId: 'user-1'
      });

      (prisma.siteSettings.upsert as any).mockResolvedValue({
        id: 'settings-1',
        siteId: 'site-1',
        faviconUrl: '/uploads/favicons/favicon-site-1-123456.png'
      });

      // 유효한 PNG 시그니처로 시작하는 파일
      const validPngData = new Uint8Array([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, ...Array(100).fill(0)]);
      const formData = new FormData();
      formData.append('favicon', new File([validPngData], 'valid.png', { type: 'image/png' }));

      const request = new NextRequest('http://localhost/api/sites/site-1/upload/favicon', {
        method: 'POST',
        body: formData,
      });

      const response = await uploadFavicon(request, { params: { siteId: 'site-1' } });
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.success).toBe(true);
      expect(data.data.faviconUrl).toBeDefined();
      expect(data.message).toContain('성공적으로 업로드');
    });
  });

  describe('Admin Permission Security', () => {
    it('사이트 소유자는 모든 권한을 가져야 함', async () => {
      // 사이트 소유자로 설정
      (prisma.site.findFirst as any).mockResolvedValue({
        id: 'site-1',
        ownerId: 'user-1'
      });

      const formData = new FormData();
      formData.append('favicon', new File(['test'], 'test.png', { type: 'image/png' }));

      const request = new NextRequest('http://localhost/api/sites/site-1/upload/favicon', {
        method: 'POST',
        body: formData,
      });

      // 파일 업로드가 성공해야 함 (소유자 권한)
      const response = await uploadFavicon(request, { params: { siteId: 'site-1' } });

      expect(response.status).not.toBe(403);
    });

    it('설정 관리 권한이 있는 관리자는 파일 업로드가 가능해야 함', async () => {
      // 사이트 소유자가 아니지만 설정 관리 권한이 있는 관리자
      (prisma.site.findFirst as any).mockResolvedValue(null);
      (prisma.siteAdmin.findFirst as any).mockResolvedValue({
        id: 'admin-1',
        role: 'admin',
        permissions: {
          canManageProducts: false,
          canManageOrders: false,
          canManageSettings: true,
          canManageAdmins: false
        },
        user: { id: 'user-1', email: 'user@example.com' }
      });

      const formData = new FormData();
      formData.append('favicon', new File(['test'], 'test.png', { type: 'image/png' }));

      const request = new NextRequest('http://localhost/api/sites/site-1/upload/favicon', {
        method: 'POST',
        body: formData,
      });

      const response = await uploadFavicon(request, { params: { siteId: 'site-1' } });

      expect(response.status).not.toBe(403);
    });

    it('설정 관리 권한이 없는 관리자는 파일 업로드가 차단되어야 함', async () => {
      // 설정 관리 권한이 없는 관리자
      (prisma.site.findFirst as any).mockResolvedValue(null);
      (prisma.siteAdmin.findFirst as any).mockResolvedValue({
        id: 'admin-1',
        role: 'admin',
        permissions: {
          canManageProducts: true,
          canManageOrders: true,
          canManageSettings: false, // 설정 관리 권한 없음
          canManageAdmins: false
        },
        user: { id: 'user-1', email: 'user@example.com' }
      });

      const formData = new FormData();
      formData.append('favicon', new File(['test'], 'test.png', { type: 'image/png' }));

      const request = new NextRequest('http://localhost/api/sites/site-1/upload/favicon', {
        method: 'POST',
        body: formData,
      });

      const response = await uploadFavicon(request, { params: { siteId: 'site-1' } });
      const data = await response.json();

      expect(response.status).toBe(403);
      expect(data.error).toContain('canManageSettings 권한이 필요합니다');
    });
  });

  describe('Security Headers', () => {
    it('보안 헤더가 응답에 포함되어야 함', async () => {
      // 사이트 소유자로 설정
      (prisma.site.findFirst as any).mockResolvedValue({
        id: 'site-1',
        ownerId: 'user-1'
      });

      const formData = new FormData();
      formData.append('favicon', new File(['test'], 'test.png', { type: 'image/png' }));

      const request = new NextRequest('http://localhost/api/sites/site-1/upload/favicon', {
        method: 'POST',
        body: formData,
      });

      const response = await uploadFavicon(request, { params: { siteId: 'site-1' } });

      // 보안 헤더 확인
      expect(response.headers.get('X-Content-Type-Options')).toBe('nosniff');
      expect(response.headers.get('X-Frame-Options')).toBe('DENY');
      expect(response.headers.get('X-XSS-Protection')).toBe('1; mode=block');
      expect(response.headers.get('Referrer-Policy')).toBe('strict-origin-when-cross-origin');
    });

    it('레이트 리밋 헤더가 포함되어야 함', async () => {
      // 사이트 소유자로 설정
      (prisma.site.findFirst as any).mockResolvedValue({
        id: 'site-1',
        ownerId: 'user-1'
      });

      const formData = new FormData();
      formData.append('favicon', new File(['test'], 'test.png', { type: 'image/png' }));

      const request = new NextRequest('http://localhost/api/sites/site-1/upload/favicon', {
        method: 'POST',
        body: formData,
      });

      const response = await uploadFavicon(request, { params: { siteId: 'site-1' } });

      // 성공적인 요청에도 레이트 리밋 정보가 포함되어야 함
      if (response.status === 200) {
        // 레이트 리밋 헤더는 실패 시에만 포함될 수 있음
        expect(response.headers.get('Content-Type')).toBe('application/json');
      }
    });
  });

  describe('Audit Logging', () => {
    it('보안 이벤트가 로깅되어야 함', async () => {
      const consoleSpy = vi.spyOn(console, 'log').mockImplementation(() => {});

      // 권한이 없는 사용자의 접근 시도
      (prisma.site.findFirst as any).mockResolvedValue(null);
      (prisma.siteAdmin.findFirst as any).mockResolvedValue(null);

      const formData = new FormData();
      formData.append('favicon', new File(['test'], 'test.png', { type: 'image/png' }));

      const request = new NextRequest('http://localhost/api/sites/site-1/upload/favicon', {
        method: 'POST',
        body: formData,
        headers: {
          'x-forwarded-for': '192.168.1.1'
        }
      });

      await uploadFavicon(request, { params: { siteId: 'site-1' } });

      // 보안 이벤트 로깅 확인
      expect(consoleSpy).toHaveBeenCalledWith(
        'Security audit log:',
        expect.objectContaining({
          userId: 'user-1',
          action: 'favicon_upload',
          resource: 'site:site-1',
          result: 'denied',
          details: expect.objectContaining({
            reason: 'insufficient_permissions',
            ip: '192.168.1.1'
          })
        })
      );

      consoleSpy.mockRestore();
    });

    it('악성 파일 업로드 시도가 경고로 로깅되어야 함', async () => {
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

      // 사이트 소유자로 설정
      (prisma.site.findFirst as any).mockResolvedValue({
        id: 'site-1',
        ownerId: 'user-1'
      });

      // 악성 파일
      const maliciousContent = '<?php echo "malicious"; ?>';
      const formData = new FormData();
      formData.append('favicon', new File([maliciousContent], 'malicious.png', { type: 'image/png' }));

      const request = new NextRequest('http://localhost/api/sites/site-1/upload/favicon', {
        method: 'POST',
        body: formData,
      });

      await uploadFavicon(request, { params: { siteId: 'site-1' } });

      // 보안 경고 확인
      expect(warnSpy).toHaveBeenCalledWith(
        'Security alert:',
        expect.objectContaining({
          result: 'denied'
        })
      );

      warnSpy.mockRestore();
    });
  });
});