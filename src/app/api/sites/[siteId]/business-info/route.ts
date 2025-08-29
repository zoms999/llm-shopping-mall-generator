import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth-config';
import { prisma } from '@/lib/prisma';
import { z } from 'zod';
import { triggerFooterUpdateOnBusinessInfoChange } from '@/lib/footer-auto-updater';

// Zod schema for business information validation
const businessInfoSchema = z.object({
  businessNumber: z.string()
    .min(10, '사업자등록번호는 10자리여야 합니다')
    .max(12, '사업자등록번호는 12자리를 초과할 수 없습니다')
    .regex(/^\d{3}-?\d{2}-?\d{5}$/, '올바른 사업자등록번호 형식이 아닙니다'),
  companyName: z.string()
    .min(1, '상호명은 필수입니다')
    .max(100, '상호명은 100자를 초과할 수 없습니다'),
  address: z.string()
    .min(1, '주소는 필수입니다')
    .max(200, '주소는 200자를 초과할 수 없습니다'),
  detailAddress: z.string()
    .max(100, '상세주소는 100자를 초과할 수 없습니다')
    .optional(),
  postalCode: z.string()
    .regex(/^\d{5}$/, '우편번호는 5자리 숫자여야 합니다'),
  phone: z.string()
    .regex(/^0\d{1,2}-?\d{3,4}-?\d{4}$/, '올바른 전화번호 형식이 아닙니다'),
  ecommerceNumber: z.string()
    .min(1, '통신판매업신고번호는 필수입니다')
    .max(50, '통신판매업신고번호는 50자를 초과할 수 없습니다')
    .optional(),
  ceoName: z.string()
    .min(1, '대표자명은 필수입니다')
    .max(50, '대표자명은 50자를 초과할 수 없습니다')
    .optional(),
});

// Function to validate Korean business registration number
function validateBusinessNumber(businessNumber: string): boolean {
  // Remove hyphens and validate format
  const cleanNumber = businessNumber.replace(/-/g, '');
  if (cleanNumber.length !== 10) return false;
  
  // Check if all digits are the same (invalid pattern)
  if (/^(\d)\1{9}$/.test(cleanNumber)) return false;

  // Check digit validation algorithm for Korean business registration number
  const weights = [1, 3, 7, 1, 3, 7, 1, 3, 5];
  let sum = 0;
  
  for (let i = 0; i < 9; i++) {
    sum += parseInt(cleanNumber[i]) * weights[i];
  }
  
  const remainder = sum % 10;
  const checkDigit = remainder === 0 ? 0 : 10 - remainder;
  
  return checkDigit === parseInt(cleanNumber[9]);
}

// Function to update footer section with business info
async function updateFooterSection(siteId: string, businessInfo: any) {
  try {
    // Find the footer section
    const footerSection = await prisma.section.findFirst({
      where: {
        page: { siteId },
        type: 'FOOTER'
      },
      include: {
        page: true,
      }
    });

    if (footerSection) {
      // Update footer section data with business info
      const currentData = footerSection.data as any;
      const updatedData = {
        ...currentData,
        companyName: businessInfo.companyName,
        businessInfo: {
          companyName: businessInfo.companyName,
          businessNumber: businessInfo.businessNumber,
          address: `${businessInfo.address}${businessInfo.detailAddress ? ' ' + businessInfo.detailAddress : ''}`,
          phone: businessInfo.phone,
          ecommerceNumber: businessInfo.ecommerceNumber,
          ceoName: businessInfo.ceoName,
        },
        showBusinessInfo: true,
        showLegalNotices: true,
        // 법적 고지사항 자동 생성
        customLegalText: generateLegalNotice(businessInfo),
      };

      await prisma.section.update({
        where: { id: footerSection.id },
        data: { 
          data: updatedData,
        }
      });

      console.log('Footer section updated successfully');
    } else {
      console.log('No footer section found, skipping footer update');
    }
  } catch (error) {
    console.error('Footer update error:', error);
    // Don't throw error here as business info should still be saved
  }
}

// Helper function to generate legal notice
function generateLegalNotice(businessInfo: any): string {
  const companyName = businessInfo.companyName || '본 사이트';
  const businessNumber = businessInfo.businessNumber;
  const ecommerceNumber = businessInfo.ecommerceNumber;
  const ceoName = businessInfo.ceoName;
  const address = businessInfo.address;

  let notice = `${companyName}는 통신판매업자로서 소비자의 주문에 따라 상품을 직접 판매합니다. `;
  notice += `상품의 주문, 배송, 환불 등에 관한 책임은 ${companyName}에 있습니다. `;

  if (ceoName) {
    notice += `대표자: ${ceoName} `;
  }

  if (businessNumber) {
    const formatted = businessNumber.replace(/\D/g, '');
    if (formatted.length === 10) {
      notice += `사업자등록번호: ${formatted.slice(0, 3)}-${formatted.slice(3, 5)}-${formatted.slice(5)} `;
    } else {
      notice += `사업자등록번호: ${businessNumber} `;
    }
  }

  if (ecommerceNumber) {
    notice += `통신판매업신고번호: ${ecommerceNumber} `;
  }

  if (address) {
    notice += `주소: ${address} `;
  }

  notice += `호스팅 서비스 제공: ${companyName} `;
  notice += `고객센터: 평일 09:00~18:00 (주말 및 공휴일 휴무) `;
  notice += `본 사이트의 모든 콘텐츠는 저작권법의 보호를 받으며, 무단 전재 및 복사를 금지합니다. `;
  notice += `상품 등의 내용이 표시·광고 내용과 다르거나 계약내용과 다르게 이행된 경우 `;
  notice += `상품 등을 공급받은 날부터 3개월 이내, 그 사실을 안 날 또는 알 수 있었던 날부터 30일 이내에 청약철회가 가능합니다.`;

  return notice.trim();
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: { siteId: string } }
) {
  try {
    // Get user session
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json(
        { error: '인증이 필요합니다' },
        { status: 401 }
      );
    }

    const { siteId } = params;

    // Verify site ownership or admin access
    const site = await prisma.site.findFirst({
      where: {
        id: siteId,
        OR: [
          { owner: { email: session.user.email } },
          {
            admins: {
              some: {
                user: { email: session.user.email },
                permissions: {
                  path: ['canManageSettings'],
                  equals: true
                }
              }
            }
          }
        ]
      }
    });

    if (!site) {
      return NextResponse.json(
        { error: '사이트를 찾을 수 없거나 권한이 없습니다' },
        { status: 403 }
      );
    }

    // Parse and validate request body
    const body = await request.json();
    const validatedData = businessInfoSchema.parse(body);

    // Additional validation for business registration number
    if (!validateBusinessNumber(validatedData.businessNumber)) {
      return NextResponse.json(
        { error: '유효하지 않은 사업자등록번호입니다' },
        { status: 400 }
      );
    }

    // Prepare business info object
    const businessInfo = {
      businessNumber: validatedData.businessNumber,
      companyName: validatedData.companyName,
      address: validatedData.address,
      detailAddress: validatedData.detailAddress || '',
      postalCode: validatedData.postalCode,
      phone: validatedData.phone,
      ecommerceNumber: validatedData.ecommerceNumber || '',
      ceoName: validatedData.ceoName || '',
      updatedAt: new Date().toISOString(),
    };

    // 기존 사업자 정보 조회 (변경사항 비교용)
    const currentSettings = await prisma.siteSettings.findUnique({
      where: { siteId },
      select: { businessInfo: true },
    });

    // Update or create site settings with business info
    const updatedSettings = await prisma.siteSettings.upsert({
      where: { siteId },
      update: { 
        businessInfo: businessInfo,
        updatedAt: new Date()
      },
      create: {
        siteId,
        businessInfo: businessInfo,
      },
      select: {
        id: true,
        businessInfo: true,
        updatedAt: true,
      }
    });

    // 새로운 푸터 자동 업데이트 시스템 사용
    try {
      await triggerFooterUpdateOnBusinessInfoChange(
        siteId,
        businessInfo,
        currentSettings?.businessInfo as any
      );
      console.log('푸터 자동 업데이트 트리거 완료');
    } catch (updateError) {
      console.error('푸터 자동 업데이트 오류:', updateError);
      // 기존 푸터 업데이트 함수를 백업으로 사용
      await updateFooterSection(siteId, businessInfo);
    }

    return NextResponse.json({
      success: true,
      data: updatedSettings,
      message: '사업자 정보가 성공적으로 업데이트되었습니다'
    });

  } catch (error) {
    console.error('Business info update error:', error);

    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { 
          error: '입력 데이터가 유효하지 않습니다',
          details: error.issues?.map(err => ({
            field: err.path.join('.'),
            message: err.message
          })) || []
        },
        { status: 400 }
      );
    }

    return NextResponse.json(
      { error: '사업자 정보 업데이트 중 오류가 발생했습니다' },
      { status: 500 }
    );
  }
}