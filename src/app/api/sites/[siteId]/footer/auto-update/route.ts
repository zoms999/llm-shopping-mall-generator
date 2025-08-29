import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth-config';
import { prisma } from '@/lib/prisma';
import { 
  generateFooterTemplate, 
  updateFooterSectionData, 
  generateLegalNotice 
} from '@/lib/footer-generator';

import { forceUpdateAllFooters } from '@/lib/footer-auto-updater';

// 푸터 자동 업데이트 (POST)
export async function POST(
  request: NextRequest,
  { params }: { params: { siteId: string } }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: '인증이 필요합니다' }, { status: 401 });
    }

    const { siteId } = params;
    const body = await request.json();
    const { 
      businessInfo, 
      preserveCustomLinks = true, 
      updateLegalNotice = true,
      footerStyle = 'standard',
      forceUpdate = false
    } = body;

    // 강제 업데이트 모드인 경우 새로운 시스템 사용
    if (forceUpdate) {
      const result = await forceUpdateAllFooters(siteId, {
        preserveCustomLinks,
        preserveCustomStyling: true,
        updateLegalNotice,
        notifyUsers: true,
      });

      return NextResponse.json({
        success: result.success,
        message: result.message,
        updatedSections: result.updatedSections,
        errors: result.errors,
      });
    }

    // 사이트 소유권 확인
    const site = await prisma.site.findFirst({
      where: {
        id: siteId,
        OR: [
          { ownerId: session.user.id },
          {
            admins: {
              some: {
                userId: session.user.id,
                permissions: {
                  path: ['settings'],
                  equals: true,
                },
              },
            },
          },
        ],
      },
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
      return NextResponse.json(
        { error: '사이트를 찾을 수 없거나 권한이 없습니다' },
        { status: 404 }
      );
    }

    // 푸터 섹션 찾기
    let footerSection = null;
    for (const page of site.pages) {
      const footer = page.sections.find(section => section.type === 'FOOTER');
      if (footer) {
        footerSection = footer;
        break;
      }
    }

    let updatedFooter;

    if (footerSection) {
      // 기존 푸터 섹션 업데이트
      const updatedData = updateFooterSectionData(
        footerSection.data,
        businessInfo,
        {
          preserveCustomLinks,
          updateLegalNotice,
        }
      );

      updatedFooter = await prisma.section.update({
        where: { id: footerSection.id },
        data: { 
          data: updatedData,
        },
      });
    } else {
      // 새 푸터 섹션 생성
      const homePage = site.pages.find(page => page.path === '/');
      
      if (!homePage) {
        return NextResponse.json(
          { error: '홈페이지를 찾을 수 없습니다' },
          { status: 404 }
        );
      }

      // 푸터 템플릿 생성
      const footerTemplate = generateFooterTemplate(
        {
          name: site.name,
          brief: site.brief,
          businessInfo,
        },
        {
          includeBusinessInfo: true,
          includeLegalNotices: true,
          footerStyle,
        }
      );

      // 마지막 섹션의 order 값 조회
      const lastSection = await prisma.section.findFirst({
        where: { pageId: homePage.id },
        orderBy: { order: 'desc' },
      });

      const nextOrder = (lastSection?.order || 0) + 1;

      // 새 푸터 섹션 생성
      updatedFooter = await prisma.section.create({
        data: {
          pageId: homePage.id,
          type: 'FOOTER',
          order: nextOrder,
          data: footerTemplate as any,
        },
      });
    }

    return NextResponse.json({
      success: true,
      message: '푸터가 성공적으로 업데이트되었습니다',
      footer: {
        id: updatedFooter.id,
        type: updatedFooter.type,
        data: updatedFooter.data,

      },
    });

  } catch (error) {
    console.error('푸터 자동 업데이트 오류:', error);
    return NextResponse.json(
      { error: '푸터 업데이트에 실패했습니다' },
      { status: 500 }
    );
  }
}

// 푸터 템플릿 미리보기 (GET)
export async function GET(
  request: NextRequest,
  { params }: { params: { siteId: string } }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: '인증이 필요합니다' }, { status: 401 });
    }

    const { siteId } = params;
    const { searchParams } = new URL(request.url);
    const footerStyle = searchParams.get('style') || 'standard';

    // 사이트 정보 조회
    const site = await prisma.site.findFirst({
      where: {
        id: siteId,
        OR: [
          { ownerId: session.user.id },
          {
            admins: {
              some: {
                userId: session.user.id,
              },
            },
          },
        ],
      },
      include: {
        settings: true,
      },
    });

    if (!site) {
      return NextResponse.json(
        { error: '사이트를 찾을 수 없거나 권한이 없습니다' },
        { status: 404 }
      );
    }

    // 푸터 템플릿 생성
    const footerTemplate = generateFooterTemplate(
      {
        name: site.name,
        brief: site.brief,
        businessInfo: site.settings?.businessInfo as any,
      },
      {
        includeBusinessInfo: true,
        includeLegalNotices: true,
        footerStyle: footerStyle as 'minimal' | 'standard' | 'comprehensive',
      }
    );

    return NextResponse.json({
      success: true,
      template: footerTemplate,
      legalNotice: generateLegalNotice(site.settings?.businessInfo as any),
    });

  } catch (error) {
    console.error('푸터 템플릿 미리보기 오류:', error);
    return NextResponse.json(
      { error: '푸터 템플릿 생성에 실패했습니다' },
      { status: 500 }
    );
  }
}