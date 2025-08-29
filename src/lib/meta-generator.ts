import { Metadata } from 'next';

export interface SiteMetaData {
  id: string;
  name: string;
  brief: string;
  slug: string;
  settings?: {
    faviconUrl?: string;
    ogImageUrl?: string;
    businessInfo?: any;
  };
  pages?: Array<{
    title: string;
    path: string;
    sections?: Array<{
      type: string;
      data: any;
    }>;
  }>;
  products?: Array<{
    title: string;
    price: number;
    imageUrl?: string;
    category?: string;
  }>;
}

export interface MetaGeneratorOptions {
  siteName?: string;
  siteDescription?: string;
  ogImageUrl?: string;
  faviconUrl?: string;
  canonicalUrl?: string;
  keywords?: string[];
  author?: string;
  businessInfo?: {
    businessName?: string;
    businessNumber?: string;
    address?: string;
    phone?: string;
  };
  socialMedia?: {
    twitterHandle?: string;
    facebookAppId?: string;
  };
}

/**
 * 사이트별 동적 메타 태그 생성
 */
export function generateSiteMetadata(
  siteData: SiteMetaData,
  options: MetaGeneratorOptions = {}
): Metadata {
  const {
    siteName = siteData.name,
    siteDescription = siteData.brief,
    ogImageUrl = siteData.settings?.ogImageUrl,
    faviconUrl = siteData.settings?.faviconUrl,
    canonicalUrl,
    keywords = [],
    author,
    businessInfo = siteData.settings?.businessInfo,
    socialMedia = {},
  } = options;

  // 기본 키워드 생성
  const defaultKeywords = generateKeywordsFromSite(siteData);
  const allKeywords = [...defaultKeywords, ...keywords];

  // 기본 메타데이터
  const metadata: Metadata = {
    title: siteName,
    description: siteDescription,
    keywords: allKeywords.join(', '),
    authors: author ? [{ name: author }] : undefined,
    
    // 기본 메타 태그
    other: {
      'theme-color': '#ffffff',
      'color-scheme': 'light',
      'format-detection': 'telephone=no',
    },

    // Open Graph 메타 태그
    openGraph: {
      type: 'website',
      title: siteName,
      description: siteDescription,
      siteName: siteName,
      locale: 'ko_KR',
      url: canonicalUrl,
      images: ogImageUrl ? [
        {
          url: ogImageUrl,
          width: 1200,
          height: 630,
          alt: `${siteName} - ${siteDescription}`,
          type: 'image/jpeg',
        }
      ] : undefined,
    },

    // Twitter 카드 메타 태그
    twitter: {
      card: 'summary_large_image',
      title: siteName,
      description: siteDescription,
      images: ogImageUrl ? [ogImageUrl] : undefined,
      site: socialMedia.twitterHandle,
      creator: socialMedia.twitterHandle,
    },

    // 파비콘 및 아이콘
    icons: faviconUrl ? {
      icon: faviconUrl,
      shortcut: faviconUrl,
      apple: faviconUrl,
    } : undefined,

    // 정규 URL
    alternates: canonicalUrl ? {
      canonical: canonicalUrl,
    } : undefined,

    // 로봇 메타 태그
    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
        'max-video-preview': -1,
        'max-image-preview': 'large',
        'max-snippet': -1,
      },
    },

    // 추가 메타 태그
    verification: process.env.GOOGLE_SITE_VERIFICATION ? {
      google: process.env.GOOGLE_SITE_VERIFICATION,
      ...(process.env.NAVER_SITE_VERIFICATION && {
        other: {
          'naver-site-verification': process.env.NAVER_SITE_VERIFICATION,
        }
      })
    } : undefined,
  };

  // 비즈니스 정보가 있는 경우 추가 메타 태그
  if (businessInfo) {
    const businessMeta: Record<string, string> = {};
    if (businessInfo.businessName) businessMeta['business-name'] = businessInfo.businessName;
    if (businessInfo.businessNumber) businessMeta['business-number'] = businessInfo.businessNumber;
    if (businessInfo.address) businessMeta['business-address'] = businessInfo.address;
    if (businessInfo.phone) businessMeta['business-phone'] = businessInfo.phone;
    
    metadata.other = {
      ...metadata.other,
      ...businessMeta,
    };
  }

  // Facebook App ID 추가
  if (socialMedia.facebookAppId) {
    const currentOther = metadata.other || {};
    const filteredOther: Record<string, string | number | (string | number)[]> = {};
    
    // undefined 값들을 필터링
    Object.entries(currentOther).forEach(([key, value]) => {
      if (value !== undefined && value !== null) {
        filteredOther[key] = value;
      }
    });
    
    metadata.other = {
      ...filteredOther,
      'fb:app_id': socialMedia.facebookAppId,
    };
  }

  return metadata;
}

/**
 * 상품 페이지용 메타 태그 생성
 */
export function generateProductMetadata(
  siteData: SiteMetaData,
  productData: {
    title: string;
    description?: string;
    price: number;
    imageUrl?: string;
    category?: string;
    brand?: string;
    availability?: 'InStock' | 'OutOfStock' | 'PreOrder';
    condition?: 'New' | 'Used' | 'Refurbished';
  },
  options: MetaGeneratorOptions = {}
): Metadata {
  const baseMetadata = generateSiteMetadata(siteData, options);
  
  const productTitle = `${productData.title} - ${siteData.name}`;
  const productDescription = productData.description || 
    `${productData.title} - ${productData.price.toLocaleString()}원. ${siteData.brief}`;

  return {
    ...baseMetadata,
    title: productTitle,
    description: productDescription,
    
    openGraph: {
      ...baseMetadata.openGraph,
      type: 'website',
      title: productTitle,
      description: productDescription,
      images: productData.imageUrl ? [
        {
          url: productData.imageUrl,
          width: 800,
          height: 600,
          alt: productData.title,
        }
      ] : baseMetadata.openGraph?.images,
    },

    twitter: {
      ...baseMetadata.twitter,
      title: productTitle,
      description: productDescription,
      images: productData.imageUrl ? [productData.imageUrl] : baseMetadata.twitter?.images,
    },

    // 상품 관련 구조화된 데이터
    other: (() => {
      const currentOther = baseMetadata.other || {};
      const filteredOther: Record<string, string | number | (string | number)[]> = {};
      
      // undefined 값들을 필터링
      Object.entries(currentOther).forEach(([key, value]) => {
        if (value !== undefined && value !== null) {
          filteredOther[key] = value;
        }
      });
      
      return {
        ...filteredOther,
        'product:price:amount': productData.price.toString(),
        'product:price:currency': 'KRW',
        'product:category': productData.category || '',
        'product:brand': productData.brand || siteData.name,
        'product:availability': productData.availability || 'InStock',
        'product:condition': productData.condition || 'New',
        // 추가 상품 메타 태그
        'og:price:amount': productData.price.toString(),
        'og:price:currency': 'KRW',
      };
    })(),
  };
}

/**
 * 카테고리 페이지용 메타 태그 생성
 */
export function generateCategoryMetadata(
  siteData: SiteMetaData,
  categoryData: {
    name: string;
    description?: string;
    productCount: number;
    imageUrl?: string;
  },
  options: MetaGeneratorOptions = {}
): Metadata {
  const baseMetadata = generateSiteMetadata(siteData, options);
  
  const categoryTitle = `${categoryData.name} - ${siteData.name}`;
  const categoryDescription = categoryData.description || 
    `${categoryData.name} 카테고리의 ${categoryData.productCount}개 상품을 만나보세요. ${siteData.brief}`;

  return {
    ...baseMetadata,
    title: categoryTitle,
    description: categoryDescription,
    
    openGraph: {
      ...baseMetadata.openGraph,
      type: 'website',
      title: categoryTitle,
      description: categoryDescription,
      images: categoryData.imageUrl ? [
        {
          url: categoryData.imageUrl,
          width: 1200,
          height: 630,
          alt: `${categoryData.name} 카테고리`,
        }
      ] : baseMetadata.openGraph?.images,
    },

    twitter: {
      ...baseMetadata.twitter,
      title: categoryTitle,
      description: categoryDescription,
      images: categoryData.imageUrl ? [categoryData.imageUrl] : baseMetadata.twitter?.images,
    },

    other: (() => {
      const currentOther = baseMetadata.other || {};
      const filteredOther: Record<string, string | number | (string | number)[]> = {};
      
      // undefined 값들을 필터링
      Object.entries(currentOther).forEach(([key, value]) => {
        if (value !== undefined && value !== null) {
          filteredOther[key] = value;
        }
      });
      
      return {
        ...filteredOther,
        'category:name': categoryData.name,
        'category:product-count': categoryData.productCount.toString(),
      };
    })(),
  };
}

/**
 * 사이트 데이터에서 키워드 자동 생성
 */
export function generateKeywordsFromSite(siteData: SiteMetaData): string[] {
  const keywords: string[] = [];
  
  // 사이트 이름과 설명에서 키워드 추출
  keywords.push(siteData.name);
  
  // 상품 카테고리에서 키워드 추출
  if (siteData.products) {
    const categories = siteData.products
      .map(product => product.category)
      .filter(Boolean)
      .filter((category, index, arr) => arr.indexOf(category) === index); // 중복 제거
    
    keywords.push(...categories as string[]);
  }

  // 섹션 데이터에서 키워드 추출
  if (siteData.pages) {
    siteData.pages.forEach(page => {
      if (page.sections) {
        page.sections.forEach(section => {
          if (section.type === 'HERO' && section.data?.headline) {
            const words = section.data.headline.split(' ').filter((word: string) => word.length > 2);
            keywords.push(...words);
          }
        });
      }
    });
  }

  // 기본 이커머스 키워드 추가
  keywords.push('온라인쇼핑', '쇼핑몰', '온라인스토어');

  // 중복 제거 및 정리
  return [...new Set(keywords)].slice(0, 20); // 최대 20개 키워드
}

/**
 * JSON-LD 구조화된 데이터 생성
 */
export function generateStructuredData(siteData: SiteMetaData, options: MetaGeneratorOptions = {}) {
  const { canonicalUrl, businessInfo } = options;

  const structuredData: any = {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: siteData.name,
    description: siteData.brief,
    url: canonicalUrl,
    inLanguage: 'ko-KR',
    potentialAction: {
      '@type': 'SearchAction',
      target: {
        '@type': 'EntryPoint',
        urlTemplate: `${canonicalUrl}/search?q={search_term_string}`,
      },
      'query-input': 'required name=search_term_string',
    },
  };

  // 비즈니스 정보가 있는 경우 Organization 스키마 추가
  if (businessInfo?.businessName) {
    structuredData.publisher = {
      '@type': 'Organization',
      name: businessInfo.businessName,
      address: businessInfo.address ? {
        '@type': 'PostalAddress',
        addressLocality: businessInfo.address,
        addressCountry: 'KR',
      } : undefined,
      telephone: businessInfo.phone,
      url: canonicalUrl,
    };
  }

  // 상품이 있는 경우 Store 스키마 추가
  if (siteData.products && siteData.products.length > 0) {
    structuredData['@type'] = ['WebSite', 'Store'];
    structuredData.hasOfferCatalog = {
      '@type': 'OfferCatalog',
      name: `${siteData.name} 상품 카탈로그`,
      numberOfItems: siteData.products.length,
      itemListElement: siteData.products.slice(0, 10).map((product, index) => ({
        '@type': 'Offer',
        position: index + 1,
        itemOffered: {
          '@type': 'Product',
          name: product.title,
          category: product.category,
          image: product.imageUrl,
          offers: {
            '@type': 'Offer',
            price: product.price,
            priceCurrency: 'KRW',
            availability: 'https://schema.org/InStock',
            seller: {
              '@type': 'Organization',
              name: siteData.name,
            },
          },
        },
      })),
    };
  }

  return structuredData;
}

/**
 * 상품용 JSON-LD 구조화된 데이터 생성
 */
export function generateProductStructuredData(
  siteData: SiteMetaData,
  productData: {
    title: string;
    description?: string;
    price: number;
    imageUrl?: string;
    category?: string;
    brand?: string;
    sku?: string;
    availability?: 'InStock' | 'OutOfStock' | 'PreOrder';
    condition?: 'New' | 'Used' | 'Refurbished';
  },
  options: MetaGeneratorOptions = {}
) {
  const { canonicalUrl, businessInfo } = options;

  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: productData.title,
    description: productData.description,
    image: productData.imageUrl,
    category: productData.category,
    brand: {
      '@type': 'Brand',
      name: productData.brand || siteData.name,
    },
    sku: productData.sku,
    offers: {
      '@type': 'Offer',
      price: productData.price,
      priceCurrency: 'KRW',
      availability: `https://schema.org/${productData.availability || 'InStock'}`,
      itemCondition: `https://schema.org/${productData.condition || 'New'}Condition`,
      seller: {
        '@type': 'Organization',
        name: businessInfo?.businessName || siteData.name,
        url: canonicalUrl,
      },
    },
    aggregateRating: {
      '@type': 'AggregateRating',
      ratingValue: '5',
      reviewCount: '1',
    },
  };
}

/**
 * 빵부스러기 네비게이션 JSON-LD 생성
 */
export function generateBreadcrumbStructuredData(
  breadcrumbs: Array<{ name: string; url: string }>
) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: breadcrumbs.map((crumb, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: crumb.name,
      item: crumb.url,
    })),
  };
}

/**
 * 소셜 미디어 공유용 메타 태그 생성
 */
export function generateSocialMetaTags(
  siteData: SiteMetaData,
  options: {
    pageTitle?: string;
    pageDescription?: string;
    pageImage?: string;
    pageUrl?: string;
  } = {}
) {
  const {
    pageTitle = siteData.name,
    pageDescription = siteData.brief,
    pageImage = siteData.settings?.ogImageUrl,
    pageUrl,
  } = options;

  return {
    // Facebook Open Graph
    'og:type': 'website',
    'og:title': pageTitle,
    'og:description': pageDescription,
    'og:image': pageImage,
    'og:url': pageUrl,
    'og:site_name': siteData.name,
    'og:locale': 'ko_KR',

    // Twitter Card
    'twitter:card': 'summary_large_image',
    'twitter:title': pageTitle,
    'twitter:description': pageDescription,
    'twitter:image': pageImage,

    // 카카오톡 공유
    'kakao:title': pageTitle,
    'kakao:description': pageDescription,
    'kakao:image': pageImage,

    // 네이버 블로그 공유
    'naver:title': pageTitle,
    'naver:description': pageDescription,
    'naver:image': pageImage,
  };
}
/**
 * 다
국어 메타 태그 생성
 */
export function generateMultiLanguageMetaTags(
  siteData: SiteMetaData,
  currentLanguage: string = 'ko',
  alternateLanguages: Array<{ lang: string; url: string }> = []
) {
  const metaTags: Record<string, string> = {};

  // 현재 언어 설정
  metaTags['og:locale'] = currentLanguage === 'ko' ? 'ko_KR' : `${currentLanguage}_${currentLanguage.toUpperCase()}`;
  
  // 대체 언어 설정
  alternateLanguages.forEach((alt, index) => {
    metaTags[`og:locale:alternate:${index}`] = `${alt.lang}_${alt.lang.toUpperCase()}`;
  });

  return metaTags;
}

/**
 * 모바일 최적화 메타 태그 생성
 */
export function generateMobileOptimizedMetaTags(options: {
  themeColor?: string;
  appleTouchIcon?: string;
  manifestUrl?: string;
} = {}) {
  const {
    themeColor = '#ffffff',
    appleTouchIcon,
    manifestUrl,
  } = options;

  return {
    'theme-color': themeColor,
    'mobile-web-app-capable': 'yes',
    'apple-mobile-web-app-capable': 'yes',
    'apple-mobile-web-app-status-bar-style': 'default',
    'apple-touch-icon': appleTouchIcon,
    'manifest': manifestUrl,
    'format-detection': 'telephone=no',
    'viewport': 'width=device-width, initial-scale=1, maximum-scale=5',
  };
}

/**
 * 성능 최적화 메타 태그 생성
 */
export function generatePerformanceMetaTags(options: {
  preloadResources?: Array<{ href: string; as: string; type?: string }>;
  prefetchResources?: Array<string>;
  dnsPrefetch?: Array<string>;
} = {}) {
  const metaTags: Record<string, string> = {};

  // DNS 프리페치
  if (options.dnsPrefetch) {
    options.dnsPrefetch.forEach((domain, index) => {
      metaTags[`dns-prefetch-${index}`] = domain;
    });
  }

  return metaTags;
}

/**
 * 보안 관련 메타 태그 생성
 */
export function generateSecurityMetaTags(options: {
  contentSecurityPolicy?: string;
  referrerPolicy?: string;
  permissionsPolicy?: string;
} = {}) {
  const {
    contentSecurityPolicy,
    referrerPolicy = 'strict-origin-when-cross-origin',
    permissionsPolicy,
  } = options;

  const metaTags: Record<string, string> = {
    'referrer': referrerPolicy,
  };

  if (contentSecurityPolicy) {
    metaTags['Content-Security-Policy'] = contentSecurityPolicy;
  }

  if (permissionsPolicy) {
    metaTags['Permissions-Policy'] = permissionsPolicy;
  }

  return metaTags;
}

/**
 * 검색 엔진별 최적화 메타 태그 생성
 */
export function generateSearchEngineMetaTags(
  siteData: SiteMetaData,
  options: {
    googleSiteVerification?: string;
    naverSiteVerification?: string;
    bingSiteVerification?: string;
    yandexVerification?: string;
  } = {}
) {
  const metaTags: Record<string, string> = {};

  // Google 검색 콘솔 인증
  if (options.googleSiteVerification) {
    metaTags['google-site-verification'] = options.googleSiteVerification;
  }

  // 네이버 서치어드바이저 인증
  if (options.naverSiteVerification) {
    metaTags['naver-site-verification'] = options.naverSiteVerification;
  }

  // Bing 웹마스터 도구 인증
  if (options.bingSiteVerification) {
    metaTags['msvalidate.01'] = options.bingSiteVerification;
  }

  // Yandex 웹마스터 인증
  if (options.yandexVerification) {
    metaTags['yandex-verification'] = options.yandexVerification;
  }

  // 로봇 메타 태그
  metaTags['robots'] = 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1';
  metaTags['googlebot'] = 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1';
  metaTags['bingbot'] = 'index, follow';

  return metaTags;
}

/**
 * 이커머스 특화 메타 태그 생성
 */
export function generateEcommerceMetaTags(
  siteData: SiteMetaData,
  options: {
    currency?: string;
    priceRange?: { min: number; max: number };
    paymentMethods?: Array<string>;
    shippingMethods?: Array<string>;
  } = {}
) {
  const {
    currency = 'KRW',
    priceRange,
    paymentMethods = [],
    shippingMethods = [],
  } = options;

  const metaTags: Record<string, string> = {
    'product:currency': currency,
    'product:payment-methods': paymentMethods.join(', '),
    'product:shipping-methods': shippingMethods.join(', '),
  };

  if (priceRange) {
    metaTags['product:price:min'] = priceRange.min.toString();
    metaTags['product:price:max'] = priceRange.max.toString();
  }

  // 상품 수 정보
  if (siteData.products) {
    metaTags['product:count'] = siteData.products.length.toString();
    
    // 카테고리 정보
    const categories = [...new Set(siteData.products.map(p => p.category).filter(Boolean))];
    metaTags['product:categories'] = categories.join(', ');
  }

  return metaTags;
}

/**
 * 종합 메타 태그 생성기 (모든 기능 통합)
 */
export function generateComprehensiveMetadata(
  siteData: SiteMetaData,
  pageType: 'home' | 'product' | 'category' | 'page' = 'home',
  pageData?: any,
  options: MetaGeneratorOptions & {
    language?: string;
    alternateLanguages?: Array<{ lang: string; url: string }>;
    securityOptions?: any;
    performanceOptions?: any;
    searchEngineOptions?: any;
    ecommerceOptions?: any;
  } = {}
): Metadata {
  let baseMetadata: Metadata;

  // 페이지 타입별 기본 메타데이터 생성
  switch (pageType) {
    case 'product':
      baseMetadata = generateProductMetadata(siteData, pageData, options);
      break;
    case 'category':
      baseMetadata = generateCategoryMetadata(siteData, pageData, options);
      break;
    default:
      baseMetadata = generateSiteMetadata(siteData, options);
  }

  // 추가 메타 태그들 생성
  const multiLanguageTags = generateMultiLanguageMetaTags(
    siteData,
    options.language,
    options.alternateLanguages
  );

  const mobileTags = generateMobileOptimizedMetaTags({
    themeColor: '#ffffff',
    appleTouchIcon: siteData.settings?.faviconUrl,
  });

  const securityTags = generateSecurityMetaTags(options.securityOptions);
  const searchEngineTags = generateSearchEngineMetaTags(siteData, options.searchEngineOptions);
  const ecommerceTags = generateEcommerceMetaTags(siteData, options.ecommerceOptions);

  // 모든 메타 태그 통합
  const allOtherTags = {
    ...baseMetadata.other,
    ...multiLanguageTags,
    ...mobileTags,
    ...securityTags,
    ...searchEngineTags,
    ...ecommerceTags,
  };

  // undefined 값들을 필터링
  const filteredOtherTags: Record<string, string | number | (string | number)[]> = {};
  Object.entries(allOtherTags).forEach(([key, value]) => {
    if (value !== undefined && value !== null) {
      filteredOtherTags[key] = value;
    }
  });

  return {
    ...baseMetadata,
    other: filteredOtherTags,
  };
}

/**
 * 메타 태그 검증 및 최적화 제안
 */
export function validateAndOptimizeMetadata(metadata: Metadata) {
  const suggestions: Array<{ type: 'warning' | 'error' | 'info'; message: string }> = [];

  // 제목 길이 검사
  if (typeof metadata.title === 'string') {
    if (metadata.title.length > 60) {
      suggestions.push({
        type: 'warning',
        message: `제목이 너무 깁니다 (${metadata.title.length}자). 60자 이내로 줄이는 것을 권장합니다.`,
      });
    } else if (metadata.title.length < 30) {
      suggestions.push({
        type: 'info',
        message: '제목이 짧습니다. 더 구체적인 제목을 고려해보세요.',
      });
    }
  }

  // 설명 길이 검사
  if (typeof metadata.description === 'string') {
    if (metadata.description.length > 160) {
      suggestions.push({
        type: 'warning',
        message: `설명이 너무 깁니다 (${metadata.description.length}자). 160자 이내로 줄이는 것을 권장합니다.`,
      });
    } else if (metadata.description.length < 120) {
      suggestions.push({
        type: 'info',
        message: '설명이 짧습니다. 더 자세한 설명을 추가하는 것을 고려해보세요.',
      });
    }
  }

  // Open Graph 이미지 검사
  const ogImages = metadata.openGraph?.images;
  const hasImages = Array.isArray(ogImages) ? ogImages.length > 0 : !!ogImages;
  if (!hasImages) {
    suggestions.push({
      type: 'warning',
      message: 'Open Graph 이미지가 설정되지 않았습니다. 소셜 미디어 공유 시 이미지가 표시되지 않습니다.',
    });
  }

  return {
    isValid: suggestions.filter(s => s.type === 'error').length === 0,
    suggestions,
  };
}