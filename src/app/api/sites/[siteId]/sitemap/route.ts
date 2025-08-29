import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

// 사이트맵 생성 (GET)
export async function GET(
  request: NextRequest,
  { params }: { params: { siteId: string } }
) {
  try {
    const { siteId } = params;
    const { searchParams } = new URL(request.url);
    const format = searchParams.get('format') || 'xml';

    // 사이트 정보 조회 (공개된 사이트만)
    const site = await prisma.site.findFirst({
      where: {
        id: siteId,
        status: 'PUBLISHED',
      },
      include: {
        pages: {
          orderBy: {
            order: 'asc',
          },
        },
        products: {
          where: {
            isActive: true,
          },
          orderBy: {
            createdAt: 'desc',
          },
        },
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

    if (format === 'xml') {
      // XML 사이트맵 생성
      const sitemap = generateXmlSitemap(site, siteUrl);
      
      return new NextResponse(sitemap, {
        headers: {
          'Content-Type': 'application/xml',
          'Cache-Control': 'public, max-age=3600', // 1시간 캐시
        },
      });
    } else {
      // JSON 형태로 사이트맵 정보 반환
      const sitemapData = generateSitemapData(site, siteUrl);
      
      return NextResponse.json({
        success: true,
        sitemap: sitemapData,
      });
    }

  } catch (error) {
    console.error('사이트맵 생성 오류:', error);
    return NextResponse.json(
      { error: '사이트맵 생성에 실패했습니다' },
      { status: 500 }
    );
  }
}

// XML 사이트맵 생성
function generateXmlSitemap(site: any, baseUrl: string): string {
  const urls: string[] = [];

  // 메인 페이지
  urls.push(`
    <url>
      <loc>${baseUrl}</loc>
      <lastmod>${site.updatedAt.toISOString()}</lastmod>
      <changefreq>daily</changefreq>
      <priority>1.0</priority>
    </url>
  `);

  // 페이지들
  site.pages.forEach((page: any) => {
    if (page.path !== '/') { // 메인 페이지는 이미 추가됨
      urls.push(`
        <url>
          <loc>${baseUrl}${page.path}</loc>
          <lastmod>${page.updatedAt?.toISOString() || site.updatedAt.toISOString()}</lastmod>
          <changefreq>weekly</changefreq>
          <priority>0.8</priority>
        </url>
      `);
    }
  });

  // 상품들
  site.products.forEach((product: any) => {
    urls.push(`
      <url>
        <loc>${baseUrl}/products/${product.id}</loc>
        <lastmod>${product.updatedAt?.toISOString() || product.createdAt.toISOString()}</lastmod>
        <changefreq>weekly</changefreq>
        <priority>0.6</priority>
      </url>
    `);
  });

  // 카테고리들 (상품에서 추출)
  const categories = [...new Set(site.products.map((p: any) => p.category).filter(Boolean))] as string[];
  categories.forEach((category: string) => {
    urls.push(`
      <url>
        <loc>${baseUrl}/categories/${encodeURIComponent(category)}</loc>
        <lastmod>${site.updatedAt.toISOString()}</lastmod>
        <changefreq>weekly</changefreq>
        <priority>0.7</priority>
      </url>
    `);
  });

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  ${urls.join('')}
</urlset>`;
}

// 사이트맵 데이터 생성 (JSON)
function generateSitemapData(site: any, baseUrl: string) {
  const urls = [];

  // 메인 페이지
  urls.push({
    url: baseUrl,
    lastmod: site.updatedAt.toISOString(),
    changefreq: 'daily',
    priority: 1.0,
    type: 'page',
    title: site.name,
  });

  // 페이지들
  site.pages.forEach((page: any) => {
    if (page.path !== '/') {
      urls.push({
        url: `${baseUrl}${page.path}`,
        lastmod: page.updatedAt?.toISOString() || site.updatedAt.toISOString(),
        changefreq: 'weekly',
        priority: 0.8,
        type: 'page',
        title: page.title,
      });
    }
  });

  // 상품들
  site.products.forEach((product: any) => {
    urls.push({
      url: `${baseUrl}/products/${product.id}`,
      lastmod: product.updatedAt?.toISOString() || product.createdAt.toISOString(),
      changefreq: 'weekly',
      priority: 0.6,
      type: 'product',
      title: product.title,
      price: product.price,
      category: product.category,
    });
  });

  // 카테고리들
  const categories = [...new Set(site.products.map((p: any) => p.category).filter(Boolean))] as string[];
  categories.forEach((category: string) => {
    urls.push({
      url: `${baseUrl}/categories/${encodeURIComponent(category)}`,
      lastmod: site.updatedAt.toISOString(),
      changefreq: 'weekly',
      priority: 0.7,
      type: 'category',
      title: `${category} 카테고리`,
      category,
    });
  });

  return {
    site: {
      name: site.name,
      description: site.brief,
      url: baseUrl,
      lastmod: site.updatedAt.toISOString(),
    },
    urls,
    stats: {
      totalUrls: urls.length,
      pages: site.pages.length,
      products: site.products.length,
      categories: categories.length,
    },
  };
}