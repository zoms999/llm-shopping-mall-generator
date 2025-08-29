import { describe, it, expect } from 'vitest';
import { 
  generateFooterTemplate,
  generateLegalNotice,
  validateBusinessInfo,
  formatBusinessNumber,
  formatPhoneNumber
} from '@/lib/footer-generator';

describe('Footer Generator Functions', () => {
  const mockBusinessInfo = {
    companyName: '테스트 회사',
    businessNumber: '123-45-67890',
    ecommerceNumber: '2023-서울강남-1234',
    ceoName: '홍길동',
    address: '서울시 강남구 테헤란로 123',
    phone: '02-1234-5678',
  };

  describe('generateFooterTemplate', () => {
    it('사업자 정보를 포함한 푸터 템플릿을 생성해야 함', () => {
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
      const legalNotice = generateLegalNotice(mockBusinessInfo);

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

    it('포괄적인 법적 고지사항을 생성해야 함', () => {
      const legalNotice = generateLegalNotice(mockBusinessInfo, 'direct_sales', {
        includeConsumerProtection: true,
        includeDataProtection: true,
        includeDisclaimers: true,
      });

      expect(legalNotice).toContain('청약철회');
      expect(legalNotice).toContain('개인정보');
      expect(legalNotice).toContain('쿠키');
      expect(legalNotice).toContain('소비자분쟁조정위원회');
    });
  });

  describe('validateBusinessInfo', () => {
    it('유효한 사업자 정보를 검증해야 함', () => {
      const validation = validateBusinessInfo(mockBusinessInfo);

      expect(validation.isValid).toBe(true);
      expect(validation.errors).toHaveLength(0);
    });

    it('필수 필드 누락 시 오류를 반환해야 함', () => {
      const validation = validateBusinessInfo({
        companyName: '',
        businessNumber: '',
      });

      expect(validation.isValid).toBe(false);
      expect(validation.errors).toContain('상호명은 필수입니다');
      expect(validation.errors).toContain('사업자등록번호는 필수입니다');
    });

    it('권장 필드 누락 시 경고를 반환해야 함', () => {
      const validation = validateBusinessInfo({
        companyName: '테스트 회사',
        businessNumber: '123-45-67890',
      });

      expect(validation.isValid).toBe(true);
      expect(validation.warnings).toContain('대표자명을 입력하는 것을 권장합니다');
      expect(validation.warnings).toContain('사업장 주소를 입력하는 것을 권장합니다');
    });
  });

  describe('formatBusinessNumber', () => {
    it('사업자등록번호를 올바른 형식으로 포맷팅해야 함', () => {
      expect(formatBusinessNumber('1234567890')).toBe('123-45-67890');
      expect(formatBusinessNumber('123-45-67890')).toBe('123-45-67890');
      expect(formatBusinessNumber('123456789')).toBe('123456789'); // 잘못된 길이는 그대로 반환
    });
  });

  describe('formatPhoneNumber', () => {
    it('전화번호를 올바른 형식으로 포맷팅해야 함', () => {
      expect(formatPhoneNumber('0212345678')).toBe('02-1234-5678');
      expect(formatPhoneNumber('01012345678')).toBe('010-1234-5678');
      expect(formatPhoneNumber('02-1234-5678')).toBe('02-1234-5678');
    });
  });
});