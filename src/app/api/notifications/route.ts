import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth-config';
import { prisma } from '@/lib/prisma';
import { z } from 'zod';

// 알림 조회 쿼리 스키마
const notificationQuerySchema = z.object({
  page: z.string().optional().default('1'),
  limit: z.string().optional().default('20'),
  unreadOnly: z.string().optional().default('false'),
  siteId: z.string().optional(),
});

// 알림 목록 조회 (GET)
export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: '인증이 필요합니다' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const queryResult = notificationQuerySchema.safeParse({
      page: searchParams.get('page'),
      limit: searchParams.get('limit'),
      unreadOnly: searchParams.get('unreadOnly'),
      siteId: searchParams.get('siteId'),
    });

    if (!queryResult.success) {
      return NextResponse.json(
        { error: '잘못된 쿼리 파라미터입니다' },
        { status: 400 }
      );
    }

    const { page, limit, unreadOnly, siteId } = queryResult.data;
    const pageNum = parseInt(page);
    const limitNum = parseInt(limit);
    const skip = (pageNum - 1) * limitNum;

    // 알림 조회 조건 설정
    const where: any = {
      userId: session.user.id,
    };

    if (unreadOnly === 'true') {
      where.isRead = false;
    }

    if (siteId) {
      where.siteId = siteId;
    }

    // 알림 목록 조회
    const [notifications, totalCount] = await Promise.all([
      prisma.notification.findMany({
        where,
        orderBy: {
          createdAt: 'desc',
        },
        skip,
        take: limitNum,
        include: {
          site: {
            select: {
              id: true,
              name: true,
              slug: true,
            },
          },
          order: {
            select: {
              id: true,
              customerName: true,
              totalAmount: true,
            },
          },
          product: {
            select: {
              id: true,
              title: true,
              stock: true,
            },
          },
        },
      }),
      prisma.notification.count({ where }),
    ]);

    // 읽지 않은 알림 수 조회
    const unreadCount = await prisma.notification.count({
      where: {
        userId: session.user.id,
        isRead: false,
      },
    });

    return NextResponse.json({
      success: true,
      notifications: notifications.map(notification => ({
        id: notification.id,
        type: notification.type,
        title: notification.title,
        message: notification.message,
        data: notification.data,
        isRead: notification.isRead,
        createdAt: notification.createdAt,
        readAt: notification.readAt,
        site: notification.site,
        order: notification.order,
        product: notification.product,
      })),
      pagination: {
        page: pageNum,
        limit: limitNum,
        total: totalCount,
        totalPages: Math.ceil(totalCount / limitNum),
      },
      unreadCount,
    });

  } catch (error) {
    console.error('알림 조회 오류:', error);
    return NextResponse.json(
      { error: '알림을 불러오는데 실패했습니다' },
      { status: 500 }
    );
  }
}

// 알림 읽음 처리 (PATCH)
export async function PATCH(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: '인증이 필요합니다' }, { status: 401 });
    }

    const body = await request.json();
    const { notificationIds, markAsRead = true } = body;

    if (!Array.isArray(notificationIds) || notificationIds.length === 0) {
      return NextResponse.json(
        { error: '알림 ID 목록이 필요합니다' },
        { status: 400 }
      );
    }

    // 사용자의 알림인지 확인
    const notifications = await prisma.notification.findMany({
      where: {
        id: { in: notificationIds },
        userId: session.user.id,
      },
    });

    if (notifications.length !== notificationIds.length) {
      return NextResponse.json(
        { error: '일부 알림을 찾을 수 없거나 권한이 없습니다' },
        { status: 404 }
      );
    }

    // 읽음 상태 업데이트
    const updatedNotifications = await prisma.notification.updateMany({
      where: {
        id: { in: notificationIds },
        userId: session.user.id,
      },
      data: {
        isRead: markAsRead,
        readAt: markAsRead ? new Date() : null,
      },
    });

    return NextResponse.json({
      success: true,
      message: `${updatedNotifications.count}개의 알림이 ${markAsRead ? '읽음' : '읽지 않음'}으로 처리되었습니다`,
      updatedCount: updatedNotifications.count,
    });

  } catch (error) {
    console.error('알림 상태 업데이트 오류:', error);
    return NextResponse.json(
      { error: '알림 상태 업데이트에 실패했습니다' },
      { status: 500 }
    );
  }
}

// 알림 삭제 (DELETE)
export async function DELETE(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: '인증이 필요합니다' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const notificationIds = searchParams.get('ids')?.split(',') || [];
    const deleteAll = searchParams.get('deleteAll') === 'true';

    if (!deleteAll && notificationIds.length === 0) {
      return NextResponse.json(
        { error: '삭제할 알림 ID가 필요합니다' },
        { status: 400 }
      );
    }

    let deletedCount = 0;

    if (deleteAll) {
      // 모든 알림 삭제
      const result = await prisma.notification.deleteMany({
        where: {
          userId: session.user.id,
        },
      });
      deletedCount = result.count;
    } else {
      // 특정 알림들 삭제
      const result = await prisma.notification.deleteMany({
        where: {
          id: { in: notificationIds },
          userId: session.user.id,
        },
      });
      deletedCount = result.count;
    }

    return NextResponse.json({
      success: true,
      message: `${deletedCount}개의 알림이 삭제되었습니다`,
      deletedCount,
    });

  } catch (error) {
    console.error('알림 삭제 오류:', error);
    return NextResponse.json(
      { error: '알림 삭제에 실패했습니다' },
      { status: 500 }
    );
  }
}