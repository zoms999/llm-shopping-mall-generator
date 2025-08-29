import { describe, it, expect } from 'vitest';
import { 
  generateSiteMetadata, 
  generateProductMetadata,
  generateCategoryMetadata,
  generateStructuredData,
  generateSocialMetaTags,
  generateComprehensiveMetadata,
  generateKeywordsFromSite,
  validateAndOptimizeMetadata,
  type SiteMetaData 
} from '@/lib/meta-generator';

describe('Meta Generator', () => {
  const mockSiteData: SiteMetaData = {
    id: 'site-1',
    name: '테스트 쇼핑몰',
    brief: '최고의 상품을 제공하는 온라인 쇼핑몰입니다',
    slug: 'test-shop',
    settings: {
      faviconUrl: 'https://example.com/favicon.ico',
      ogImageUrl: 'https://example.com/og-image.jpg',
      businessInfo: {
        businessName: '테스트 상사',
        businessNumber: '123-45-67890',
        address: '서울시 강남구',
        phone: '02-1234-5678',
      },
    },
    pages: [
      {
        title: '홈페이지',
        path: '/',
        sections: [
          {
            type: 'HERO',
            data: {
              headline: '최고의 상품 할인 이벤트',
            },
          },
        ],
      },
    ],
    products: [
      {
        title: '테스트 상품 1',
        price: 50000,
        imageUrl: 'https://example.com/product1.jpg',
        category: '전자제품',
      },
      {
        title: '테스트 상품 2',
        price: 30000,
        category: '의류',
      },
    ],
  };

  describe('generateSiteMetadata', () => {
    it('should generate basic metadata correctly', () => {
      const metadata = generateSiteMetadata(mockSiteData);

      expect(metadata.title).toBe('테스트 쇼핑몰');
      expect(metadata.description).toBe('최고의 상품을 제공하는 온라인 쇼핑몰입니다');
      expect(metadata.keywords).toContain('테스트 쇼핑몰');
      expect(metadata.keywords).toContain('온라인쇼핑');
    });

    it('should generate Open Graph metadata', () => {
      const metadata = generateSiteMetadata(mockSiteData, {
        canonicalUrl: 'https://example.com/site/test-shop',
      });

      expect(metadata.openGraph?.title).toBe('테스트 쇼핑몰');
      expect(metadata.openGraph?.description).toBe('최고의 상품을 제공하는 온라인 쇼핑몰입니다');
      expect(metadata.openGraph?.url).toBe('https://example.com/site/test-shop');
      expect(metadata.openGraph?.locale).toBe('ko_KR');
      expect(metadata.openGraph?.images).toHaveLength(1);
      expect(metadata.openGraph?.images?.[0].url).toBe('https://example.com/og-image.jpg');
    });

    it('should generate Twitter metadata', () => {
      const metadata = generateSiteMetadata(mockSiteData, {
        socialMedia: {
          twitterHandle: '@testshop',
        },
      });

      expect(metadata.twitter?.card).toBe('summary_large_image');
      expect(metadata.twitter?.title).toBe('테스트 쇼핑몰');
      expect(metadata.twitter?.site).toBe('@testshop');
      expect(metadata.twitter?.images).toContain('https://example.com/og-image.jpg');
    });

    it('should include favicon in icons', () => {
      const metadata = generateSiteMetadata(mockSiteData);

      expect(metadata.icons?.icon).toBe('https://example.com/favicon.ico');
      expect(metadata.icons?.shortcut).toBe('https://example.com/favicon.ico');
      expect(metadata.icons?.apple).toBe('https://example.com/favicon.ico');
    });

    it('should include business information in other meta tags', () => {
      const metadata = generateSiteMetadata(mockSiteData);

      expect(metadata.other?.['business-name']).toBe('테스트 상사');
      expect(metadata.other?.['business-number']).toBe('123-45-67890');
      expect(metadata.other?.['business-address']).toBe('서울시 강남구');
      expect(metadata.other?.['business-phone']).toBe('02-1234-5678');
    });

    it('should generate keywords from site data', () => {
      const metadata = generateSiteMetadata(mockSiteData);

      expect(metadata.keywords).toContain('테스트 쇼핑몰');
      expect(metadata.keywords).toContain('전자제품');
      expect(metadata.keywords).toContain('의류');
      expect(metadata.keywords).toContain('최고의');
      expect(metadata.keywords).toContain('온라인쇼핑');
    });

    it('should handle missing settings gracefully', () => {
      const siteDataWithoutSettings = {
        ...mockSiteData,
        settings: undefined,
      };

      const metadata = generateSiteMetadata(siteDataWithoutSettings);

      expect(metadata.title).toBe('테스트 쇼핑몰');
      expect(metadata.description).toBe('최고의 상품을 제공하는 온라인 쇼핑몰입니다');
      expect(metadata.icons).toBeUndefined();
      expect(metadata.openGraph?.images).toBeUndefined();
    });
  });

  describe('generateProductMetadata', () => {
    const productData = {
      title: '프리미엄 노트북',
      description: '고성능 프로세서와 대용량 메모리를 탑재한 프리미엄 노트북',
      price: 1500000,
      imageUrl: 'https://example.com/laptop.jpg',
      category: '전자제품',
    };

    it('should generate product-specific metadata', () => {
      const metadata = generateProductMetadata(mockSiteData, productData);

      expect(metadata.title).toBe('프리미엄 노트북 - 테스트 쇼핑몰');
      expect(metadata.description).toBe('고성능 프로세서와 대용량 메모리를 탑재한 프리미엄 노트북');
      expect(metadata.openGraph?.type).toBe('product');
      expect(metadata.openGraph?.images?.[0].url).toBe('https://example.com/laptop.jpg');
    });

    it('should include product price in meta tags', () => {
      const metadata = generateProductMetadata(mockSiteData, productData);

      expect(metadata.other?.['product:price:amount']).toBe('1500000');
      expect(metadata.other?.['product:price:currency']).toBe('KRW');
      expect(metadata.other?.['product:category']).toBe('전자제품');
    });

    it('should fallback to site image if product image is not available', () => {
      const productWithoutImage = {
        ...productData,
        imageUrl: undefined,
      };

      const metadata = generateProductMetadata(mockSiteData, productWithoutImage);

      expect(metadata.openGraph?.images?.[0].url).toBe('https://example.com/og-image.jpg');
    });

    it('should generate description if not provided', () => {
      const productWithoutDescription = {
        title: '테스트 상품',
        price: 50000,
        category: '기타',
      };

      const metadata = generateProductMetadata(mockSiteData, productWithoutDescription);

      expect(metadata.description).toContain('테스트 상품');
      expect(metadata.description).toContain('50,000원');
      expect(metadata.description).toContain('최고의 상품을 제공하는 온라인 쇼핑몰입니다');
    });
  });

  describe('generateStructuredData', () => {
    it('should generate basic website structured data', () => {
      const structuredData = generateStructuredData(mockSiteData, {
        canonicalUrl: 'https://example.com/site/test-shop',
      });

      expect(structuredData['@context']).toBe('https://schema.org');
      expect(structuredData['@type']).toContain('WebSite');
      expect(structuredData.name).toBe('테스트 쇼핑몰');
      expect(structuredData.description).toBe('최고의 상품을 제공하는 온라인 쇼핑몰입니다');
      expect(structuredData.url).toBe('https://example.com/site/test-shop');
    });

    it('should include store type when products exist', () => {
      const structuredData = generateStructuredData(mockSiteData);

      expect(structuredData['@type']).toContain('Store');
      expect(structuredData.hasOfferCatalog).toBeDefined();
      expect(structuredData.hasOfferCatalog.itemListElement).toHaveLength(2);
    });

    it('should include organization data when business info exists', () => {
      const structuredData = generateStructuredData(mockSiteData, {
        businessInfo: mockSiteData.settings?.businessInfo,
      });

      expect(structuredData.publisher).toBeDefined();
      expect(structuredData.publisher['@type']).toBe('Organization');
      expect(structuredData.publisher.name).toBe('테스트 상사');
      expect(structuredData.publisher.telephone).toBe('02-1234-5678');
    });

    it('should handle site without products', () => {
      const siteWithoutProducts = {
        ...mockSiteData,
        products: [],
      };

      const structuredData = generateStructuredData(siteWithoutProducts);

      expect(structuredData['@type']).toBe('WebSite');
      expect(structuredData.hasOfferCatalog).toBeUndefined();
    });
  });

  describe('generateSocialMetaTags', () => {
    it('should generate social media meta tags', () => {
      const socialTags = generateSocialMetaTags(mockSiteData, {
        pageTitle: '특별 할인 이벤트',
        pageDescription: '지금 바로 확인하세요!',
        pageImage: 'https://example.com/event.jpg',
        pageUrl: 'https://example.com/site/test-shop/event',
      });

      expect(socialTags['og:title']).toBe('특별 할인 이벤트');
      expect(socialTags['og:description']).toBe('지금 바로 확인하세요!');
      expect(socialTags['og:image']).toBe('https://example.com/event.jpg');
      expect(socialTags['og:url']).toBe('https://example.com/site/test-shop/event');
      expect(socialTags['og:site_name']).toBe('테스트 쇼핑몰');
      expect(socialTags['og:locale']).toBe('ko_KR');
    });

    it('should include Twitter card tags', () => {
      const socialTags = generateSocialMetaTags(mockSiteData);

      expect(socialTags['twitter:card']).toBe('summary_large_image');
      expect(socialTags['twitter:title']).toBe('테스트 쇼핑몰');
      expect(socialTags['twitter:description']).toBe('최고의 상품을 제공하는 온라인 쇼핑몰입니다');
    });

    it('should include Korean platform tags', () => {
      const socialTags = generateSocialMetaTags(mockSiteData);

      expect(socialTags['kakao:title']).toBe('테스트 쇼핑몰');
      expect(socialTags['naver:title']).toBe('테스트 쇼핑몰');
    });

    it('should use default values when options not provided', () => {
      const socialTags = generateSocialMetaTags(mockSiteData);

      expect(socialTags['og:title']).toBe('테스트 쇼핑몰');
      expect(socialTags['og:description']).toBe('최고의 상품을 제공하는 온라인 쇼핑몰입니다');
      expect(socialTags['og:image']).toBe('https://example.com/og-image.jpg');
    });
  });

  describe('Edge Cases', () => {
    it('should handle empty site data', () => {
      const emptySiteData: SiteMetaData = {
        id: 'empty-site',
        name: '',
        brief: '',
        slug: 'empty',
      };

      const metadata = generateSiteMetadata(emptySiteData);

      expect(metadata.title).toBe('');
      expect(metadata.description).toBe('');
      expect(metadata.keywords).toContain('온라인쇼핑');
    });

    it('should handle very long titles and descriptions', () => {
      const longSiteData: SiteMetaData = {
        id: 'long-site',
        name: 'A'.repeat(100),
        brief: 'B'.repeat(200),
        slug: 'long',
      };

      const metadata = generateSiteMetadata(longSiteData);

      expect(metadata.title).toBe('A'.repeat(100));
      expect(metadata.description).toBe('B'.repeat(200));
    });

    it('should handle special characters in site data', () => {
      const specialSiteData: SiteMetaData = {
        id: 'special-site',
        name: '테스트 & 쇼핑몰 <script>',
        brief: '특수문자 "포함" 설명',
        slug: 'special',
      };

      const metadata = generateSiteMetadata(specialSiteData);

      expect(metadata.title).toBe('테스트 & 쇼핑몰 <script>');
      expect(metadata.description).toBe('특수문자 "포함" 설명');
    });
  });

  describe('generateCategoryMetadata', () => {
    const categoryData = {
      name: '전자제품',
      description: '최신 전자제품을 만나보세요',
      productCount: 15,
      imageUrl: 'https://example.com/category-electronics.jpg',
    };

    it('should generate category-specific metadata', () => {
      const metadata = generateCategoryMetadata(mockSiteData, categoryData);

      expect(metadata.title).toBe('전자제품 - 테스트 쇼핑몰');
      expect(metadata.description).toBe('최신 전자제품을 만나보세요');
      expect(metadata.openGraph?.type).toBe('website');
      expect(metadata.openGraph?.images?.[0].url).toBe('https://example.com/category-electronics.jpg');
    });

    it('should generate description if not provided', () => {
      const categoryWithoutDescription = {
        name: '의류',
        productCount: 8,
      };

      const metadata = generateCategoryMetadata(mockSiteData, categoryWithoutDescription);

      expect(metadata.description).toContain('의류 카테고리의 8개 상품을 만나보세요');
    });

    it('should include category meta tags', () => {
      const metadata = generateCategoryMetadata(mockSiteData, categoryData);

      expect(metadata.other?.['category:name']).toBe('전자제품');
      expect(metadata.other?.['category:product-count']).toBe('15');
    });
  });

  describe('generateKeywordsFromSite', () => {
    it('should extract keywords from site data', () => {
      const keywords = generateKeywordsFromSite(mockSiteData);

      expect(keywords).toContain('테스트 쇼핑몰');
      expect(keywords).toContain('전자제품');
      expect(keywords).toContain('의류');
      expect(keywords).toContain('최고의');
      expect(keywords).toContain('온라인쇼핑');
      expect(keywords).toContain('쇼핑몰');
      expect(keywords).toContain('온라인스토어');
    });

    it('should limit keywords to 20 items', () => {
      const keywords = generateKeywordsFromSite(mockSiteData);

      expect(keywords.length).toBeLessThanOrEqual(20);
    });

    it('should remove duplicates', () => {
      const keywords = generateKeywordsFromSite(mockSiteData);
      const uniqueKeywords = [...new Set(keywords)];

      expect(keywords.length).toBe(uniqueKeywords.length);
    });
  });

  describe('generateComprehensiveMetadata', () => {
    it('should generate comprehensive metadata for home page', () => {
      const metadata = generateComprehensiveMetadata(mockSiteData, 'home', null, {
        canonicalUrl: 'https://example.com/site/test-shop',
        language: 'ko',
        searchEngineOptions: {
          googleSiteVerification: 'google-verification-code',
        },
      });

      expect(metadata.title).toBe('테스트 쇼핑몰');
      expect(metadata.other?.['google-site-verification']).toBe('google-verification-code');
      expect(metadata.other?.['og:locale']).toBe('ko_KR');
    });

    it('should generate comprehensive metadata for product page', () => {
      const productData = {
        title: '테스트 상품',
        price: 50000,
        category: '전자제품',
      };

      const metadata = generateComprehensiveMetadata(mockSiteData, 'product', productData);

      expect(metadata.title).toBe('테스트 상품 - 테스트 쇼핑몰');
      expect(metadata.openGraph?.type).toBe('product');
    });

    it('should include ecommerce-specific meta tags', () => {
      const metadata = generateComprehensiveMetadata(mockSiteData, 'home', null, {
        ecommerceOptions: {
          currency: 'KRW',
          paymentMethods: ['신용카드', '계좌이체'],
        },
      });

      expect(metadata.other?.['product:currency']).toBe('KRW');
      expect(metadata.other?.['product:payment-methods']).toBe('신용카드, 계좌이체');
    });
  });

  describe('validateAndOptimizeMetadata', () => {
    it('should validate title length', () => {
      const metadata = generateSiteMetadata({
        ...mockSiteData,
        name: 'A'.repeat(70), // 너무 긴 제목
      });

      const validation = validateAndOptimizeMetadata(metadata);

      expect(validation.suggestions.some(s => s.message.includes('제목이 너무 깁니다'))).toBe(true);
    });

    it('should validate description length', () => {
      const metadata = generateSiteMetadata({
        ...mockSiteData,
        brief: 'A'.repeat(170), // 너무 긴 설명
      });

      const validation = validateAndOptimizeMetadata(metadata);

      expect(validation.suggestions.some(s => s.message.includes('설명이 너무 깁니다'))).toBe(true);
    });

    it('should check for missing OG image', () => {
      const metadata = generateSiteMetadata({
        ...mockSiteData,
        settings: {
          ...mockSiteData.settings,
          ogImageUrl: undefined,
        },
      });

      const validation = validateAndOptimizeMetadata(metadata);

      expect(validation.suggestions.some(s => s.message.includes('Open Graph 이미지가 설정되지 않았습니다'))).toBe(true);
    });

    it('should return valid for good metadata', () => {
      const metadata = generateSiteMetadata(mockSiteData);
      const validation = validateAndOptimizeMetadata(metadata);

      expect(validation.isValid).toBe(true);
    });
  });
});