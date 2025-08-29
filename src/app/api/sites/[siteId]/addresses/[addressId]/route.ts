import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authConfig } from '@/lib/auth-config';
import { prisma } from '@/lib/prisma';
import { z } from 'zod';

const updateAddressSchema = z.object({
  name: z.string().min(1, '주소명을 입력해주세요').optional(),
  address: z.string().min(1, '주소를 입력해주세요').optional(),
  detailAddress: z.string().min(1, '상세주소를 입력해주세요').optional(),
  postalCode: z.string().regex(/^\d{5}$/, '올바른 우편번호를 입력해주세요').optional(),
  phone: z.string().regex(/^01[0-9]-\d{3,4}-\d{4}$/, '올바른 전화번호를 입력해주세요').optional(),
});

// PATCH /api/sites/[siteId]/addresses/[addressId] - 주소 수정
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
    const body = await request.json();

    // 입력 데이터 검증
    const validatedData = updateAddressSchema.parse(body);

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
    const existingAddress = await prisma.address.findFirst({
      where: {
        id: addressId,
        siteId,
      },
    });

    if (!existingAddress) {
      return NextResponse.json({ error: '주소를 찾을 수 없습니다' }, { status: 404 });
    }

    // 주소 수정
    const updatedAddress = await prisma.address.update({
      where: { id: addressId },
      data: validatedData,
    });

    return NextResponse.json({ address: updatedAddress });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: '입력 데이터가 올바르지 않습니다', details: error.issues },
        { status: 400 }
      );
    }

    console.error('주소 수정 오류:', error);
    return NextResponse.json({ error: '서버 오류가 발생했습니다' }, { status: 500 });
  }
}

// DELETE /api/sites/[siteId]/addresses/[addressId] - 주소 삭제
export async function DELETE(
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
    const existingAddress = await prisma.address.findFirst({
      where: {
        id: addressId,
        siteId,
      },
    });

    if (!existingAddress) {
      return NextResponse.json({ error: '주소를 찾을 수 없습니다' }, { status: 404 });
    }

    // 주소 삭제
    await prisma.address.delete({
      where: { id: addressId },
    });

    return NextResponse.json({ message: '주소가 삭제되었습니다' });
  } catch (error) {
    console.error('주소 삭제 오류:', error);
    return NextResponse.json({ error: '서버 오류가 발생했습니다' }, { status: 500 });
  }
}