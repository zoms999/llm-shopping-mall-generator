import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth-config';
import { prisma } from '@/lib/prisma';

export async function DELETE(
  request: NextRequest,
  { params }: { params: { siteId: string; adminId: string } }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json(
        { error: '로그인이 필요합니다' },
        { status: 401 }
      );
    }

    const { siteId, adminId } = params;

    // 사이트 소유권 확인
    const site = await prisma.site.findFirst({
      where: {
        id: siteId,
        ownerId: session.user.id,
      },
    });

    if (!site) {
      return NextResponse.json(
        { error: '사이트를 찾을 수 없거나 권한이 없습니다' },
        { status: 404 }
      );
    }

    // 삭제할 관리자 확인
    const targetAdmin = await prisma.siteAdmin.findFirst({
      where: {
        id: adminId,
        siteId,
      },
      include: {
        user: {
          select: {
            id: true,
            email: true,
          },
        },
      },
    });

    if (!targetAdmin) {
      return NextResponse.json(
        { error: '관리자를 찾을 수 없습니다' },
        { status: 404 }
      );
    }

    // 사이트 소유자는 삭제할 수 없음
    if (targetAdmin.role === 'OWNER') {
      return NextResponse.json(
        { error: '사이트 소유자는 삭제할 수 없습니다' },
        { status: 403 }
      );
    }

    // 자기 자신을 삭제하려는 경우 방지
    if (targetAdmin.userId === session.user.id) {
      return NextResponse.json(
        { error: '자기 자신의 관리자 권한은 삭제할 수 없습니다' },
        { status: 403 }
      );
    }

    // 관리자 삭제
    await prisma.siteAdmin.delete({
      where: {
        id: adminId,
      },
    });

    return NextResponse.json({
      message: '관리자가 성공적으로 제거되었습니다',
      removedAdmin: {
        id: targetAdmin.id,
        email: targetAdmin.user.email,
      },
    });
  } catch (error) {
    console.error('Delete admin error:', error);
    return NextResponse.json(
      { error: '관리자 제거 중 오류가 발생했습니다' },
      { status: 500 }
    );
  }
}

export async function GET(
  request: NextRequest,
  { params }: { params: { siteId: string; adminId: string } }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json(
        { error: '로그인이 필요합니다' },
        { status: 401 }
      );
    }

    const { siteId, adminId } = params;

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

    // 관리자 정보 조회
    const admin = await prisma.siteAdmin.findFirst({
      where: {
        id: adminId,
        siteId,
      },
      include: {
        user: {
          select: {
            id: true,
            email: true,
          },
        },
      },
    });

    if (!admin) {
      return NextResponse.json(
        { error: '관리자를 찾을 수 없습니다' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      admin: {
        id: admin.id,
        role: admin.role,
        permissions: admin.permissions,
        user: admin.user,
        createdAt: admin.createdAt,
      },
    });
  } catch (error) {
    console.error('Get admin error:', error);
    return NextResponse.json(
      { error: '관리자 정보 조회 중 오류가 발생했습니다' },
      { status: 500 }
    );
  }
}