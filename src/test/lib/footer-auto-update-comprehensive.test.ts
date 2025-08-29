import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { 
  autoUpdateFooterOnBusinessInfoChange,
  forceUpdateAllFooters,
  checkFooterUpdateStatus,
  triggerFooterUpdateOnBusinessInfoChange
} from '@/lib/footer-auto-updater';
import { 
  generateFooterTemplate,
  updateFooterSectionData,
  generateLegalNotice,
  validateBusinessInfo
} from '@/lib/footer-generator';

// Mock Prisma
const mockPrismaFunctions = {
  site: {
    findUnique: vi.fn(),
    findFirst: vi.fn(),
  },
  section: {
    update: vi.fn(),
    create: vi.fn(),
    findFirst: vi.fn(),
  },
  siteSettings: {
    findUnique: vi.fn(),
    upsert: vi.fn(),
  },
};

vi.mock('@/lib/prisma', () => ({
  prisma: mockPrismaFunctions,
}));

describe('Footer Auto-Update System', () => {
  const mockSiteId = 'test-site-id';
  const mockBusinessInfo = {
    companyName: '테스트 회사',
    businessNumber: '123-45-67890',
    ecommerceNumber: '2023-서울강남-1234',
    ceoName: '홍길동',
    address: '서울시 강남구 테헤란로 123',
    phone: '02-1234-5678',
  };

  const mockSiteData = {
    id: mockSiteId,
    name: '테스트 쇼핑몰',
    brief: '테스트용 쇼핑몰입니다',
    settings: {
      businessInfo: mockBusinessInfo,
      footerSettings: {
        autoUpdate: true,
        style: 'standard',
        showBusinessInfo: true,
        showLegalNotices: true,
      },
    },
    pages: [
      {
        id: 'page-1',
        path: '/',
        sections: [
          {
            id: 'footer-1',
            type: 'FOOTER',
            data: {
              companyName: '기존 회사명',
              showBusinessInfo: true,
              showLegalNotices: true,
            },
            updatedAt: new Date('2023-01-01'),
          },
        ],
      },
    ],
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  // Use the mock functions
  const mockPrisma = mockPrismaFunctions;

  describe('autoUpdateFooterOnBusinessInfoChange', () => {
    it('사업자 정보 변경 시 푸터를 자동으로 업데이트해야 함', async () => {
      // Arrange
      mockPrisma.site.findUnique.mockResolvedValue(mockSiteData);
      mockPrisma.section.update.mockResolvedValue({
        id: 'footer-1',
        data: { updated: true },
        updatedAt: new Date(),
      });

      // Act
      const result = await autoUpdateFooterOnBusinessInfoChange(
        mockSiteId,
        mockBusinessInfo,
        { companyName: '기존 회사명' }
      );

      // Assert
      expect(result.success).toBe(true);
      expect(result.updatedSections).toBe(1);
      expect(mockPrisma.section.update).toHaveBeenCalledWith({
        where: { id: 'footer-1' },
        data: {
          data: expect.objectContaining({
            companyName: '테스트 회사',
            businessInfo: mockBusinessInfo,
            showBusinessInfo: true,
            showLegalNotices: true,
          }),
          updatedAt: expect.any(Date),
        },
      });
    });

    it('자동 업데이트가 비활성화된 경우 업데이트하지 않아야 함', async () => {
      // Arrange
      const siteWithDisabledAutoUpdate = {
        ...mockSiteData,
        settings: {
          ...mockSiteData.settings,
          footerSettings: {
            ...mockSiteData.settings.footerSettings,
            autoUpdate: false,
          },
        },
      };
      mockPrisma.site.findUnique.mockResolvedValue(siteWithDisabledAutoUpdate);

      // Act
      const result = await autoUpdateFooterOnBusinessInfoChange(
        mockSiteId,
        mockBusinessInfo
      );

      // Assert
      expect(result.success).toBe(true);
      expect(result.updatedSections).toBe(0);
      expect(result.message).toContain('비활성화');
      expect(mockPrisma.section.update).not.toHaveBeenCalled();
    });

    it('유효하지 않은 사업자 정보인 경우 업데이트를 거부해야 함', async () => {
      // Arrange
      const invalidBusinessInfo = {
        companyName: '', // 필수 필드 누락
        businessNumber: '123', // 잘못된 형식
      };
      mockPrisma.site.findUnique.mockResolvedValue(mockSiteData);

      // Act
      const result = await autoUpdateFooterOnBusinessInfoChange(
        mockSiteId,
        invalidBusinessInfo
      );

      // Assert
      expect(result.success).toBe(false);
      expect(result.errors).toBeDefined();
      expect(mockPrisma.section.update).not.toHaveBeenCalled();
    });

    it('푸터 섹션이 없는 경우 새로 생성해야 함', async () => {
      // Arrange
      const siteWithoutFooter = {
        ...mockSiteData,
        pages: [
          {
            id: 'page-1',
            path: '/',
            sections: [], // 푸터 섹션 없음
          },
        ],
      };
      mockPrisma.site.findUnique.mockResolvedValue(siteWithoutFooter);
      mockPrisma.section.findFirst.mockResolvedValue(null);
      mockPrisma.section.create.mockResolvedValue({
        id: 'new-footer',
        type: 'FOOTER',
        data: {},
      });

      // Act
      const result = await autoUpdateFooterOnBusinessInfoChange(
        mockSiteId,
        mockBusinessInfo
      );

      // Assert
      expect(result.success).toBe(true);
      expect(result.updatedSections).toBe(1);
      expect(mockPrisma.section.create).toHaveBeenCalledWith({
        data: {
          pageId: 'page-1',
          type: 'FOOTER',
          order: 1,
          data: expect.objectContaining({
            companyName: '테스트 회사',
            businessInfo: mockBusinessInfo,
          }),
        },
      });
    });

    it('변경사항이 없는 경우 업데이트하지 않아야 함', async () => {
      // Arrange
      mockPrisma.site.findUnique.mockResolvedValue(mockSiteData);

      // Act - 동일한 사업자 정보로 업데이트 시도
      const result = await autoUpdateFooterOnBusinessInfoChange(
        mockSiteId,
        mockBusinessInfo,
        mockBusinessInfo // 기존 정보와 동일
      );

      // Assert
      expect(result.success).toBe(true);
      expect(result.updatedSections).toBe(0);
      expect(result.message).toContain('변경사항이 없습니다');
      expect(mockPrisma.section.update).not.toHaveBeenCalled();
    });
  });

  describe('generateFooterTemplate', () => {
    it('사업자 정보를 포함한 푸터 템플릿을 생성해야 함', () => {
      // Act
      const template = generateFooterTemplate(
        {
          name: '테스트 쇼핑몰',
          brief: '테스트용 쇼핑몰',
          businessInfo: mockBusinessInfo,
        },
        {
          includeBusinessInfo: true,
          includeLegalNotices: true,
          footerStyle: 'standard',
        }
      );

      // Assert
      expect(template.companyName).toBe('테스트 회사');
      expect(template.businessInfo).toEqual(mockBusinessInfo);
      expect(template.showBusinessInfo).toBe(true);
      expect(template.showLegalNotices).toBe(true);
      expect(template.links).toBeDefined();
      expect(template.links.length).toBeGreaterThan(0);
    });

    it('다양한 푸터 스타일을 지원해야 함', () => {
      const styles = ['minimal', 'standard', 'comprehensive'] as const;

      styles.forEach(style => {
        const template = generateFooterTemplate(
          { name: '테스트', businessInfo: mockBusinessInfo },
          { footerStyle: style }
        );

        expect(template.links).toBeDefined();
        if (style === 'minimal') {
          expect(template.links.length).toBeLessThan(5);
        } else if (style === 'comprehensive') {
          expect(template.links.length).toBeGreaterThan(5);
        }
      });
    });
  });

  describe('generateLegalNotice', () => {
    it('사업자 정보를 기반으로 법적 고지사항을 생성해야 함', () => {
      // Act
      const legalNotice = generateLegalNotice(mockBusinessInfo);

      // Assert
      expect(legalNotice).toContain('테스트 회사');
      expect(legalNotice).toContain('123-45-67890');
      expect(legalNotice).toContain('2023-서울강남-1234');
      expect(legalNotice).toContain('홍길동');
      expect(legalNotice).toContain('서울시 강남구');
      expect(legalNotice).toContain('02-1234-5678');
      expect(legalNotice).toContain('통신판매업자');
      expect(legalNotice).toContain('개인정보보호책임자');
    });

    it('사이트 유형에 따라 다른 고지사항을 생성해야 함', () => {
      const directSalesNotice = generateLegalNotice(mockBusinessInfo, 'direct_sales');
      const marketplaceNotice = generateLegalNotice(mockBusinessInfo, 'marketplace');

      expect(directSalesNotice).toContain('직접 판매');
      expect(marketplaceNotice).toContain('통신판매중개자');
      expect(marketplaceNotice).toContain('개별 판매자');
    });

    it('커스텀 텍스트가 있는 경우 우선 사용해야 함', () => {
      const customText = '커스텀 법적 고지사항입니다.';
      const legalNotice = generateLegalNotice(
        mockBusinessInfo,
        'direct_sales',
        { customText }
      );

      expect(legalNotice).toBe(customText);
    });
  });

  describe('validateBusinessInfo', () => {
    it('유효한 사업자 정보를 검증해야 함', () => {
      // Act
      const validation = validateBusinessInfo(mockBusinessInfo);

      // Assert
      expect(validation.isValid).toBe(true);
      expect(validation.errors).toHaveLength(0);
    });

    it('필수 필드 누락 시 오류를 반환해야 함', () => {
      // Act
      const validation = validateBusinessInfo({
        companyName: '', // 필수 필드 누락
        businessNumber: '', // 필수 필드 누락
      });

      // Assert
      expect(validation.isValid).toBe(false);
      expect(validation.errors).toContain('상호명은 필수입니다');
      expect(validation.errors).toContain('사업자등록번호는 필수입니다');
    });

    it('권장 필드 누락 시 경고를 반환해야 함', () => {
      // Act
      const validation = validateBusinessInfo({
        companyName: '테스트 회사',
        businessNumber: '123-45-67890',
        // ceoName, address, ecommerceNumber 누락
      });

      // Assert
      expect(validation.isValid).toBe(true);
      expect(validation.warnings).toContain('대표자명을 입력하는 것을 권장합니다');
      expect(validation.warnings).toContain('사업장 주소를 입력하는 것을 권장합니다');
    });
  });

  describe('checkFooterUpdateStatus', () => {
    it('푸터 업데이트 상태를 정확히 반환해야 함', async () => {
      // Arrange
      mockPrisma.site.findUnique.mockResolvedValue(mockSiteData);

      // Act
      const status = await checkFooterUpdateStatus(mockSiteId);

      // Assert
      expect(status.isAutoUpdateEnabled).toBe(true);
      expect(status.footerSectionsCount).toBe(1);
      expect(status.businessInfoComplete).toBe(true);
      expect(status.lastUpdated).toBeDefined();
      expect(status.recommendations).toBeDefined();
    });

    it('사업자 정보가 불완전한 경우 추천사항을 제공해야 함', async () => {
      // Arrange
      const siteWithIncompleteInfo = {
        ...mockSiteData,
        settings: {
          ...mockSiteData.settings,
          businessInfo: {
            companyName: '테스트 회사',
            // 다른 필수 정보 누락
          },
        },
      };
      mockPrisma.site.findUnique.mockResolvedValue(siteWithIncompleteInfo);

      // Act
      const status = await checkFooterUpdateStatus(mockSiteId);

      // Assert
      expect(status.businessInfoComplete).toBe(false);
      expect(status.recommendations).toContain('사업자 정보를 완성하세요');
    });
  });

  describe('triggerFooterUpdateOnBusinessInfoChange', () => {
    it('백그라운드에서 비동기적으로 푸터 업데이트를 실행해야 함', async () => {
      // Arrange
      const consoleSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
      mockPrisma.site.findUnique.mockResolvedValue(mockSiteData);
      mockPrisma.section.update.mockResolvedValue({ id: 'footer-1' });

      // Act
      await triggerFooterUpdateOnBusinessInfoChange(
        mockSiteId,
        mockBusinessInfo,
        { companyName: '기존 회사명' }
      );

      // 비동기 처리를 위한 대기
      await new Promise(resolve => setTimeout(resolve, 10));

      // Assert
      expect(consoleSpy).toHaveBeenCalledWith(
        expect.stringContaining('푸터 자동 업데이트 완료')
      );

      consoleSpy.mockRestore();
    });
  });

  describe('Error Handling', () => {
    it('데이터베이스 오류 시 적절한 오류 메시지를 반환해야 함', async () => {
      // Arrange
      mockPrisma.site.findUnique.mockRejectedValue(new Error('Database connection failed'));

      // Act
      const result = await autoUpdateFooterOnBusinessInfoChange(
        mockSiteId,
        mockBusinessInfo
      );

      // Assert
      expect(result.success).toBe(false);
      expect(result.message).toContain('오류가 발생했습니다');
      expect(result.errors).toContain('Database connection failed');
    });

    it('존재하지 않는 사이트 ID로 요청 시 적절한 오류를 반환해야 함', async () => {
      // Arrange
      mockPrisma.site.findUnique.mockResolvedValue(null);

      // Act
      const result = await autoUpdateFooterOnBusinessInfoChange(
        'non-existent-site',
        mockBusinessInfo
      );

      // Assert
      expect(result.success).toBe(false);
      expect(result.message).toContain('사이트를 찾을 수 없습니다');
    });

    it('섹션 업데이트 실패 시 부분적 성공을 처리해야 함', async () => {
      // Arrange
      const siteWithMultipleFooters = {
        ...mockSiteData,
        pages: [
          {
            id: 'page-1',
            path: '/',
            sections: [
              { id: 'footer-1', type: 'FOOTER', data: {} },
              { id: 'footer-2', type: 'FOOTER', data: {} },
            ],
          },
        ],
      };
      mockPrisma.site.findUnique.mockResolvedValue(siteWithMultipleFooters);
      mockPrisma.section.update
        .mockResolvedValueOnce({ id: 'footer-1' }) // 첫 번째 성공
        .mockRejectedValueOnce(new Error('Update failed')); // 두 번째 실패

      // Act
      const result = await autoUpdateFooterOnBusinessInfoChange(
        mockSiteId,
        mockBusinessInfo
      );

      // Assert
      expect(result.success).toBe(false); // 오류가 있으므로 false
      expect(result.updatedSections).toBe(1); // 하나는 성공
      expect(result.errors).toContain('섹션 footer-2 업데이트 실패');
    });
  });
});