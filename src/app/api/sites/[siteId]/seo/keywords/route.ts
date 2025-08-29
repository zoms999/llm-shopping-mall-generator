import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth-config';
import { prisma } from '@/lib/prisma';
import { generateKeywordsFromSite } from '@/lib/meta-generator';

// 키워드 자동 생성 (POST)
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

    // 사이트 데이터를 메타 생성기 형식으로 변환
    const siteMetaData = {
      id: site.id,
      name: site.name,
      brief: site.brief,
      slug: site.slug,
      products: site.products.map(product => ({
        title: product.title,
        price: 0, // 키워드 생성에는 가격이 필요하지 않음
        category: product.category || undefined,
      })),
      pages: site.pages.map(page => ({
        title: page.title,
        path: page.path,
        sections: page.sections.map(section => ({
          type: section.type,
          data: section.data,
        })),
      })),
    };

    // 키워드 생성
    const keywords = generateKeywordsFromSite(siteMetaData);

    return NextResponse.json({
      success: true,
      keywords,
      message: `${keywords.length}개의 키워드가 생성되었습니다`,
    });

  } catch (error) {
    console.error('키워드 생성 오류:', error);
    return NextResponse.json(
      { error: '키워드 생성에 실패했습니다' },
      { status: 500 }
    );
  }
}