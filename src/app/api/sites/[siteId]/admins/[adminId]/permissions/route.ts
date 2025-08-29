import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth-config';
import { prisma } from '@/lib/prisma';
import { z } from 'zod';

const updatePermissionsSchema = z.object({
  permissions: z.object({
    canManageProducts: z.boolean(),
    canManageOrders: z.boolean(),
    canManageSettings: z.boolean(),
    canManageAdmins: z.boolean(),
  }),
});

export async function PATCH(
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
    const body = await request.json();
    const validatedData = updatePermissionsSchema.parse(body);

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

    // 수정할 관리자 확인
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

    // 사이트 소유자의 권한은 변경할 수 없음
    if (targetAdmin.role === 'OWNER') {
      return NextResponse.json(
        { error: '사이트 소유자의 권한은 변경할 수 없습니다' },
        { status: 403 }
      );
    }

    // 권한 업데이트
    const updatedAdmin = await prisma.siteAdmin.update({
      where: {
        id: adminId,
      },
      data: {
        permissions: validatedData.permissions,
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

    return NextResponse.json({
      message: '권한이 성공적으로 업데이트되었습니다',
      admin: {
        id: updatedAdmin.id,
        role: updatedAdmin.role,
        permissions: updatedAdmin.permissions,
        user: updatedAdmin.user,
        createdAt: updatedAdmin.createdAt,
      },
    });
  } catch (error) {
    console.error('Update permissions error:', error);
    
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: '입력 데이터가 올바르지 않습니다', details: error.errors },
        { status: 400 }
      );
    }

    return NextResponse.json(
      { error: '권한 업데이트 중 오류가 발생했습니다' },
      { status: 500 }
    );
  }
}