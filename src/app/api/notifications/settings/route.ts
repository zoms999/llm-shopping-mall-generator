import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth-config';
import { prisma } from '@/lib/prisma';
import { z } from 'zod';

// 알림 설정 스키마
const notificationSettingsSchema = z.object({
  emailNotifications: z.object({
    orderCompleted: z.boolean().default(true),
    orderShipped: z.boolean().default(true),
    orderDelivered: z.boolean().default(true),
    orderCancelled: z.boolean().default(true),
    paymentCompleted: z.boolean().default(true),
    paymentFailed: z.boolean().default(true),
    adminInvited: z.boolean().default(true),
    adminPermissionChanged: z.boolean().default(true),
    stockLow: z.boolean().default(true),
    stockOut: z.boolean().default(true),
  }).optional(),
  inAppNotifications: z.object({
    orderCompleted: z.boolean().default(true),
    orderShipped: z.boolean().default(true),
    orderDelivered: z.boolean().default(true),
    orderCancelled: z.boolean().default(true),
    paymentCompleted: z.boolean().default(true),
    paymentFailed: z.boolean().default(true),
    adminInvited: z.boolean().default(true),
    adminPermissionChanged: z.boolean().default(true),
    stockLow: z.boolean().default(true),
    stockOut: z.boolean().default(true),
  }).optional(),
  smsNotifications: z.object({
    orderCompleted: z.boolean().default(false),
    orderShipped: z.boolean().default(false),
    orderDelivered: z.boolean().default(false),
    orderCancelled: z.boolean().default(false),
    paymentCompleted: z.boolean().default(false),
    paymentFailed: z.boolean().default(false),
    stockLow: z.boolean().default(false),
    stockOut: z.boolean().default(false),
  }).optional(),
});

// 알림 설정 조회 (GET)
export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: '인증이 필요합니다' }, { status: 401 });
    }

    // 사용자의 알림 설정 조회
    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: {
        id: true,
        email: true,
        notificationSettings: true,
      },
    });

    if (!user) {
      return NextResponse.json(
        { error: '사용자를 찾을 수 없습니다' },
        { status: 404 }
      );
    }

    // 기본 설정값
    const defaultSettings = {
      emailNotifications: {
        orderCompleted: true,
        orderShipped: true,
        orderDelivered: true,
        orderCancelled: true,
        paymentCompleted: true,
        paymentFailed: true,
        adminInvited: true,
        adminPermissionChanged: true,
        stockLow: true,
        stockOut: true,
      },
      inAppNotifications: {
        orderCompleted: true,
        orderShipped: true,
        orderDelivered: true,
        orderCancelled: true,
        paymentCompleted: true,
        paymentFailed: true,
        adminInvited: true,
        adminPermissionChanged: true,
        stockLow: true,
        stockOut: true,
      },
      smsNotifications: {
        orderCompleted: false,
        orderShipped: false,
        orderDelivered: false,
        orderCancelled: false,
        paymentCompleted: false,
        paymentFailed: false,
        stockLow: false,
        stockOut: false,
      },
    };

    // 저장된 설정과 기본 설정 병합
    const settings = {
      ...defaultSettings,
      ...(user.notificationSettings as any || {}),
    };

    return NextResponse.json({
      success: true,
      settings,
    });

  } catch (error) {
    console.error('알림 설정 조회 오류:', error);
    return NextResponse.json(
      { error: '알림 설정을 불러오는데 실패했습니다' },
      { status: 500 }
    );
  }
}

// 알림 설정 업데이트 (PATCH)
export async function PATCH(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: '인증이 필요합니다' }, { status: 401 });
    }

    const body = await request.json();

    // 입력 데이터 검증
    const validationResult = notificationSettingsSchema.safeParse(body);
    if (!validationResult.success) {
      return NextResponse.json(
        { 
          error: '입력 데이터가 올바르지 않습니다',
          details: validationResult.error.issues,
        },
        { status: 400 }
      );
    }

    const newSettings = validationResult.data;

    // 현재 설정 조회
    const currentUser = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { notificationSettings: true },
    });

    // 설정 병합
    const updatedSettings = {
      ...(currentUser?.notificationSettings as any || {}),
      ...newSettings,
    };

    // 사용자 설정 업데이트
    const updatedUser = await prisma.user.update({
      where: { id: session.user.id },
      data: {
        notificationSettings: updatedSettings,
      },
      select: {
        id: true,
        email: true,
        notificationSettings: true,
      },
    });

    return NextResponse.json({
      success: true,
      message: '알림 설정이 업데이트되었습니다',
      settings: updatedUser.notificationSettings,
    });

  } catch (error) {
    console.error('알림 설정 업데이트 오류:', error);
    return NextResponse.json(
      { error: '알림 설정 업데이트에 실패했습니다' },
      { status: 500 }
    );
  }
}