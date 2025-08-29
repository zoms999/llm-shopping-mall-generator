import { describe, it, expect, vi, beforeEach } from 'vitest';
import { 
  autoUpdateFooterOnBusinessInfoChange,
  forceUpdateAllFooters,
  checkFooterUpdateStatus,
  triggerFooterUpdateOnBusinessInfoChange
} from '@/lib/footer-auto-updater';

// Mock Prisma
vi.mock('@/lib/prisma', () => ({
  prisma: {
    site: {
      findUnique: vi.fn(),
    },
    section: {
      update: vi.fn(),
    },
    siteSettings: {
      findUnique: vi.fn(),
    },
  },
}));

// Mock footer generator
vi.mock('@/lib/footer-generator', () => ({
  updateFooterSectionData: vi.fn(),
  validateBusinessInfo: vi.fn(),
}));

describe('Footer Auto Updater', () => {
  const mockSiteId = 'site-123';
  const mockBusinessInfo = {
    companyName: '테스트 회사',
    businessNumber: '123-45-67890',
    ceoName: '홍길동',
    address: '서울시 강남구',
    phone: '02-1234-5678',
    ecommerceNumber: '2023-서울강남-1234',
  };

  const mockSite = {
    id: mockSiteId,
    name: '테스트 사이트',
    settings: {
      footerSettings: {
        autoUpdate: true,
      },
    },
    pages: [
      {
        id: 'page-1',
        sections: [
          {
            id: 'section-1',
            type: 'FOOTER',
            data: {
              companyName: '기존 회사',
              showBusinessInfo: true,
            },
          },
        ],
      },
    ],
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('autoUpdateFooterOnBusinessInfoChange', () => {
    it('should update footer sections when business info changes', async () => {
      const { prisma } = await import('@/lib/prisma');
      const { validateBusinessInfo, updateFooterSectionData } = await import('@/lib/footer-generator');

      // Mock implementations
      (prisma.site.findUnique as any).mockResolvedValue(mockSite);
      (validateBusinessInfo as any).mockReturnValue({
        isValid: true,
        errors: [],
        warnings: [],
      });
      (updateFooterSectionData as any).mockReturnValue({
        companyName: mockBusinessInfo.companyName,
        businessInfo: mockBusinessInfo,
      });
      (prisma.section.update as any).mockResolvedValue({
        id: 'section-1',
        updatedAt: new Date(),
      });

      const result = await autoUpdateFooterOnBusinessInfoChange(
        mockSiteId,
        mockBusinessInfo
      );

      expect(result.success).toBe(true);
      expect(result.updatedSections).toBe(1);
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

    it('should skip update when auto update is disabled', async () => {
      const { prisma } = await import('@/lib/prisma');
      
      const siteWithDisabledAutoUpdate = {
        ...mockSite,
        settings: {
          footerSettings: {
            autoUpdate: false,
          },
        },
      };

      (prisma.site.findUnique as any).mockResolvedValue(siteWithDisabledAutoUpdate);

      const result = await autoUpdateFooterOnBusinessInfoChange(
        mockSiteId,
        mockBusinessInfo
      );

      expect(result.success).toBe(true);
      expect(result.updatedSections).toBe(0);
      expect(result.message).toContain('비활성화');
    });

    it('should handle invalid business info', async () => {
      const { prisma } = await import('@/lib/prisma');
      const { validateBusinessInfo } = await import('@/lib/footer-generator');

      (prisma.site.findUnique as any).mockResolvedValue(mockSite);
      (validateBusinessInfo as any).mockReturnValue({
        isValid: false,
        errors: ['사업자등록번호가 유효하지 않습니다'],
        warnings: [],
      });

      const result = await autoUpdateFooterOnBusinessInfoChange(
        mockSiteId,
        { companyName: '테스트' } // 불완전한 정보
      );

      expect(result.success).toBe(false);
      expect(result.errors).toContain('사업자등록번호가 유효하지 않습니다');
    });

    it('should detect significant changes', async () => {
      const { prisma } = await import('@/lib/prisma');
      const { validateBusinessInfo } = await import('@/lib/footer-generator');

      (prisma.site.findUnique as any).mockResolvedValue(mockSite);
      (validateBusinessInfo as any).mockReturnValue({
        isValid: true,
        errors: [],
        warnings: [],
      });

      // 변경사항이 없는 경우
      const result = await autoUpdateFooterOnBusinessInfoChange(
        mockSiteId,
        mockBusinessInfo,
        mockBusinessInfo // 동일한 정보
      );

      expect(result.success).toBe(true);
      expect(result.updatedSections).toBe(0);
      expect(result.message).toContain('변경사항이 없습니다');
    });

    it('should handle site not found', async () => {
      const { prisma } = await import('@/lib/prisma');

      (prisma.site.findUnique as any).mockResolvedValue(null);

      const result = await autoUpdateFooterOnBusinessInfoChange(
        'non-existent-site',
        mockBusinessInfo
      );

      expect(result.success).toBe(false);
      expect(result.message).toContain('사이트를 찾을 수 없습니다');
    });
  });

  describe('forceUpdateAllFooters', () => {
    it('should force update all footers', async () => {
      const { prisma } = await import('@/lib/prisma');

      (prisma.site.findUnique as any).mockResolvedValue({
        ...mockSite,
        settings: {
          ...mockSite.settings,
          businessInfo: mockBusinessInfo,
        },
      });

      // Mock the auto update function
      vi.doMock('@/lib/footer-auto-updater', async () => {
        const actual = await vi.importActual('@/lib/footer-auto-updater');
        return {
          ...actual,
          autoUpdateFooterOnBusinessInfoChange: vi.fn().mockResolvedValue({
            success: true,
            updatedSections: 1,
            message: '강제 업데이트 완료',
          }),
        };
      });

      const result = await forceUpdateAllFooters(mockSiteId);

      expect(result.success).toBe(true);
    });

    it('should handle missing business info', async () => {
      const { prisma } = await import('@/lib/prisma');

      (prisma.site.findUnique as any).mockResolvedValue({
        ...mockSite,
        settings: {
          footerSettings: { autoUpdate: true },
          // businessInfo 없음
        },
      });

      const result = await forceUpdateAllFooters(mockSiteId);

      expect(result.success).toBe(false);
      expect(result.message).toContain('사업자 정보가 설정되지 않았습니다');
    });
  });

  describe('checkFooterUpdateStatus', () => {
    it('should return footer status information', async () => {
      const { prisma } = await import('@/lib/prisma');
      const { validateBusinessInfo } = await import('@/lib/footer-generator');

      (prisma.site.findUnique as any).mockResolvedValue({
        ...mockSite,
        settings: {
          footerSettings: { autoUpdate: true },
          businessInfo: mockBusinessInfo,
        },
      });

      (validateBusinessInfo as any).mockReturnValue({
        isValid: true,
        errors: [],
        warnings: ['통신판매업신고번호를 입력하는 것을 권장합니다'],
      });

      const status = await checkFooterUpdateStatus(mockSiteId);

      expect(status.isAutoUpdateEnabled).toBe(true);
      expect(status.footerSectionsCount).toBe(1);
      expect(status.businessInfoComplete).toBe(true);
      expect(status.recommendations).toContain('통신판매업신고번호를 입력하는 것을 권장합니다');
    });

    it('should provide recommendations for incomplete setup', async () => {
      const { prisma } = await import('@/lib/prisma');
      const { validateBusinessInfo } = await import('@/lib/footer-generator');

      (prisma.site.findUnique as any).mockResolvedValue({
        ...mockSite,
        settings: {
          footerSettings: { autoUpdate: false },
          // businessInfo 없음
        },
        pages: [], // 푸터 섹션 없음
      });

      (validateBusinessInfo as any).mockReturnValue({
        isValid: false,
        errors: [],
        warnings: [],
      });

      const status = await checkFooterUpdateStatus(mockSiteId);

      expect(status.isAutoUpdateEnabled).toBe(false);
      expect(status.footerSectionsCount).toBe(0);
      expect(status.businessInfoComplete).toBe(false);
      expect(status.recommendations).toContain('푸터 자동 업데이트를 활성화하세요');
      expect(status.recommendations).toContain('사업자 정보를 완성하세요');
      expect(status.recommendations).toContain('푸터 섹션을 추가하세요');
    });
  });

  describe('triggerFooterUpdateOnBusinessInfoChange', () => {
    it('should trigger update asynchronously', async () => {
      // setImmediate을 모킹
      const originalSetImmediate = global.setImmediate;
      global.setImmediate = vi.fn((callback) => {
        callback();
        return {} as NodeJS.Immediate;
      });

      // 콘솔 로그 모킹
      const consoleSpy = vi.spyOn(console, 'log').mockImplementation(() => {});

      await triggerFooterUpdateOnBusinessInfoChange(
        mockSiteId,
        mockBusinessInfo
      );

      expect(global.setImmediate).toHaveBeenCalled();

      // 원래 함수 복원
      global.setImmediate = originalSetImmediate;
      consoleSpy.mockRestore();
    });
  });

  describe('Edge Cases', () => {
    it('should handle database errors gracefully', async () => {
      const { prisma } = await import('@/lib/prisma');

      (prisma.site.findUnique as any).mockRejectedValue(new Error('Database error'));

      const result = await autoUpdateFooterOnBusinessInfoChange(
        mockSiteId,
        mockBusinessInfo
      );

      expect(result.success).toBe(false);
      expect(result.message).toContain('오류가 발생했습니다');
    });

    it('should handle partial update failures', async () => {
      const { prisma } = await import('@/lib/prisma');
      const { validateBusinessInfo, updateFooterSectionData } = await import('@/lib/footer-generator');

      const siteWithMultipleFooters = {
        ...mockSite,
        pages: [
          {
            id: 'page-1',
            sections: [
              { id: 'section-1', type: 'FOOTER', data: {} },
              { id: 'section-2', type: 'FOOTER', data: {} },
            ],
          },
        ],
      };

      (prisma.site.findUnique as any).mockResolvedValue(siteWithMultipleFooters);
      (validateBusinessInfo as any).mockReturnValue({
        isValid: true,
        errors: [],
        warnings: [],
      });
      (updateFooterSectionData as any).mockReturnValue({});

      // 첫 번째는 성공, 두 번째는 실패
      (prisma.section.update as any)
        .mockResolvedValueOnce({ id: 'section-1' })
        .mockRejectedValueOnce(new Error('Update failed'));

      const result = await autoUpdateFooterOnBusinessInfoChange(
        mockSiteId,
        mockBusinessInfo
      );

      expect(result.success).toBe(true);
      expect(result.updatedSections).toBe(1);
      expect(result.errors).toContain('섹션 section-2 업데이트 실패');
    });
  });
});