import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authConfig } from '@/lib/auth-config';
import { prisma } from '@/lib/prisma';

// PATCH /api/sites/[siteId]/addresses/[addressId]/set-default - 기본 주소 설정
export async function PATCH(
  request: NextRequest,
  { params }: { params: { siteId: string; addressId: string } }
) {
  try {
    const session = await getServerSession(authConfig);
    if (!session?.user?.email) {
      return NextResponse.json({ error: '인증이 필요합니다' }, { status: 401 });
    }

    const { siteId, addressId } = params;

    // 사이트 소유권 또는 관리자 권한 확인
    const site = await prisma.site.findFirst({
      where: {
        id: siteId,
        OR: [
          { ownerId: session.user.id },
          {
            admins: {
              some: {
                user: { email: session.user.email },
                permissions: {
                  path: ['canManageSettings'],
                  equals: true,
                },
              },
            },
          },
        ],
      },
    });

    if (!site) {
      return NextResponse.json({ error: '사이트를 찾을 수 없거나 권한이 없습니다' }, { status: 404 });
    }

    // 주소 존재 확인
    const targetAddress = await prisma.address.findFirst({
      where: {
        id: addressId,
        siteId,
      },
    });

    if (!targetAddress) {
      return NextResponse.json({ error: '주소를 찾을 수 없습니다' }, { status: 404 });
    }

    // 트랜잭션으로 기본 주소 변경
    await prisma.$transaction(async (tx) => {
      // 같은 타입의 기존 기본 주소들을 모두 해제
      await tx.address.updateMany({
        where: {
          siteId,
          type: targetAddress.type,
          isDefault: true,
        },
        data: { isDefault: false },
      });

      // 선택한 주소를 기본 주소로 설정
      await tx.address.update({
        where: { id: addressId },
        data: { isDefault: true },
      });
    });

    // 업데이트된 주소 조회
    const updatedAddress = await prisma.address.findUnique({
      where: { id: addressId },
    });

    return NextResponse.json({ address: updatedAddress });
  } catch (error) {
    console.error('기본 주소 설정 오류:', error);
    return NextResponse.json({ error: '서버 오류가 발생했습니다' }, { status: 500 });
  }
}