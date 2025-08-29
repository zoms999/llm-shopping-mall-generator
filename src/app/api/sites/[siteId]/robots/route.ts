import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

// robots.txt 생성 (GET)
export async function GET(
  request: NextRequest,
  { params }: { params: { siteId: string } }
) {
  try {
    const { siteId } = params;

    // 사이트 정보 조회 (공개된 사이트만)
    const site = await prisma.site.findFirst({
      where: {
        id: siteId,
        status: 'PUBLISHED',
      },
      include: {
        settings: true,
      },
    });

    if (!site) {
      return NextResponse.json(
        { error: '사이트를 찾을 수 없습니다' },
        { status: 404 }
      );
    }

    const baseUrl = process.env.NEXTAUTH_URL || 'https://example.com';
    const siteUrl = `${baseUrl}/site/${site.slug}`;
    
    // SEO 설정에서 robots 설정 가져오기
    const seoSettings = (site.settings?.seoSettings as any) || {};
    const robotsDirective = seoSettings.robotsTxt || 'index, follow';
    
    // robots.txt 내용 생성
    const robotsTxt = generateRobotsTxt(siteUrl, robotsDirective, seoSettings);

    return new NextResponse(robotsTxt, {
      headers: {
        'Content-Type': 'text/plain',
        'Cache-Control': 'public, max-age=86400', // 24시간 캐시
      },
    });

  } catch (error) {
    console.error('robots.txt 생성 오류:', error);
    return NextResponse.json(
      { error: 'robots.txt 생성에 실패했습니다' },
      { status: 500 }
    );
  }
}

// robots.txt 내용 생성
function generateRobotsTxt(siteUrl: string, robotsDirective: string, seoSettings: any): string {
  const lines: string[] = [];

  // User-agent 설정
  lines.push('User-agent: *');

  // robots 지시어 파싱 및 적용
  if (robotsDirective.includes('noindex') || robotsDirective.includes('nofollow')) {
    lines.push('Disallow: /');
  } else {
    lines.push('Allow: /');
    
    // 일반적으로 크롤링하지 않을 경로들
    lines.push('');
    lines.push('# 관리자 페이지 차단');
    lines.push('Disallow: /dashboard/');
    lines.push('Disallow: /admin/');
    lines.push('Disallow: /api/');
    
    lines.push('');
    lines.push('# 개인정보 관련 페이지 차단');
    lines.push('Disallow: /login');
    lines.push('Disallow: /register');
    lines.push('Disallow: /checkout');
    lines.push('Disallow: /payment/');
    
    lines.push('');
    lines.push('# 검색 및 필터 페이지 차단');
    lines.push('Disallow: /*?search=');
    lines.push('Disallow: /*?filter=');
    lines.push('Disallow: /*?sort=');
  }

  // 사이트맵 위치 추가
  lines.push('');
  lines.push(`Sitemap: ${siteUrl}/api/sitemap`);

  // 크롤 지연 설정 (선택사항)
  lines.push('');
  lines.push('# 크롤 지연 (초)');
  lines.push('Crawl-delay: 1');

  // 특정 봇에 대한 설정
  lines.push('');
  lines.push('# Google 봇');
  lines.push('User-agent: Googlebot');
  if (robotsDirective.includes('noindex')) {
    lines.push('Disallow: /');
  } else {
    lines.push('Allow: /');
  }

  lines.push('');
  lines.push('# 네이버 봇');
  lines.push('User-agent: Yeti');
  if (robotsDirective.includes('noindex')) {
    lines.push('Disallow: /');
  } else {
    lines.push('Allow: /');
  }

  lines.push('');
  lines.push('# 다음 봇');
  lines.push('User-agent: Daumoa');
  if (robotsDirective.includes('noindex')) {
    lines.push('Disallow: /');
  } else {
    lines.push('Allow: /');
  }

  // 악성 봇 차단
  lines.push('');
  lines.push('# 악성 봇 차단');
  const badBots = [
    'AhrefsBot',
    'MJ12bot',
    'DotBot',
    'SemrushBot',
    'BLEXBot',
    'MegaIndex',
  ];
  
  badBots.forEach(bot => {
    lines.push(`User-agent: ${bot}`);
    lines.push('Disallow: /');
    lines.push('');
  });

  return lines.join('\n');
}