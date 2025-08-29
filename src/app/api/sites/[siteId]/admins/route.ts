import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authConfig } from '@/lib/auth-config';
import { prisma } from '@/lib/prisma';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ siteId: string }> }
) {
  try {
    const { siteId } = await params;
    const session = await getServerSession(authConfig);
    if (!session?.user?.email) {
      return NextResponse.json(
        { error: '로그인이 필요합니다' },
        { status: 401 }
      );
    }

    // 사이트 접근 권한 확인 (소유자 또는 관리자)
    const siteAccess = await prisma.site.findFirst({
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
    });

    if (!siteAccess) {
      return NextResponse.json(
        { error: '사이트를 찾을 수 없거나 권한이 없습니다' },
        { status: 404 }
      );
    }

    // 관리자 목록 조회
    const admins = await prisma.siteAdmin.findMany({
      where: {
        siteId,
      },
      include: {
        user: {
          select: {
            id: true,
            email: true,
          },
        },
        inviter: {
          select: {
            id: true,
            email: true,
          },
        },
      },
      orderBy: [
        { role: 'asc' }, // OWNER가 먼저 오도록
        { createdAt: 'asc' },
      ],
    });

    // 대기 중인 초대 목록도 함께 조회
    const pendingInvitations = await prisma.adminInvitation.findMany({
      where: {
        siteId,
        acceptedAt: null,
        expiresAt: {
          gt: new Date(),
        },
      },
      include: {
        inviter: {
          select: {
            id: true,
            email: true,
          },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
    });

    return NextResponse.json({
      admins: admins.map(admin => ({
        id: admin.id,
        role: admin.role,
        permissions: admin.permissions,
        user: admin.user,
        inviter: admin.inviter,
        createdAt: admin.createdAt,
      })),
      pendingInvitations: pendingInvitations.map(invitation => ({
        id: invitation.id,
        email: invitation.email,
        permissions: invitation.permissions,
        inviter: invitation.inviter,
        expiresAt: invitation.expiresAt,
        createdAt: invitation.createdAt,
      })),
    });
  } catch (error) {
    console.error('Get admins error:', error);
    return NextResponse.json(
      { error: '관리자 목록 조회 중 오류가 발생했습니다' },
      { status: 500 }
    );
  }
}