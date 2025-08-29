import { FooterSectionData } from '@/types/database'

interface BusinessInfo {
  companyName?: string;
  businessNumber?: string;
  address?: string;
  phone?: string;
  ecommerceNumber?: string;
  ceoName?: string;
}

interface FooterSectionProps {
  data: FooterSectionData & {
    businessInfo?: BusinessInfo;
  }
}

export default function FooterSection({ data }: FooterSectionProps) {
  const { 
    companyName, 
    description, 
    links, 
    socialLinks, 
    businessInfo,
    showBusinessInfo = true,
    showLegalNotices = true,
    customLegalText,
  } = data as any

  // Use business info company name if available, fallback to section company name
  const displayCompanyName = businessInfo?.companyName || companyName || '회사명';

  return (
    <footer className="bg-gray-900 text-white py-12 px-4">
      <div className="max-w-6xl mx-auto">
        <div className="grid md:grid-cols-3 gap-8">
          {/* Company Info */}
          <div className="md:col-span-1">
            <h3 className="text-2xl font-bold mb-4">{displayCompanyName}</h3>
            {description && (
              <p className="text-gray-300 mb-4">{description}</p>
            )}
            
            {/* Business Information */}
            {showBusinessInfo && businessInfo && (
              <div className="text-gray-400 text-sm space-y-1 mb-4">
                {businessInfo.ceoName && (
                  <p>대표자: {businessInfo.ceoName}</p>
                )}
                {businessInfo.businessNumber && (
                  <p>사업자등록번호: {formatBusinessNumber(businessInfo.businessNumber)}</p>
                )}
                {businessInfo.ecommerceNumber && (
                  <p>통신판매업신고번호: {businessInfo.ecommerceNumber}</p>
                )}
                {businessInfo.address && (
                  <p>주소: {businessInfo.address}</p>
                )}
                {businessInfo.phone && (
                  <p>전화: {businessInfo.phone}</p>
                )}
              </div>
            )}
            
            {/* Social Links */}
            {socialLinks && socialLinks.length > 0 && (
              <div className="flex space-x-4">
                {socialLinks.map((social: any, index: number) => (
                  <a
                    key={index}
                    href={social.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-gray-300 hover:text-white transition-colors"
                  >
                    <span className="capitalize">{social.platform}</span>
                  </a>
                ))}
              </div>
            )}
          </div>
          
          {/* Links */}
          <div className="md:col-span-2">
            {links && links.length > 0 && (
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <h4 className="text-lg font-semibold mb-4">Quick Links</h4>
                  <ul className="space-y-2">
                    {links.slice(0, Math.ceil(links.length / 2)).map((link: any, index: number) => (
                      <li key={index}>
                        <a
                          href={link.url}
                          className="text-gray-300 hover:text-white transition-colors"
                        >
                          {link.title}
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
                
                {links.length > 1 && (
                  <div>
                    <h4 className="text-lg font-semibold mb-4">More</h4>
                    <ul className="space-y-2">
                      {links.slice(Math.ceil(links.length / 2)).map((link: any, index: number) => (
                        <li key={index}>
                          <a
                            href={link.url}
                            className="text-gray-300 hover:text-white transition-colors"
                          >
                            {link.title}
                          </a>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}

            {/* Legal Links */}
            {showLegalNotices && (
              <div className="mt-6">
                <h4 className="text-lg font-semibold mb-4">법적 고지</h4>
                <ul className="space-y-2 text-sm">
                  <li>
                    <a href="/terms" className="text-gray-300 hover:text-white transition-colors">
                      이용약관
                    </a>
                  </li>
                  <li>
                    <a href="/privacy" className="text-gray-300 hover:text-white transition-colors">
                      개인정보처리방침
                    </a>
                  </li>
                  <li>
                    <a href="/refund" className="text-gray-300 hover:text-white transition-colors">
                      환불정책
                    </a>
                  </li>
                  <li>
                    <a href="/shipping" className="text-gray-300 hover:text-white transition-colors">
                      배송정책
                    </a>
                  </li>
                </ul>
              </div>
            )}
          </div>
        </div>
        
        {/* Copyright and Legal Notice */}
        <div className="border-t border-gray-700 mt-8 pt-8">
          <div className="text-center mb-4">
            <p className="text-gray-400">
              © {new Date().getFullYear()} {displayCompanyName}. All rights reserved.
            </p>
          </div>
          
          {/* Legal Disclaimer */}
          {showLegalNotices && (
            <div className="text-xs text-gray-500 leading-relaxed">
              {customLegalText || generateLegalNotice(businessInfo)}
            </div>
          )}
        </div>
      </div>
    </footer>
  )
}

// Helper function to format business registration number
function formatBusinessNumber(businessNumber: string): string {
  const cleaned = businessNumber.replace(/\D/g, '');
  if (cleaned.length === 10) {
    return `${cleaned.slice(0, 3)}-${cleaned.slice(3, 5)}-${cleaned.slice(5)}`;
  }
  return businessNumber;
}

// Helper function to generate legal notice text
function generateLegalNotice(businessInfo?: BusinessInfo): string {
  const companyName = businessInfo?.companyName || '본 사이트';
  const businessNumber = businessInfo?.businessNumber;
  const ecommerceNumber = businessInfo?.ecommerceNumber;
  const ceoName = businessInfo?.ceoName;
  const address = businessInfo?.address;
  const phone = businessInfo?.phone;
  
  let notice = `${companyName}는 통신판매업자로서 소비자의 주문에 따라 상품을 직접 판매합니다. `;
  notice += `상품의 주문, 배송, 환불 등에 관한 책임은 ${companyName}에 있습니다. `;
  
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
    businessInfoParts.push(`전화: ${phone}`);
  }
  
  if (businessInfoParts.length > 0) {
    notice += businessInfoParts.join(' | ') + ' ';
  }
  
  notice += `호스팅 서비스 제공: ${companyName} `;
  
  if (phone) {
    notice += `고객센터: ${phone} (평일 09:00~18:00, 주말 및 공휴일 휴무) `;
  } else {
    notice += `고객센터: 평일 09:00~18:00 (주말 및 공휴일 휴무) `;
  }
  
  notice += `본 사이트의 모든 콘텐츠는 저작권법의 보호를 받으며, 무단 전재 및 복사를 금지합니다. `;
  notice += `상품 등의 내용이 표시·광고 내용과 다르거나 계약내용과 다르게 이행된 경우 `;
  notice += `상품 등을 공급받은 날부터 3개월 이내, 그 사실을 안 날 또는 알 수 있었던 날부터 30일 이내에 청약철회가 가능합니다. `;
  notice += `개인정보보호책임자: ${ceoName || '관리자'} `;
  notice += `개인정보 처리방침은 사이트 하단 링크를 통해 확인하실 수 있습니다.`;
  
  return notice;
}