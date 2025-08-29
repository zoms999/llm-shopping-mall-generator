import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth-config';
import { prisma } from '@/lib/prisma';
import { z } from 'zod';

// 푸터 설정 스키마
const footerSettingsSchema = z.object({
  style: z.enum(['minimal', 'standard', 'comprehensive']),
  showBusinessInfo: z.boolean(),
  showLegalNotices: z.boolean(),
  customLinks: z.array(z.object({
    title: z.string(),
    url: z.string().url(),
  })),
  socialLinks: z.array(z.object({
    platform: z.string(),
    url: z.string().url(),
  })),
  customLegalText: z.string().optional(),
  autoUpdate: z.boolean(),
});

// 푸터 설정 조회 (GET)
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

    // 푸터 설정 반환 (seoSettings의 footerSettings 필드에서 가져오기)
    const seoSettings = (site.settings as any)?.seoSettings || {};
    const footerSettings = seoSettings.footerSettings || {
      style: 'standard',
      showBusinessInfo: true,
      showLegalNotices: true,
      customLinks: [],
      socialLinks: [],
      autoUpdate: true,
    };

    return NextResponse.json({
      success: true,
      footerSettings,
    });

  } catch (error) {
    console.error('푸터 설정 조회 오류:', error);
    return NextResponse.json(
      { error: '푸터 설정 조회에 실패했습니다' },
      { status: 500 }
    );
  }
}

// 푸터 설정 업데이트 (PATCH)
export async function PATCH(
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

    // 입력 데이터 검증
    const validationResult = footerSettingsSchema.safeParse(body);
    if (!validationResult.success) {
      return NextResponse.json(
        { 
          error: '입력 데이터가 올바르지 않습니다',
          details: validationResult.error.issues,
        },
        { status: 400 }
      );
    }

    const footerSettings = validationResult.data;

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
      },
    });

    if (!site) {
      return NextResponse.json(
        { error: '사이트를 찾을 수 없거나 권한이 없습니다' },
        { status: 404 }
      );
    }

    // 푸터 설정 업데이트 (seoSettings JSON 필드에 저장)
    const currentSettings = site.settings as any || {};
    const currentSeoSettings = currentSettings.seoSettings as any || {};
    
    const updatedSettings = await prisma.siteSettings.upsert({
      where: { siteId },
      create: {
        siteId,
        businessInfo: currentSettings.businessInfo || {},
        seoSettings: {
          ...currentSeoSettings,
          footerSettings,
        },
      },
      update: {
        seoSettings: {
          ...currentSeoSettings,
          footerSettings,
        },
      },
    });

    return NextResponse.json({
      success: true,
      message: '푸터 설정이 업데이트되었습니다',
      footerSettings,
    });

  } catch (error) {
    console.error('푸터 설정 업데이트 오류:', error);
    return NextResponse.json(
      { error: '푸터 설정 업데이트에 실패했습니다' },
      { status: 500 }
    );
  }
}