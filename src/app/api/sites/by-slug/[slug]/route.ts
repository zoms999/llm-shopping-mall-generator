import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET(
  request: NextRequest,
  { params }: { params: { slug: string } }
) {
  try {
    const { slug } = params;

    const site = await prisma.site.findUnique({
      where: { 
        slug,
        status: 'PUBLISHED', // 공개된 사이트만 조회
      },
      select: {
        id: true,
        name: true,
        slug: true,
        status: true,
      },
    });

    if (!site) {
      return NextResponse.json(
        { error: '사이트를 찾을 수 없습니다' },
        { status: 404 }
      );
    }

    return NextResponse.json(site);

  } catch (error) {
    console.error('사이트 조회 오류:', error);
    return NextResponse.json(
      { error: '사이트 조회에 실패했습니다' },
      { status: 500 }
    );
  }
}