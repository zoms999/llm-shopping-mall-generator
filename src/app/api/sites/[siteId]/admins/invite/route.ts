import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authConfig } from '@/lib/auth-config';
import { prisma } from '@/lib/prisma';
import { emailService } from '@/lib/email';
import { z } from 'zod';
import crypto from 'crypto';
import { triggerAdminInvitedNotification } from '@/lib/notification-triggers';

const inviteAdminSchema = z.object({
  email: z.string().email('유효한 이메일을 입력해주세요'),
  permissions: z.object({
    canManageProducts: z.boolean().default(false),
    canManageOrders: z.boolean().default(false),
    canManageSettings: z.boolean().default(false),
    canManageAdmins: z.boolean().default(false),
    canViewAnalytics: z.boolean().default(false),
  }),
});

export async function POST(
  request: NextRequest,
  { params }: { params: { siteId: string } }
) {
  try {
    const session = await getServerSession(authConfig);
    if (!session?.user?.email) {
      return NextResponse.json(
        { error: '로그인이 필요합니다' },
        { status: 401 }
      );
    }

    const { siteId } = params;
    const body = await request.json();
    const validatedData = inviteAdminSchema.parse(body);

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

    // 이미 관리자인지 확인
    const existingAdmin = await prisma.siteAdmin.findFirst({
      where: {
        siteId,
        user: {
          email: validatedData.email,
        },
      },
    });

    if (existingAdmin) {
      return NextResponse.json(
        { error: '이미 관리자로 등록된 사용자입니다' },
        { status: 409 }
      );
    }

    // 기존 초대가 있는지 확인
    const existingInvitation = await prisma.adminInvitation.findFirst({
      where: {
        siteId,
        email: validatedData.email,
        acceptedAt: null,
        expiresAt: {
          gt: new Date(),
        },
      },
    });

    if (existingInvitation) {
      return NextResponse.json(
        { error: '이미 초대가 발송된 사용자입니다' },
        { status: 409 }
      );
    }

    // 초대 토큰 생성
    const token = crypto.randomBytes(32).toString('hex');
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7); // 7일 후 만료

    // 초대 생성
    const invitation = await prisma.adminInvitation.create({
      data: {
        siteId,
        email: validatedData.email,
        token,
        permissions: validatedData.permissions,
        invitedBy: session.user.id,
        expiresAt,
      },
      include: {
        site: true,
        inviter: {
          select: {
            email: true,
          },
        },
      },
    });

    // 새로운 알림 시스템을 통한 초대 알림
    try {
      await triggerAdminInvitedNotification(
        validatedData.email,
        session.user.id,
        siteId,
        token,
        expiresAt
      );
    } catch (notificationError) {
      console.error('관리자 초대 알림 발송 오류:', notificationError);
    }

    // 기존 이메일 시스템도 백업으로 유지
    try {
      const emailSent = await emailService.sendAdminInvitation(
        validatedData.email,
        {
          inviterEmail: invitation.inviter.email,
          siteName: invitation.site.name,
          invitationToken: token,
          expiresAt: expiresAt,
        }
      );

      if (!emailSent) {
        console.warn('Failed to send invitation email, but invitation was created');
      }
    } catch (emailError) {
      console.error('Email sending error:', emailError);
      // 이메일 발송 실패해도 초대는 생성된 상태로 유지
    }

    return NextResponse.json({
      message: '초대가 성공적으로 발송되었습니다',
      invitation: {
        id: invitation.id,
        email: invitation.email,
        permissions: invitation.permissions,
        expiresAt: invitation.expiresAt,
        createdAt: invitation.createdAt,
      },
    });
  } catch (error) {
    console.error('Admin invitation error:', error);
    
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: '입력 데이터가 올바르지 않습니다', details: error.issues },
        { status: 400 }
      );
    }

    return NextResponse.json(
      { error: '초대 발송 중 오류가 발생했습니다' },
      { status: 500 }
    );
  }
}