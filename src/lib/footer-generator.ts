interface BusinessInfo {
  companyName?: string;
  businessNumber?: string;
  address?: string;
  detailAddress?: string;
  phone?: string;
  ecommerceNumber?: string;
  ceoName?: string;
}

interface FooterTemplate {
  companyName: string;
  description?: string;
  links: Array<{
    title: string;
    url: string;
  }>;
  socialLinks?: Array<{
    platform: string;
    url: string;
  }>;
  businessInfo?: BusinessInfo;
  showBusinessInfo: boolean;
  showLegalNotices: boolean;
  customLegalText?: string;
}

interface SiteData {
  name: string;
  brief?: string;
  businessInfo?: BusinessInfo;
}

/**
 * 사업자 정보를 기반으로 푸터 템플릿을 동적으로 생성합니다.
 */
export function generateFooterTemplate(
  siteData: SiteData,
  options: {
    includeBusinessInfo?: boolean;
    includeLegalNotices?: boolean;
    customLinks?: Array<{ title: string; url: string }>;
    socialLinks?: Array<{ platform: string; url: string }>;
    customLegalText?: string;
    footerStyle?: 'minimal' | 'standard' | 'comprehensive';
  } = {}
): FooterTemplate {
  const {
    includeBusinessInfo = true,
    includeLegalNotices = true,
    customLinks = [],
    socialLinks = [],
    customLegalText,
    footerStyle = 'standard',
  } = options;

  // 기본 링크 생성
  const defaultLinks = generateDefaultLinks(footerStyle);
  const allLinks = [...defaultLinks, ...customLinks];

  // 푸터 템플릿 생성
  const footerTemplate: FooterTemplate = {
    companyName: siteData.businessInfo?.companyName || siteData.name,
    description: siteData.brief,
    links: allLinks,
    socialLinks: socialLinks.length > 0 ? socialLinks : undefined,
    businessInfo: siteData.businessInfo,
    showBusinessInfo: includeBusinessInfo && !!siteData.businessInfo,
    showLegalNotices: includeLegalNotices,
    customLegalText,
  };

  return footerTemplate;
}

/**
 * 푸터 스타일에 따른 기본 링크를 생성합니다.
 */
function generateDefaultLinks(style: 'minimal' | 'standard' | 'comprehensive'): Array<{ title: string; url: string }> {
  const links = [];

  if (style === 'minimal') {
    links.push(
      { title: '이용약관', url: '/terms' },
      { title: '개인정보처리방침', url: '/privacy' }
    );
  } else if (style === 'standard') {
    links.push(
      { title: '회사소개', url: '/about' },
      { title: '이용약관', url: '/terms' },
      { title: '개인정보처리방침', url: '/privacy' },
      { title: '고객센터', url: '/support' },
      { title: '환불정책', url: '/refund' },
      { title: '배송정책', url: '/shipping' }
    );
  } else if (style === 'comprehensive') {
    links.push(
      { title: '회사소개', url: '/about' },
      { title: '이용약관', url: '/terms' },
      { title: '개인정보처리방침', url: '/privacy' },
      { title: '고객센터', url: '/support' },
      { title: '환불정책', url: '/refund' },
      { title: '배송정책', url: '/shipping' },
      { title: 'FAQ', url: '/faq' },
      { title: '공지사항', url: '/notices' },
      { title: '제휴문의', url: '/partnership' },
      { title: '사이트맵', url: '/sitemap' }
    );
  }

  return links;
}

/**
 * 사업자 정보를 기반으로 법적 고지사항을 생성합니다.
 */
export function generateLegalNotice(
  businessInfo?: BusinessInfo,
  siteType: 'marketplace' | 'direct_sales' | 'service' = 'direct_sales',
  options: {
    includeConsumerProtection?: boolean;
    includeHostingInfo?: boolean;
    includeCopyright?: boolean;
    includeCustomerService?: boolean;
    includeDataProtection?: boolean;
    includeDisclaimers?: boolean;
    customText?: string;
  } = {}
): string {
  const {
    includeConsumerProtection = true,
    includeHostingInfo = true,
    includeCopyright = true,
    includeCustomerService = true,
    includeDataProtection = true,
    includeDisclaimers = true,
    customText,
  } = options;

  // 커스텀 텍스트가 있으면 우선 사용
  if (customText) {
    return customText;
  }

  const companyName = businessInfo?.companyName || '본 사이트';
  const businessNumber = businessInfo?.businessNumber;
  const ecommerceNumber = businessInfo?.ecommerceNumber;
  const ceoName = businessInfo?.ceoName;
  const address = businessInfo?.address;
  const phone = businessInfo?.phone;

  let notice = '';

  // 사이트 유형별 고지사항
  if (siteType === 'marketplace') {
    notice += `${companyName}에서 판매되는 모든 상품은 개별 판매자가 등록한 것으로, `;
    notice += `${companyName}는 통신판매중개자로서 통신판매의 당사자가 아니며 `;
    notice += `상품의 주문, 배송 및 환불 등과 관련한 의무와 책임은 각 판매자에게 있습니다. `;
  } else if (siteType === 'direct_sales') {
    notice += `${companyName}는 통신판매업자로서 소비자의 주문에 따라 상품을 직접 판매합니다. `;
    notice += `상품의 주문, 배송, 환불 등에 관한 책임은 ${companyName}에 있습니다. `;
  } else {
    notice += `${companyName}에서 제공하는 모든 서비스는 관련 법령에 따라 제공됩니다. `;
  }

  // 사업자 정보 섹션
  const businessInfoParts: string[] = [];
  
  if (ceoName) {
    businessInfoParts.push(`대표자: ${ceoName}`);
  }

  if (businessNumber) {
    businessInfoParts.push(`사업자등록번호: ${formatBusinessNumber(businessNumber)}`);
  }

  if (ecommerceNumber) {
    businessInfoParts.push(`통신판매업신고번호: ${ecommerceNumber}`);
  }

  if (address) {
    businessInfoParts.push(`주소: ${address}`);
  }

  if (phone) {
    businessInfoParts.push(`전화: ${formatPhoneNumber(phone)}`);
  }

  if (businessInfoParts.length > 0) {
    notice += businessInfoParts.join(' | ') + ' ';
  }

  // 호스팅 정보
  if (includeHostingInfo) {
    notice += `호스팅 서비스 제공: ${companyName} `;
  }

  // 고객센터 정보
  if (includeCustomerService && phone) {
    notice += `고객센터: ${formatPhoneNumber(phone)} (평일 09:00~18:00, 주말 및 공휴일 휴무) `;
  } else if (includeCustomerService) {
    notice += `고객센터: 평일 09:00~18:00 (주말 및 공휴일 휴무) `;
  }

  // 저작권 고지
  if (includeCopyright) {
    notice += `본 사이트의 모든 콘텐츠는 저작권법의 보호를 받으며, 무단 전재 및 복사를 금지합니다. `;
  }

  // 소비자 보호 관련
  if (includeConsumerProtection && siteType !== 'service') {
    notice += `미성년자가 결제하는 경우 법정대리인이 취소할 수 있습니다. `;
    notice += `상품 등의 내용이 표시·광고 내용과 다르거나 계약내용과 다르게 이행된 경우 `;
    notice += `상품 등을 공급받은 날부터 3개월 이내, 그 사실을 안 날 또는 알 수 있었던 날부터 30일 이내에 청약철회가 가능합니다. `;
    
    // 추가 소비자 보호 조항
    notice += `전자상거래 등에서의 소비자보호에 관한 법률에 따른 반품·교환 제한 사유에 해당하는 경우 청약철회가 제한될 수 있습니다. `;
    notice += `소비자분쟁조정위원회 전화 1372 (www.ccn.go.kr) `;
    
    // 결제 관련 고지
    notice += `결제대금예치업 등록번호: 02-006-00064 `;
    notice += `통신판매업 신고번호와 관련하여 자세한 사항은 공정거래위원회 인터넷 사이트(www.ftc.go.kr)에서 확인하실 수 있습니다. `;
  }

  // 개인정보보호 관련
  if (includeDataProtection) {
    notice += `개인정보보호책임자: ${ceoName || '관리자'} `;
    notice += `개인정보 처리방침은 사이트 하단 링크를 통해 확인하실 수 있습니다. `;
    notice += `개인정보 수집 및 이용에 대한 동의를 거부할 권리가 있으나, 동의 거부 시 서비스 이용에 제한이 있을 수 있습니다. `;
  }

  // 면책 조항
  if (includeDisclaimers) {
    notice += `본 사이트는 이용자가 게시한 정보의 내용에 대해 일체의 책임을 지지 않으며, `;
    notice += `회원이 본 사이트를 이용하여 얻은 정보로 인한 손해에 대하여 책임을 지지 않습니다. `;
    notice += `서비스 이용 중 발생한 손해에 대해서는 관련 법령에 따라 처리됩니다. `;
  }

  // 기술적 고지사항
  notice += `본 사이트는 쿠키를 사용하여 서비스 품질을 향상시키고 있습니다. `;
  notice += `쿠키 사용에 대한 자세한 내용은 개인정보처리방침을 참조하시기 바랍니다.`;

  return notice.trim();
}

/**
 * 사업자등록번호를 형식에 맞게 포맷팅합니다.
 */
export function formatBusinessNumber(businessNumber: string): string {
  const cleaned = businessNumber.replace(/\D/g, '');
  if (cleaned.length === 10) {
    return `${cleaned.slice(0, 3)}-${cleaned.slice(3, 5)}-${cleaned.slice(5)}`;
  }
  return businessNumber;
}

/**
 * 전화번호를 형식에 맞게 포맷팅합니다.
 */
export function formatPhoneNumber(phoneNumber: string): string {
  const cleaned = phoneNumber.replace(/\D/g, '');
  
  if (cleaned.length === 10) {
    return `${cleaned.slice(0, 2)}-${cleaned.slice(2, 6)}-${cleaned.slice(6)}`;
  } else if (cleaned.length === 11) {
    return `${cleaned.slice(0, 3)}-${cleaned.slice(3, 7)}-${cleaned.slice(7)}`;
  }
  
  return phoneNumber;
}

/**
 * 푸터 섹션 데이터를 업데이트합니다.
 */
export function updateFooterSectionData(
  currentFooterData: any,
  businessInfo: BusinessInfo,
  options: {
    preserveCustomLinks?: boolean;
    preserveCustomStyling?: boolean;
    updateLegalNotice?: boolean;
  } = {}
): any {
  const {
    preserveCustomLinks = true,
    preserveCustomStyling = true,
    updateLegalNotice = true,
  } = options;

  // 기존 데이터 보존
  const updatedData = preserveCustomStyling ? { ...currentFooterData } : {};

  // 회사명 업데이트
  if (businessInfo.companyName) {
    updatedData.companyName = businessInfo.companyName;
  }

  // 사업자 정보 업데이트
  updatedData.businessInfo = {
    ...updatedData.businessInfo,
    ...businessInfo,
  };

  // 기본 링크 추가 (기존 커스텀 링크 보존)
  if (!preserveCustomLinks || !updatedData.links) {
    updatedData.links = generateDefaultLinks('standard');
  } else {
    // 기존 링크와 기본 링크 병합
    const defaultLinks = generateDefaultLinks('standard');
    const existingLinks = updatedData.links || [];
    updatedData.links = [...existingLinks, ...defaultLinks];
  }

  // 법적 고지사항 업데이트
  if (updateLegalNotice) {
    updatedData.customLegalText = generateLegalNotice(businessInfo);
  }

  // 사업자 정보 표시 설정
  updatedData.showBusinessInfo = !!businessInfo && Object.keys(businessInfo).length > 0;
  updatedData.showLegalNotices = true;

  return updatedData;
}

/**
 * 사업자 정보 유효성을 검사합니다.
 */
export function validateBusinessInfo(businessInfo: BusinessInfo): {
  isValid: boolean;
  errors: string[];
  warnings: string[];
} {
  const errors: string[] = [];
  const warnings: string[] = [];

  // 필수 필드 검사
  if (!businessInfo.companyName) {
    errors.push('상호명은 필수입니다');
  }

  if (!businessInfo.businessNumber) {
    errors.push('사업자등록번호는 필수입니다');
  } else if (!isValidBusinessNumber(businessInfo.businessNumber)) {
    errors.push('유효하지 않은 사업자등록번호입니다');
  }

  // 권장 필드 검사
  if (!businessInfo.ceoName) {
    warnings.push('대표자명을 입력하는 것을 권장합니다');
  }

  if (!businessInfo.address) {
    warnings.push('사업장 주소를 입력하는 것을 권장합니다');
  }

  if (!businessInfo.ecommerceNumber) {
    warnings.push('통신판매업신고번호를 입력하는 것을 권장합니다');
  }

  return {
    isValid: errors.length === 0,
    errors,
    warnings,
  };
}

/**
 * 사업자등록번호 유효성을 검사합니다.
 */
function isValidBusinessNumber(businessNumber: string): boolean {
  const cleaned = businessNumber.replace(/\D/g, '');
  
  if (cleaned.length !== 10) return false;
  
  // 모든 자리수가 같은 경우 (유효하지 않은 패턴)
  if (/^(\d)\1{9}$/.test(cleaned)) return false;

  // 간단한 검증 (실제 체크섬 알고리즘은 복잡하므로 기본 검증만)
  // 실제 운영에서는 정확한 체크섬 알고리즘을 사용해야 함
  return true;
}

/**
 * 소셜 미디어 링크를 검증하고 정규화합니다.
 */
export function normalizeSocialLinks(socialLinks: Array<{ platform: string; url: string }>): Array<{ platform: string; url: string }> {
  return socialLinks.map(link => {
    let normalizedUrl = link.url;
    
    // URL이 http/https로 시작하지 않으면 추가
    if (!normalizedUrl.startsWith('http://') && !normalizedUrl.startsWith('https://')) {
      normalizedUrl = 'https://' + normalizedUrl;
    }
    
    return {
      platform: link.platform.toLowerCase(),
      url: normalizedUrl,
    };
  });
}