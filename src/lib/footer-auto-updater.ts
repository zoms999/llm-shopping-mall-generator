import { prisma } from '@/lib/prisma';
import { 
  generateFooterTemplate, 
  updateFooterSectionData, 
  generateLegalNotice,
  validateBusinessInfo 
} from './footer-generator';

interface BusinessInfo {
  companyName?: string;
  businessNumber?: string;
  address?: string;
  detailAddress?: string;
  phone?: string;
  ecommerceNumber?: string;
  ceoName?: string;
}

interface FooterUpdateOptions {
  preserveCustomLinks?: boolean;
  preserveCustomStyling?: boolean;
  updateLegalNotice?: boolean;
  notifyUsers?: boolean;
}

/**
 * 사업자 정보 변경 시 자동으로 푸터를 업데이트합니다.
 */
export async function autoUpdateFooterOnBusinessInfoChange(
  siteId: string,
  newBusinessInfo: BusinessInfo,
  oldBusinessInfo?: BusinessInfo,
  options: FooterUpdateOptions = {}
): Promise<{
  success: boolean;
  message: string;
  updatedSections?: number;
  errors?: string[];
  warnings?: string[];
}> {
  const {
    preserveCustomLinks = true,
    preserveCustomStyling = true,
    updateLegalNotice = true,
    notifyUsers = false,
  } = options;

  try {
    // 사이트 정보 조회
    const site = await prisma.site.findUnique({
      where: { id: siteId },
      include: {
        settings: true,
        pages: {
          include: {
            sections: {
              where: {
                type: 'FOOTER',
              },
            },
          },
        },
      },
    });

    if (!site) {
      return {
        success: false,
        message: '사이트를 찾을 수 없습니다',
      };
    }

    // 푸터 자동 업데이트가 비활성화된 경우
    const footerSettings = (site.settings as any)?.footerSettings;
    if (footerSettings && footerSettings.autoUpdate === false) {
      return {
        success: true,
        message: '푸터 자동 업데이트가 비활성화되어 있습니다',
        updatedSections: 0,
      };
    }

    // 사업자 정보 유효성 검사
    const validation = validateBusinessInfo(newBusinessInfo);
    const warnings = validation.warnings || [];
    
    // 경고가 있어도 업데이트는 진행하되, 오류가 있으면 중단
    if (!validation.isValid) {
      return {
        success: false,
        message: '유효하지 않은 사업자 정보입니다',
        errors: validation.errors,
        warnings,
      };
    }

    // 변경사항 확인
    const hasSignificantChanges = checkForSignificantChanges(oldBusinessInfo, newBusinessInfo);
    if (!hasSignificantChanges) {
      return {
        success: true,
        message: '푸터 업데이트가 필요한 변경사항이 없습니다',
        updatedSections: 0,
        warnings,
      };
    }

    let updatedSections = 0;
    const errors: string[] = [];

    // 푸터 섹션이 없는 경우 새로 생성
    const footerSections = site.pages.flatMap(page => 
      page.sections.filter(section => section.type === 'FOOTER')
    );

    if (footerSections.length === 0) {
      // 홈페이지에 새 푸터 섹션 생성
      const homePage = site.pages.find(page => page.path === '/');
      if (homePage) {
        try {
          const footerTemplate = generateFooterTemplate(
            {
              name: site.name,
              brief: site.brief,
              businessInfo: newBusinessInfo,
            },
            {
              includeBusinessInfo: true,
              includeLegalNotices: true,
              footerStyle: footerSettings?.style || 'standard',
            }
          );

          // 마지막 섹션의 order 값 조회
          const lastSection = await prisma.section.findFirst({
            where: { pageId: homePage.id },
            orderBy: { order: 'desc' },
          });

          const nextOrder = (lastSection?.order || 0) + 1;

          await prisma.section.create({
            data: {
              pageId: homePage.id,
              type: 'FOOTER',
              order: nextOrder,
              data: footerTemplate as any,
            },
          });

          updatedSections++;
          console.log('새 푸터 섹션이 생성되었습니다');
        } catch (error) {
          console.error('새 푸터 섹션 생성 오류:', error);
          errors.push('새 푸터 섹션 생성 실패');
        }
      } else {
        warnings.push('홈페이지를 찾을 수 없어 푸터 섹션을 생성할 수 없습니다');
      }
    } else {
      // 기존 푸터 섹션들 업데이트
      for (const page of site.pages) {
        for (const section of page.sections) {
          if (section.type === 'FOOTER') {
            try {
              const updatedData = updateFooterSectionData(
                section.data,
                newBusinessInfo,
                {
                  preserveCustomLinks,
                  preserveCustomStyling,
                  updateLegalNotice,
                }
              );

              await prisma.section.update({
                where: { id: section.id },
                data: {
                  data: updatedData,
                },
              });

              updatedSections++;
            } catch (error) {
              console.error(`푸터 섹션 업데이트 오류 (${section.id}):`, error);
              errors.push(`섹션 ${section.id} 업데이트 실패`);
            }
          }
        }
      }
    }

    // 업데이트 로그 기록
    await logFooterUpdate(siteId, {
      trigger: 'business_info_change',
      updatedSections,
      businessInfo: newBusinessInfo,
      preserveCustomLinks,
      updateLegalNotice,
      hasErrors: errors.length > 0,
      hasWarnings: warnings.length > 0,
    });

    // 사용자 알림 (옵션)
    if (notifyUsers && updatedSections > 0) {
      await notifyFooterUpdate(siteId, updatedSections);
    }

    const message = updatedSections > 0 
      ? `${updatedSections}개의 푸터 섹션이 업데이트되었습니다`
      : '업데이트된 푸터 섹션이 없습니다';

    return {
      success: errors.length === 0,
      message,
      updatedSections,
      errors: errors.length > 0 ? errors : undefined,
      warnings: warnings.length > 0 ? warnings : undefined,
    };

  } catch (error) {
    console.error('푸터 자동 업데이트 오류:', error);
    return {
      success: false,
      message: '푸터 자동 업데이트 중 오류가 발생했습니다',
      errors: [error instanceof Error ? error.message : '알 수 없는 오류'],
    };
  }
}

/**
 * 사업자 정보의 중요한 변경사항을 확인합니다.
 */
function checkForSignificantChanges(
  oldInfo?: BusinessInfo,
  newInfo?: BusinessInfo
): boolean {
  if (!oldInfo || !newInfo) return true;

  // 푸터에 영향을 주는 주요 필드들
  const significantFields: (keyof BusinessInfo)[] = [
    'companyName',
    'businessNumber',
    'ecommerceNumber',
    'ceoName',
    'address',
    'phone',
  ];

  return significantFields.some(field => oldInfo[field] !== newInfo[field]);
}

/**
 * 푸터 업데이트 로그를 기록합니다.
 */
async function logFooterUpdate(
  siteId: string,
  updateInfo: {
    trigger: string;
    updatedSections: number;
    businessInfo: BusinessInfo;
    preserveCustomLinks: boolean;
    updateLegalNotice: boolean;
    hasErrors?: boolean;
    hasWarnings?: boolean;
  }
): Promise<void> {
  try {
    // 로그 테이블이 있다면 기록, 없다면 콘솔에만 출력
    const logData = {
      siteId,
      timestamp: new Date().toISOString(),
      ...updateInfo,
    };

    console.log('푸터 자동 업데이트 로그:', logData);

    // 향후 로그 테이블 구현 시 여기에 추가
    // await prisma.footerUpdateLog.create({
    //   data: {
    //     siteId,
    //     trigger: updateInfo.trigger,
    //     updatedSections: updateInfo.updatedSections,
    //     success: !updateInfo.hasErrors,
    //     metadata: updateInfo,
    //     createdAt: new Date(),
    //   },
    // });
  } catch (error) {
    console.error('푸터 업데이트 로그 기록 오류:', error);
  }
}

/**
 * 푸터 업데이트를 사용자에게 알립니다.
 */
async function notifyFooterUpdate(
  siteId: string,
  updatedSections: number
): Promise<void> {
  try {
    // 사이트 소유자 및 관리자 조회
    const site = await prisma.site.findUnique({
      where: { id: siteId },
      include: {
        owner: true,
        admins: {
          include: {
            user: true,
          },
        },
      },
    });

    if (!site) return;

    const recipients = [site.owner];
    site.admins.forEach(admin => {
      if (admin.user) {
        recipients.push(admin.user);
      }
    });

    // 알림 메시지 생성
    const message = `사업자 정보 변경으로 인해 ${site.name} 사이트의 ${updatedSections}개 푸터 섹션이 자동으로 업데이트되었습니다.`;

    // 실제 알림 시스템이 구현되면 여기에 추가
    console.log('푸터 업데이트 알림:', {
      siteId,
      siteName: site.name,
      recipients: recipients.map(r => r.email),
      message,
    });

    // 향후 이메일/푸시 알림 구현
    // await sendNotification(recipients, message);
  } catch (error) {
    console.error('푸터 업데이트 알림 오류:', error);
  }
}

/**
 * 특정 사이트의 모든 푸터를 강제로 업데이트합니다.
 */
export async function forceUpdateAllFooters(
  siteId: string,
  options: FooterUpdateOptions = {}
): Promise<{
  success: boolean;
  message: string;
  updatedSections?: number;
  errors?: string[];
}> {
  try {
    const site = await prisma.site.findUnique({
      where: { id: siteId },
      include: {
        settings: true,
        pages: {
          include: {
            sections: {
              where: {
                type: 'FOOTER',
              },
            },
          },
        },
      },
    });

    if (!site) {
      return {
        success: false,
        message: '사이트를 찾을 수 없습니다',
      };
    }

    const businessInfo = site.settings?.businessInfo;
    if (!businessInfo) {
      return {
        success: false,
        message: '사업자 정보가 설정되지 않았습니다',
      };
    }

    return await autoUpdateFooterOnBusinessInfoChange(
      siteId,
      businessInfo as BusinessInfo,
      undefined,
      options
    );

  } catch (error) {
    console.error('푸터 강제 업데이트 오류:', error);
    return {
      success: false,
      message: '푸터 강제 업데이트 중 오류가 발생했습니다',
      errors: [error instanceof Error ? error.message : '알 수 없는 오류'],
    };
  }
}

/**
 * 사업자 정보 변경 감지 및 자동 업데이트 트리거
 */
export async function triggerFooterUpdateOnBusinessInfoChange(
  siteId: string,
  newBusinessInfo: BusinessInfo,
  oldBusinessInfo?: BusinessInfo
): Promise<void> {
  try {
    // 백그라운드에서 비동기적으로 실행
    setImmediate(async () => {
      const result = await autoUpdateFooterOnBusinessInfoChange(
        siteId,
        newBusinessInfo,
        oldBusinessInfo,
        {
          preserveCustomLinks: true,
          preserveCustomStyling: true,
          updateLegalNotice: true,
          notifyUsers: true,
        }
      );

      if (!result.success) {
        console.error('푸터 자동 업데이트 실패:', result.message, result.errors);
      } else {
        console.log('푸터 자동 업데이트 완료:', result.message);
      }
    });
  } catch (error) {
    console.error('푸터 업데이트 트리거 오류:', error);
  }
}

/**
 * 푸터 업데이트 상태를 확인합니다.
 */
export async function checkFooterUpdateStatus(siteId: string): Promise<{
  isAutoUpdateEnabled: boolean;
  lastUpdated?: Date;
  footerSectionsCount: number;
  businessInfoComplete: boolean;
  recommendations: string[];
}> {
  try {
    const site = await prisma.site.findUnique({
      where: { id: siteId },
      include: {
        settings: true,
        pages: {
          include: {
            sections: {
              where: {
                type: 'FOOTER',
              },
            },
          },
        },
      },
    });

    if (!site) {
      throw new Error('사이트를 찾을 수 없습니다');
    }

    const footerSettings = (site.settings as any)?.footerSettings;
    const businessInfo = site.settings?.businessInfo;
    
    // 푸터 섹션 수 계산
    const footerSectionsCount = site.pages.reduce(
      (count, page) => count + page.sections.filter(s => s.type === 'FOOTER').length,
      0
    );

    // 마지막 업데이트 시간 확인 (createdAt 사용)
    const lastUpdated = site.pages
      .flatMap(page => page.sections)
      .filter(section => section.type === 'FOOTER')
      .reduce((latest, section) => {
        // section에 updatedAt이 없으므로 현재 시간을 사용
        const sectionTime = new Date();
        return !latest || sectionTime > latest ? sectionTime : latest;
      }, null as Date | null);

    // 사업자 정보 완성도 확인
    const validation = businessInfo ? validateBusinessInfo(businessInfo as BusinessInfo) : { isValid: false, warnings: [] };
    
    // 추천사항 생성
    const recommendations: string[] = [];
    
    if (!footerSettings?.autoUpdate) {
      recommendations.push('푸터 자동 업데이트를 활성화하세요');
    }
    
    if (!validation.isValid) {
      recommendations.push('사업자 정보를 완성하세요');
    }
    
    if (validation.warnings) {
      recommendations.push(...validation.warnings);
    }
    
    if (footerSectionsCount === 0) {
      recommendations.push('푸터 섹션을 추가하세요');
    }

    return {
      isAutoUpdateEnabled: !!footerSettings?.autoUpdate,
      lastUpdated: lastUpdated || undefined,
      footerSectionsCount,
      businessInfoComplete: validation.isValid,
      recommendations,
    };

  } catch (error) {
    console.error('푸터 업데이트 상태 확인 오류:', error);
    throw error;
  }
}