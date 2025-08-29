import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth-config';
import { prisma } from '@/lib/prisma';

export async function POST(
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
        site: true,
      },
    });

    if (!invitation) {
      return NextResponse.json(
        { error: '유효하지 않거나 만료된 초대입니다' },
        { status: 404 }
      );
    }

    // 초대받은 이메일과 현재 로그인한 사용자 이메일이 일치하는지 확인
    if (invitation.email !== session.user.email) {
      return NextResponse.json(
        { error: '초대받은 이메일과 로그인한 계정이 일치하지 않습니다' },
        { status: 403 }
      );
    }

    // 이미 관리자인지 확인
    const existingAdmin = await prisma.siteAdmin.findFirst({
      where: {
        siteId: invitation.siteId,
        userId: session.user.id,
      },
    });

    if (existingAdmin) {
      return NextResponse.json(
        { error: '이미 관리자로 등록되어 있습니다' },
        { status: 409 }
      );
    }

    // 트랜잭션으로 관리자 등록 및 초대 수락 처리
    const result = await prisma.$transaction(async (tx) => {
      // 관리자 등록
      const siteAdmin = await tx.siteAdmin.create({
        data: {
          siteId: invitation.siteId,
          userId: session.user.id,
          role: 'ADMIN',
          permissions: invitation.permissions as any,
          invitedBy: invitation.invitedBy,
        },
        include: {
          site: {
            select: {
              id: true,
              name: true,
              slug: true,
            },
          },
          user: {
            select: {
              id: true,
              email: true,
            },
          },
        },
      });

      // 초대 수락 처리
      await tx.adminInvitation.update({
        where: {
          id: invitation.id,
        },
        data: {
          acceptedAt: new Date(),
        },
      });

      return siteAdmin;
    });

    return NextResponse.json({
      message: '관리자 권한이 성공적으로 부여되었습니다',
      admin: {
        id: result.id,
        role: result.role,
        permissions: result.permissions,
        site: result.site,
        createdAt: result.createdAt,
      },
    });
  } catch (error) {
    console.error('Accept invitation error:', error);
    return NextResponse.json(
      { error: '초대 수락 중 오류가 발생했습니다' },
      { status: 500 }
    );
  }
}