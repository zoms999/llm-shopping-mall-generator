import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth-config';
import { prisma } from '@/lib/prisma';
import { z } from 'zod';

// SEO 설정 스키마
const seoSettingsSchema = z.object({
  metaTitle: z.string().max(60).optional(),
  metaDescription: z.string().max(160).optional(),
  metaKeywords: z.string().optional(),
  ogTitle: z.string().optional(),
  ogDescription: z.string().optional(),
  ogImageUrl: z.string().url().optional().or(z.literal('')),
  twitterTitle: z.string().optional(),
  twitterDescription: z.string().optional(),
  twitterImageUrl: z.string().url().optional().or(z.literal('')),
  canonicalUrl: z.string().url().optional().or(z.literal('')),
  robotsTxt: z.string().optional(),
  customMetaTags: z.string().optional(),
});

// SEO 설정 조회 (GET)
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

    // SEO 설정 반환 (settings의 seoSettings 필드에서 가져오기)
    const seoSettings = site.settings?.seoSettings || {};

    return NextResponse.json({
      success: true,
      seoSettings,
    });

  } catch (error) {
    console.error('SEO 설정 조회 오류:', error);
    return NextResponse.json(
      { error: 'SEO 설정 조회에 실패했습니다' },
      { status: 500 }
    );
  }
}

// SEO 설정 업데이트 (PATCH)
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
    const validationResult = seoSettingsSchema.safeParse(body);
    if (!validationResult.success) {
      return NextResponse.json(
        { 
          error: '입력 데이터가 올바르지 않습니다',
          details: validationResult.error.issues,
        },
        { status: 400 }
      );
    }

    const seoSettings = validationResult.data;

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

    // SEO 설정 업데이트
    const updatedSettings = await prisma.siteSettings.upsert({
      where: { siteId },
      create: {
        siteId,
        seoSettings: seoSettings,
      },
      update: {
        seoSettings: {
          ...(site.settings?.seoSettings as any || {}),
          ...seoSettings,
        },
        updatedAt: new Date(),
      },
    });

    return NextResponse.json({
      success: true,
      message: 'SEO 설정이 업데이트되었습니다',
      seoSettings: updatedSettings.seoSettings,
    });

  } catch (error) {
    console.error('SEO 설정 업데이트 오류:', error);
    return NextResponse.json(
      { error: 'SEO 설정 업데이트에 실패했습니다' },
      { status: 500 }
    );
  }
}

// SEO 분석 및 제안 (POST)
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
        products: {
          select: {
            title: true,
            category: true,
          },
        },
        pages: {
          include: {
            sections: true,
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

    // SEO 분석 수행
    const analysis = performSeoAnalysis(site);

    return NextResponse.json({
      success: true,
      analysis,
    });

  } catch (error) {
    console.error('SEO 분석 오류:', error);
    return NextResponse.json(
      { error: 'SEO 분석에 실패했습니다' },
      { status: 500 }
    );
  }
}

// SEO 분석 함수
function performSeoAnalysis(site: any) {
  const analysis = {
    score: 0,
    issues: [] as string[],
    suggestions: [] as string[],
    strengths: [] as string[],
    categories: {
      basic: { score: 0, maxScore: 40 },
      content: { score: 0, maxScore: 30 },
      technical: { score: 0, maxScore: 20 },
      social: { score: 0, maxScore: 10 },
    },
  };

  const seoSettings = site.settings?.seoSettings || {};

  // === 기본 SEO 검사 (40점) ===
  
  // 메타 제목 검사 (20점)
  if (!seoSettings.metaTitle) {
    analysis.issues.push('메타 제목이 설정되지 않았습니다');
    analysis.suggestions.push('검색 결과에 표시될 매력적인 제목을 설정하세요 (60자 이내)');
  } else if (seoSettings.metaTitle.length > 60) {
    analysis.issues.push('메타 제목이 너무 깁니다 (60자 초과)');
    analysis.suggestions.push('메타 제목을 60자 이내로 줄이세요');
    analysis.categories.basic.score += 10; // 부분 점수
  } else if (seoSettings.metaTitle.length < 30) {
    analysis.suggestions.push('메타 제목이 짧습니다. 더 구체적인 제목을 고려해보세요');
    analysis.categories.basic.score += 15; // 부분 점수
  } else {
    analysis.strengths.push('메타 제목이 적절한 길이로 설정되어 있습니다');
    analysis.categories.basic.score += 20;
  }

  // 메타 설명 검사 (20점)
  if (!seoSettings.metaDescription) {
    analysis.issues.push('메타 설명이 설정되지 않았습니다');
    analysis.suggestions.push('검색 결과에 표시될 설명을 작성하세요 (160자 이내)');
  } else if (seoSettings.metaDescription.length > 160) {
    analysis.issues.push('메타 설명이 너무 깁니다 (160자 초과)');
    analysis.suggestions.push('메타 설명을 160자 이내로 줄이세요');
    analysis.categories.basic.score += 10; // 부분 점수
  } else if (seoSettings.metaDescription.length < 120) {
    analysis.suggestions.push('메타 설명이 짧습니다. 더 자세한 설명을 추가해보세요');
    analysis.categories.basic.score += 15; // 부분 점수
  } else {
    analysis.strengths.push('메타 설명이 적절한 길이로 설정되어 있습니다');
    analysis.categories.basic.score += 20;
  }

  // === 콘텐츠 SEO 검사 (30점) ===
  
  // 키워드 검사 (10점)
  if (!seoSettings.metaKeywords) {
    analysis.suggestions.push('사이트와 관련된 키워드를 설정하여 검색 최적화를 개선하세요');
  } else {
    const keywordCount = seoSettings.metaKeywords.split(',').length;
    if (keywordCount > 20) {
      analysis.suggestions.push('키워드가 너무 많습니다. 10-15개 정도로 줄이는 것을 권장합니다');
      analysis.categories.content.score += 5;
    } else {
      analysis.strengths.push(`${keywordCount}개의 메타 키워드가 설정되어 있습니다`);
      analysis.categories.content.score += 10;
    }
  }

  // 상품 수 검사 (10점)
  if (site.products.length === 0) {
    analysis.issues.push('상품이 등록되지 않았습니다');
    analysis.suggestions.push('검색 엔진이 인덱싱할 수 있는 상품을 등록하세요');
  } else if (site.products.length < 5) {
    analysis.suggestions.push('상품 수가 적습니다. 더 많은 상품을 등록하여 콘텐츠를 풍부하게 만드세요');
    analysis.categories.content.score += 5;
  } else {
    analysis.strengths.push(`${site.products.length}개의 상품이 등록되어 있습니다`);
    analysis.categories.content.score += 10;
  }

  // 콘텐츠 구조 검사 (10점)
  const hasHeroSection = site.pages.some((page: any) => 
    page.sections.some((section: any) => section.type === 'HERO')
  );
  
  if (hasHeroSection) {
    analysis.strengths.push('메인 히어로 섹션이 있어 사용자 경험이 좋습니다');
    analysis.categories.content.score += 5;
  }

  const hasProductSection = site.pages.some((page: any) => 
    page.sections.some((section: any) => section.type === 'PRODUCT_GRID')
  );
  
  if (hasProductSection) {
    analysis.strengths.push('상품 진열 섹션이 있어 상품 노출이 좋습니다');
    analysis.categories.content.score += 5;
  }

  // === 기술적 SEO 검사 (20점) ===
  
  // 정규 URL 검사 (5점)
  if (!seoSettings.canonicalUrl) {
    analysis.suggestions.push('중복 콘텐츠 문제를 방지하기 위해 정규 URL을 설정하세요');
  } else {
    analysis.strengths.push('정규 URL이 설정되어 있습니다');
    analysis.categories.technical.score += 5;
  }

  // 파비콘 검사 (5점)
  if (!site.settings?.faviconUrl) {
    analysis.suggestions.push('브라우저 탭에 표시될 파비콘을 설정하세요');
  } else {
    analysis.strengths.push('파비콘이 설정되어 있습니다');
    analysis.categories.technical.score += 5;
  }

  // 로봇 메타 태그 검사 (5점)
  if (!seoSettings.robotsTxt) {
    analysis.suggestions.push('검색 엔진 크롤링 규칙을 설정하세요');
  } else {
    analysis.strengths.push('로봇 메타 태그가 설정되어 있습니다');
    analysis.categories.technical.score += 5;
  }

  // 구조화된 데이터 검사 (5점)
  if (site.products.length > 0) {
    analysis.strengths.push('상품 데이터가 구조화되어 있어 검색 엔진 이해도가 높습니다');
    analysis.categories.technical.score += 5;
  }

  // === 소셜 미디어 SEO 검사 (10점) ===
  
  // OG 이미지 검사 (5점)
  if (!seoSettings.ogImageUrl && !site.settings?.ogImageUrl) {
    analysis.issues.push('소셜 미디어 공유용 이미지가 설정되지 않았습니다');
    analysis.suggestions.push('Facebook, Twitter 등에서 공유될 때 표시될 이미지를 설정하세요 (1200x630px 권장)');
  } else {
    analysis.strengths.push('소셜 미디어 공유용 이미지가 설정되어 있습니다');
    analysis.categories.social.score += 5;
  }

  // 소셜 메타 태그 검사 (5점)
  if (seoSettings.ogTitle || seoSettings.twitterTitle) {
    analysis.strengths.push('소셜 미디어 전용 메타 태그가 설정되어 있습니다');
    analysis.categories.social.score += 5;
  } else {
    analysis.suggestions.push('Facebook, Twitter 전용 제목과 설명을 설정하여 공유 최적화를 개선하세요');
  }

  // 총점 계산
  analysis.score = Object.values(analysis.categories).reduce((sum, cat) => sum + cat.score, 0);

  // 등급 계산
  let grade = 'F';
  if (analysis.score >= 90) grade = 'A+';
  else if (analysis.score >= 80) grade = 'A';
  else if (analysis.score >= 70) grade = 'B';
  else if (analysis.score >= 60) grade = 'C';
  else if (analysis.score >= 50) grade = 'D';

  return {
    ...analysis,
    grade,
    totalMaxScore: 100,
  };
}