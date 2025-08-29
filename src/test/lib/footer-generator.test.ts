import { describe, it, expect } from 'vitest';
import {
  generateFooterTemplate,
  generateLegalNotice,
  formatBusinessNumber,
  formatPhoneNumber,
  updateFooterSectionData,
  validateBusinessInfo,
  normalizeSocialLinks,
} from '@/lib/footer-generator';

describe('Footer Generator', () => {
  const mockBusinessInfo = {
    companyName: '테스트 회사',
    businessNumber: '1234567890',
    address: '서울시 강남구 테헤란로 123',
    detailAddress: '4층',
    phone: '02-1234-5678',
    ecommerceNumber: '2023-서울강남-1234',
    ceoName: '홍길동',
  };

  const mockSiteData = {
    name: '테스트 쇼핑몰',
    brief: '최고의 상품을 제공하는 온라인 쇼핑몰',
    businessInfo: mockBusinessInfo,
  };

  describe('generateFooterTemplate', () => {
    it('should generate basic footer template', () => {
      const template = generateFooterTemplate(mockSiteData);

      expect(template.companyName).toBe(mockBusinessInfo.companyName);
      expect(template.description).toBe(mockSiteData.brief);
      expect(template.showBusinessInfo).toBe(true);
      expect(template.showLegalNotices).toBe(true);
      expect(template.businessInfo).toEqual(mockBusinessInfo);
    });

    it('should generate minimal footer style', () => {
      const template = generateFooterTemplate(mockSiteData, {
        footerStyle: 'minimal',
      });

      expect(template.links).toHaveLength(2);
      expect(template.links[0].title).toBe('이용약관');
      expect(template.links[1].title).toBe('개인정보처리방침');
    });

    it('should generate standard footer style', () => {
      const template = generateFooterTemplate(mockSiteData, {
        footerStyle: 'standard',
      });

      expect(template.links).toHaveLength(6);
      expect(template.links.some(link => link.title === '회사소개')).toBe(true);
      expect(template.links.some(link => link.title === '고객센터')).toBe(true);
    });

    it('should generate comprehensive footer style', () => {
      const template = generateFooterTemplate(mockSiteData, {
        footerStyle: 'comprehensive',
      });

      expect(template.links).toHaveLength(10);
      expect(template.links.some(link => link.title === 'FAQ')).toBe(true);
      expect(template.links.some(link => link.title === '사이트맵')).toBe(true);
    });

    it('should include custom links', () => {
      const customLinks = [
        { title: '커스텀 링크', url: '/custom' },
      ];

      const template = generateFooterTemplate(mockSiteData, {
        customLinks,
      });

      expect(template.links.some(link => link.title === '커스텀 링크')).toBe(true);
    });

    it('should include social links', () => {
      const socialLinks = [
        { platform: 'facebook', url: 'https://facebook.com/test' },
        { platform: 'instagram', url: 'https://instagram.com/test' },
      ];

      const template = generateFooterTemplate(mockSiteData, {
        socialLinks,
      });

      expect(template.socialLinks).toEqual(socialLinks);
    });

    it('should handle missing business info', () => {
      const siteWithoutBusinessInfo = {
        name: '테스트 사이트',
        brief: '테스트 설명',
      };

      const template = generateFooterTemplate(siteWithoutBusinessInfo);

      expect(template.companyName).toBe('테스트 사이트');
      expect(template.showBusinessInfo).toBe(false);
    });
  });

  describe('generateLegalNotice', () => {
    it('should generate legal notice for direct sales', () => {
      const notice = generateLegalNotice(mockBusinessInfo, 'direct_sales');

      expect(notice).toContain('통신판매업자로서');
      expect(notice).toContain('홍길동');
      expect(notice).toContain('123-45-67890');
      expect(notice).toContain('2023-서울강남-1234');
      expect(notice).toContain('서울시 강남구 테헤란로 123');
    });

    it('should generate legal notice for marketplace', () => {
      const notice = generateLegalNotice(mockBusinessInfo, 'marketplace');

      expect(notice).toContain('통신판매중개자로서');
      expect(notice).toContain('개별 판매자가 등록한 것으로');
    });

    it('should generate legal notice for service', () => {
      const notice = generateLegalNotice(mockBusinessInfo, 'service');

      expect(notice).toContain('관련 법령에 따라 제공됩니다');
      expect(notice).not.toContain('청약철회');
    });

    it('should use custom text when provided', () => {
      const customText = '커스텀 법적 고지사항입니다.';
      const notice = generateLegalNotice(mockBusinessInfo, 'direct_sales', {
        customText,
      });

      expect(notice).toBe(customText);
    });

    it('should handle missing business info', () => {
      const notice = generateLegalNotice(undefined, 'direct_sales');

      expect(notice).toContain('본 사이트');
      expect(notice).toContain('관리자');
    });

    it('should include consumer protection clauses', () => {
      const notice = generateLegalNotice(mockBusinessInfo, 'direct_sales', {
        includeConsumerProtection: true,
      });

      expect(notice).toContain('미성년자가 결제하는 경우');
      expect(notice).toContain('청약철회가 가능합니다');
      expect(notice).toContain('소비자분쟁조정위원회');
    });

    it('should exclude optional sections when requested', () => {
      const notice = generateLegalNotice(mockBusinessInfo, 'direct_sales', {
        includeHostingInfo: false,
        includeCustomerService: false,
        includeCopyright: false,
      });

      expect(notice).not.toContain('호스팅 서비스 제공');
      expect(notice).not.toContain('고객센터');
      expect(notice).not.toContain('저작권법의 보호');
    });
  });

  describe('formatBusinessNumber', () => {
    it('should format 10-digit business number', () => {
      const formatted = formatBusinessNumber('1234567890');
      expect(formatted).toBe('123-45-67890');
    });

    it('should handle already formatted number', () => {
      const formatted = formatBusinessNumber('123-45-67890');
      expect(formatted).toBe('123-45-67890');
    });

    it('should handle invalid length', () => {
      const formatted = formatBusinessNumber('12345');
      expect(formatted).toBe('12345');
    });

    it('should handle non-numeric characters', () => {
      const formatted = formatBusinessNumber('123abc4567890');
      expect(formatted).toBe('123-45-67890');
    });
  });

  describe('formatPhoneNumber', () => {
    it('should format 10-digit phone number', () => {
      const formatted = formatPhoneNumber('0212345678');
      expect(formatted).toBe('02-1234-5678');
    });

    it('should format 11-digit phone number', () => {
      const formatted = formatPhoneNumber('01012345678');
      expect(formatted).toBe('010-1234-5678');
    });

    it('should handle already formatted number', () => {
      const formatted = formatPhoneNumber('02-1234-5678');
      expect(formatted).toBe('02-1234-5678');
    });

    it('should handle invalid length', () => {
      const formatted = formatPhoneNumber('123');
      expect(formatted).toBe('123');
    });
  });

  describe('updateFooterSectionData', () => {
    const currentFooterData = {
      companyName: '기존 회사',
      links: [
        { title: '기존 링크', url: '/existing' },
      ],
      customStyling: {
        backgroundColor: '#000000',
      },
    };

    it('should update footer data with business info', () => {
      const updatedData = updateFooterSectionData(
        currentFooterData,
        mockBusinessInfo
      );

      expect(updatedData.companyName).toBe(mockBusinessInfo.companyName);
      expect(updatedData.businessInfo).toEqual(mockBusinessInfo);
      expect(updatedData.showBusinessInfo).toBe(true);
      expect(updatedData.showLegalNotices).toBe(true);
    });

    it('should preserve custom links when requested', () => {
      const updatedData = updateFooterSectionData(
        currentFooterData,
        mockBusinessInfo,
        { preserveCustomLinks: true }
      );

      expect(updatedData.links.some((link: any) => link.title === '기존 링크')).toBe(true);
    });

    it('should preserve custom styling when requested', () => {
      const updatedData = updateFooterSectionData(
        currentFooterData,
        mockBusinessInfo,
        { preserveCustomStyling: true }
      );

      expect(updatedData.customStyling).toEqual(currentFooterData.customStyling);
    });

    it('should update legal notice when requested', () => {
      const updatedData = updateFooterSectionData(
        currentFooterData,
        mockBusinessInfo,
        { updateLegalNotice: true }
      );

      expect(updatedData.customLegalText).toBeDefined();
      expect(updatedData.customLegalText).toContain(mockBusinessInfo.companyName);
    });
  });

  describe('validateBusinessInfo', () => {
    it('should validate complete business info', () => {
      const validation = validateBusinessInfo(mockBusinessInfo);

      expect(validation.isValid).toBe(true);
      expect(validation.errors).toHaveLength(0);
    });

    it('should require company name', () => {
      const incompleteInfo = { ...mockBusinessInfo };
      delete incompleteInfo.companyName;

      const validation = validateBusinessInfo(incompleteInfo);

      expect(validation.isValid).toBe(false);
      expect(validation.errors).toContain('상호명은 필수입니다');
    });

    it('should require business number', () => {
      const incompleteInfo = { ...mockBusinessInfo };
      delete incompleteInfo.businessNumber;

      const validation = validateBusinessInfo(incompleteInfo);

      expect(validation.isValid).toBe(false);
      expect(validation.errors).toContain('사업자등록번호는 필수입니다');
    });

    it('should validate business number format', () => {
      const invalidInfo = {
        ...mockBusinessInfo,
        businessNumber: '1111111111', // 모든 자리수가 같음
      };

      const validation = validateBusinessInfo(invalidInfo);

      expect(validation.isValid).toBe(false);
      expect(validation.errors).toContain('유효하지 않은 사업자등록번호입니다');
    });

    it('should provide warnings for missing optional fields', () => {
      const minimalInfo = {
        companyName: '테스트 회사',
        businessNumber: '1234567890',
      };

      const validation = validateBusinessInfo(minimalInfo);

      expect(validation.isValid).toBe(true);
      expect(validation.warnings).toContain('대표자명을 입력하는 것을 권장합니다');
      expect(validation.warnings).toContain('사업장 주소를 입력하는 것을 권장합니다');
    });
  });

  describe('normalizeSocialLinks', () => {
    it('should normalize social media URLs', () => {
      const socialLinks = [
        { platform: 'Facebook', url: 'facebook.com/test' },
        { platform: 'Instagram', url: 'https://instagram.com/test' },
      ];

      const normalized = normalizeSocialLinks(socialLinks);

      expect(normalized[0].platform).toBe('facebook');
      expect(normalized[0].url).toBe('https://facebook.com/test');
      expect(normalized[1].platform).toBe('instagram');
      expect(normalized[1].url).toBe('https://instagram.com/test');
    });

    it('should handle empty array', () => {
      const normalized = normalizeSocialLinks([]);
      expect(normalized).toEqual([]);
    });

    it('should not modify already valid URLs', () => {
      const socialLinks = [
        { platform: 'twitter', url: 'https://twitter.com/test' },
      ];

      const normalized = normalizeSocialLinks(socialLinks);

      expect(normalized[0].url).toBe('https://twitter.com/test');
    });
  });

  describe('Edge Cases', () => {
    it('should handle empty business info', () => {
      const template = generateFooterTemplate({
        name: '테스트 사이트',
        brief: '테스트 설명',
        businessInfo: {},
      }, {
        includeBusinessInfo: false,
      });

      expect(template.companyName).toBe('테스트 사이트');
      expect(template.showBusinessInfo).toBe(false);
    });

    it('should handle very long company name', () => {
      const longName = 'A'.repeat(200);
      const businessInfo = {
        ...mockBusinessInfo,
        companyName: longName,
      };

      const template = generateFooterTemplate({
        name: '테스트 사이트',
        businessInfo,
      });

      expect(template.companyName).toBe(longName);
    });

    it('should handle special characters in business info', () => {
      const specialBusinessInfo = {
        companyName: '테스트 & 회사 <script>',
        businessNumber: '123-45-67890',
        address: '서울시 "강남구" 테헤란로',
      };

      const notice = generateLegalNotice(specialBusinessInfo);

      expect(notice).toContain('테스트 & 회사 <script>');
      expect(notice).toContain('서울시 "강남구" 테헤란로');
    });

    it('should handle malformed phone numbers', () => {
      const malformedNumbers = [
        '02)1234-5678',
        '02.1234.5678',
        '02 1234 5678',
        '(02)1234-5678',
      ];

      malformedNumbers.forEach(number => {
        const formatted = formatPhoneNumber(number);
        expect(formatted).toBeDefined();
      });
    });

    it('should handle invalid business registration numbers', () => {
      const invalidNumbers = [
        '0000000000', // 모든 자리수가 0
        '1111111111', // 모든 자리수가 같음
        '123456789',  // 9자리
        '12345678901', // 11자리
      ];

      invalidNumbers.forEach(number => {
        const validation = validateBusinessInfo({
          companyName: '테스트',
          businessNumber: number,
        });
        
        if (number.length === 10 && !/^(\d)\1{9}$/.test(number)) {
          // 길이는 맞지만 체크섬이 틀릴 수 있음
          expect(validation.isValid).toBe(false);
        } else {
          expect(validation.isValid).toBe(false);
        }
      });
    });
  });
});