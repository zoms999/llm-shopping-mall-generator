import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authConfig } from '@/lib/auth-config';
import { prisma } from '@/lib/prisma';
import { z } from 'zod';

const createAddressSchema = z.object({
  type: z.enum(['SHIPPING', 'RETURN']),
  name: z.string().min(1, '주소명을 입력해주세요'),
  address: z.string().min(1, '주소를 입력해주세요'),
  detailAddress: z.string().min(1, '상세주소를 입력해주세요'),
  postalCode: z.string().regex(/^\d{5}$/, '올바른 우편번호를 입력해주세요'),
  phone: z.string().regex(/^01[0-9]-\d{3,4}-\d{4}$/, '올바른 전화번호를 입력해주세요'),
  isDefault: z.boolean().optional().default(false),
});

// GET /api/sites/[siteId]/addresses - 주소 목록 조회
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ siteId: string }> }
) {
  try {
    const { siteId } = await params;
    const session = await getServerSession(authConfig);
    if (!session?.user?.email) {
      return NextResponse.json({ error: '인증이 필요합니다' }, { status: 401 });
    }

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

    // 주소 목록 조회
    const addresses = await prisma.address.findMany({
      where: { siteId },
      orderBy: [
        { isDefault: 'desc' },
        { type: 'asc' },
        { createdAt: 'desc' },
      ],
    });

    return NextResponse.json({ addresses });
  } catch (error) {
    console.error('주소 목록 조회 오류:', error);
    return NextResponse.json({ error: '서버 오류가 발생했습니다' }, { status: 500 });
  }
}

// POST /api/sites/[siteId]/addresses - 새 주소 추가
export async function POST(
  request: NextRequest,
  { params }: { params: { siteId: string } }
) {
  try {
    const session = await getServerSession(authConfig);
    if (!session?.user?.email) {
      return NextResponse.json({ error: '인증이 필요합니다' }, { status: 401 });
    }

    const { siteId } = params;
    const body = await request.json();

    // 입력 데이터 검증
    const validatedData = createAddressSchema.parse(body);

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

    // 기본 주소 설정 시 기존 기본 주소 해제
    if (validatedData.isDefault) {
      await prisma.address.updateMany({
        where: {
          siteId,
          type: validatedData.type,
          isDefault: true,
        },
        data: { isDefault: false },
      });
    }

    // 새 주소 생성
    const address = await prisma.address.create({
      data: {
        siteId,
        ...validatedData,
      },
    });

    return NextResponse.json({ address }, { status: 201 });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: '입력 데이터가 올바르지 않습니다', details: error.issues },
        { status: 400 }
      );
    }

    console.error('주소 생성 오류:', error);
    return NextResponse.json({ error: '서버 오류가 발생했습니다' }, { status: 500 });
  }
}