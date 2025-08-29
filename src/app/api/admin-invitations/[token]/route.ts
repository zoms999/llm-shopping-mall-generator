import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth-config';
import { prisma } from '@/lib/prisma';

export async function GET(
  request: NextRequest,
  { params }: { params: { token: string } }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json(
        { error: '로그인이 필요합니다' },
        { status: 401 }
      );
    }

    const { token } = params;

    // 초대 토큰 확인
    const invitation = await prisma.adminInvitation.findFirst({
      where: {
        token,
        acceptedAt: null,
        expiresAt: {
          gt: new Date(),
        },
      },
      include: {
        site: {
          select: {
            id: true,
            name: true,
            slug: true,
          },
        },
        inviter: {
          select: {
            email: true,
          },
        },
      },
    });

    if (!invitation) {
      return NextResponse.json(
        { error: '유효하지 않거나 만료된 초대입니다' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      invitation: {
        id: invitation.id,
        email: invitation.email,
        permissions: invitation.permissions,
        site: invitation.site,
        inviter: invitation.inviter,
        expiresAt: invitation.expiresAt,
        createdAt: invitation.createdAt,
      },
    });
  } catch (error) {
    console.error('Get invitation error:', error);
    return NextResponse.json(
      { error: '초대 정보 조회 중 오류가 발생했습니다' },
      { status: 500 }
    );
  }
}