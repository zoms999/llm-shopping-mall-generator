import { prisma } from './prisma';
import { 
  notificationSystem, 
  NotificationType, 
  NotificationChannel, 
  NotificationPriority,
  type NotificationData 
} from './notification-system';

/**
 * 주문 완료 알림 발송
 */
export async function triggerOrderCompletedNotification(orderId: string): Promise<void> {
  try {
    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: {
        site: true,
        items: {
          include: {
            product: true,
          },
        },
      },
    });

    if (!order) {
      console.error('Order not found:', orderId);
      return;
    }

    const notificationData: NotificationData = {
      type: NotificationType.ORDER_COMPLETED,
      recipient: {
        email: order.customerEmail,
        name: order.customerName,
      },
      data: {
        orderNumber: order.id,
        customerName: order.customerName,
        totalAmount: order.totalAmount,
        siteName: order.site.name,
        items: order.items.map(item => ({
          name: item.product.title,
          quantity: item.quantity,
          price: item.price,
        })),
      },
      channels: [NotificationChannel.EMAIL],
      priority: NotificationPriority.HIGH,
      siteId: order.siteId,
      orderId: order.id,
    };

    await notificationSystem.sendNotification(notificationData);
  } catch (error) {
    console.error('Failed to trigger order completed notification:', error);
  }
}

/**
 * 배송 시작 알림 발송
 */
export async function triggerOrderShippedNotification(orderId: string): Promise<void> {
  try {
    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: {
        site: true,
        shipping: true,
      },
    });

    if (!order || !order.shipping) {
      console.error('Order or shipping info not found:', orderId);
      return;
    }

    const notificationData: NotificationData = {
      type: NotificationType.ORDER_SHIPPED,
      recipient: {
        email: order.customerEmail,
        name: order.customerName,
      },
      data: {
        orderNumber: order.id,
        customerName: order.customerName,
        trackingNumber: order.shipping.trackingNumber,
        courier: order.shipping.carrier,
        siteName: order.site.name,
      },
      channels: [NotificationChannel.EMAIL],
      priority: NotificationPriority.HIGH,
      siteId: order.siteId,
      orderId: order.id,
    };

    await notificationSystem.sendNotification(notificationData);
  } catch (error) {
    console.error('Failed to trigger order shipped notification:', error);
  }
}

/**
 * 배송 완료 알림 발송
 */
export async function triggerOrderDeliveredNotification(orderId: string): Promise<void> {
  try {
    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: {
        site: true,
      },
    });

    if (!order) {
      console.error('Order not found:', orderId);
      return;
    }

    const notificationData: NotificationData = {
      type: NotificationType.ORDER_DELIVERED,
      recipient: {
        email: order.customerEmail,
        name: order.customerName,
      },
      data: {
        orderNumber: order.id,
        customerName: order.customerName,
        siteName: order.site.name,
      },
      channels: [NotificationChannel.EMAIL],
      priority: NotificationPriority.NORMAL,
      siteId: order.siteId,
      orderId: order.id,
    };

    await notificationSystem.sendNotification(notificationData);
  } catch (error) {
    console.error('Failed to trigger order delivered notification:', error);
  }
}

/**
 * 주문 취소 알림 발송
 */
export async function triggerOrderCancelledNotification(
  orderId: string, 
  reason: string, 
  refundAmount: number
): Promise<void> {
  try {
    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: {
        site: true,
      },
    });

    if (!order) {
      console.error('Order not found:', orderId);
      return;
    }

    const notificationData: NotificationData = {
      type: NotificationType.ORDER_CANCELLED,
      recipient: {
        email: order.customerEmail,
        name: order.customerName,
      },
      data: {
        orderNumber: order.id,
        customerName: order.customerName,
        reason,
        refundAmount,
        siteName: order.site.name,
      },
      channels: [NotificationChannel.EMAIL],
      priority: NotificationPriority.HIGH,
      siteId: order.siteId,
      orderId: order.id,
    };

    await notificationSystem.sendNotification(notificationData);
  } catch (error) {
    console.error('Failed to trigger order cancelled notification:', error);
  }
}

/**
 * 결제 완료 알림 발송
 */
export async function triggerPaymentCompletedNotification(orderId: string): Promise<void> {
  try {
    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: {
        site: true,
        payment: true,
      },
    });

    if (!order || !order.payment) {
      console.error('Order or payment not found:', orderId);
      return;
    }

    const notificationData: NotificationData = {
      type: NotificationType.PAYMENT_COMPLETED,
      recipient: {
        email: order.customerEmail,
        name: order.customerName,
      },
      data: {
        orderNumber: order.id,
        customerName: order.customerName,
        paymentMethod: order.payment.method,
        amount: order.payment.amount,
        siteName: order.site.name,
      },
      channels: [NotificationChannel.EMAIL],
      priority: NotificationPriority.HIGH,
      siteId: order.siteId,
      orderId: order.id,
    };

    await notificationSystem.sendNotification(notificationData);
  } catch (error) {
    console.error('Failed to trigger payment completed notification:', error);
  }
}

/**
 * 결제 실패 알림 발송
 */
export async function triggerPaymentFailedNotification(
  orderId: string, 
  reason: string
): Promise<void> {
  try {
    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: {
        site: true,
      },
    });

    if (!order) {
      console.error('Order not found:', orderId);
      return;
    }

    const notificationData: NotificationData = {
      type: NotificationType.PAYMENT_FAILED,
      recipient: {
        email: order.customerEmail,
        name: order.customerName,
      },
      data: {
        orderNumber: order.id,
        customerName: order.customerName,
        reason,
        siteName: order.site.name,
      },
      channels: [NotificationChannel.EMAIL],
      priority: NotificationPriority.URGENT,
      siteId: order.siteId,
      orderId: order.id,
    };

    await notificationSystem.sendNotification(notificationData);
  } catch (error) {
    console.error('Failed to trigger payment failed notification:', error);
  }
}

/**
 * 관리자 초대 알림 발송
 */
export async function triggerAdminInvitedNotification(
  recipientEmail: string,
  inviterUserId: string,
  siteId: string,
  invitationToken: string,
  expiresAt: Date
): Promise<void> {
  try {
    const inviter = await prisma.user.findUnique({
      where: { id: inviterUserId },
    });

    const site = await prisma.site.findUnique({
      where: { id: siteId },
    });

    if (!inviter || !site) {
      console.error('Inviter or site not found:', { inviterUserId, siteId });
      return;
    }

    const invitationUrl = `${process.env.NEXTAUTH_URL}/admin-invitation/${invitationToken}`;
    const expiresAtFormatted = expiresAt.toLocaleDateString('ko-KR', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });

    const notificationData: NotificationData = {
      type: NotificationType.ADMIN_INVITED,
      recipient: {
        email: recipientEmail,
      },
      data: {
        inviterName: inviter.email,
        siteName: site.name,
        invitationUrl,
        expiresAt: expiresAtFormatted,
      },
      channels: [NotificationChannel.EMAIL],
      priority: NotificationPriority.HIGH,
      siteId,
    };

    await notificationSystem.sendNotification(notificationData);
  } catch (error) {
    console.error('Failed to trigger admin invited notification:', error);
  }
}

/**
 * 관리자 권한 변경 알림 발송
 */
export async function triggerAdminPermissionChangedNotification(
  adminUserId: string,
  siteId: string,
  permissions: string[],
  changedByUserId: string
): Promise<void> {
  try {
    const admin = await prisma.user.findUnique({
      where: { id: adminUserId },
    });

    const site = await prisma.site.findUnique({
      where: { id: siteId },
    });

    const changedBy = await prisma.user.findUnique({
      where: { id: changedByUserId },
    });

    if (!admin || !site || !changedBy) {
      console.error('Admin, site, or changer not found:', { adminUserId, siteId, changedByUserId });
      return;
    }

    const notificationData: NotificationData = {
      type: NotificationType.ADMIN_PERMISSION_CHANGED,
      recipient: {
        email: admin.email,
        userId: admin.id,
      },
      data: {
        adminName: admin.email,
        siteName: site.name,
        permissions,
        changedBy: changedBy.email,
      },
      channels: [NotificationChannel.EMAIL, NotificationChannel.IN_APP],
      priority: NotificationPriority.NORMAL,
      siteId,
    };

    await notificationSystem.sendNotification(notificationData);
  } catch (error) {
    console.error('Failed to trigger admin permission changed notification:', error);
  }
}

/**
 * 재고 부족 알림 발송
 */
export async function triggerStockLowNotification(productId: string): Promise<void> {
  try {
    const product = await prisma.product.findUnique({
      where: { id: productId },
      include: {
        site: {
          include: {
            owner: true,
            admins: {
              include: {
                user: true,
              },
            },
          },
        },
      },
    });

    if (!product) {
      console.error('Product not found:', productId);
      return;
    }

    // 사이트 소유자와 관리자들에게 알림 발송
    const recipients = [product.site.owner];
    product.site.admins.forEach(admin => {
      if (admin.user) {
        recipients.push(admin.user);
      }
    });

    for (const recipient of recipients) {
      const notificationData: NotificationData = {
        type: NotificationType.STOCK_LOW,
        recipient: {
          email: recipient.email,
          userId: recipient.id,
        },
        data: {
          productName: product.title,
          currentStock: product.stock,
          threshold: product.lowStockAlert || 5,
          siteName: product.site.name,
        },
        channels: [NotificationChannel.EMAIL, NotificationChannel.IN_APP],
        priority: NotificationPriority.HIGH,
        siteId: product.siteId,
        productId: product.id,
      };

      await notificationSystem.sendNotification(notificationData);
    }
  } catch (error) {
    console.error('Failed to trigger stock low notification:', error);
  }
}

/**
 * 재고 소진 알림 발송
 */
export async function triggerStockOutNotification(productId: string): Promise<void> {
  try {
    const product = await prisma.product.findUnique({
      where: { id: productId },
      include: {
        site: {
          include: {
            owner: true,
            admins: {
              include: {
                user: true,
              },
            },
          },
        },
      },
    });

    if (!product) {
      console.error('Product not found:', productId);
      return;
    }

    // 사이트 소유자와 관리자들에게 알림 발송
    const recipients = [product.site.owner];
    product.site.admins.forEach(admin => {
      if (admin.user) {
        recipients.push(admin.user);
      }
    });

    for (const recipient of recipients) {
      const notificationData: NotificationData = {
        type: NotificationType.STOCK_OUT,
        recipient: {
          email: recipient.email,
          userId: recipient.id,
        },
        data: {
          productName: product.title,
          siteName: product.site.name,
        },
        channels: [NotificationChannel.EMAIL, NotificationChannel.IN_APP],
        priority: NotificationPriority.URGENT,
        siteId: product.siteId,
        productId: product.id,
      };

      await notificationSystem.sendNotification(notificationData);
    }
  } catch (error) {
    console.error('Failed to trigger stock out notification:', error);
  }
}

/**
 * 재고 변경 시 자동 알림 체크
 */
export async function checkAndTriggerStockNotifications(
  productId: string,
  oldStock: number,
  newStock: number
): Promise<void> {
  try {
    const product = await prisma.product.findUnique({
      where: { id: productId },
    });

    if (!product) {
      return;
    }

    const threshold = product.lowStockAlert || 5;

    // 재고 소진 알림 (0개가 된 경우)
    if (oldStock > 0 && newStock === 0) {
      await triggerStockOutNotification(productId);
    }
    // 재고 부족 알림 (임계값 이하로 떨어진 경우)
    else if (oldStock > threshold && newStock <= threshold && newStock > 0) {
      await triggerStockLowNotification(productId);
    }
  } catch (error) {
    console.error('Failed to check and trigger stock notifications:', error);
  }
}

/**
 * 사이트 게시 알림 발송
 */
export async function triggerSitePublishedNotification(siteId: string): Promise<void> {
  try {
    const site = await prisma.site.findUnique({
      where: { id: siteId },
      include: {
        owner: true,
        admins: {
          include: {
            user: true,
          },
        },
      },
    });

    if (!site) {
      console.error('Site not found:', siteId);
      return;
    }

    // 사이트 소유자와 관리자들에게 알림 발송
    const recipients = [site.owner];
    site.admins.forEach(admin => {
      if (admin.user) {
        recipients.push(admin.user);
      }
    });

    for (const recipient of recipients) {
      const notificationData: NotificationData = {
        type: NotificationType.SITE_PUBLISHED,
        recipient: {
          email: recipient.email,
          userId: recipient.id,
        },
        data: {
          siteName: site.name,
          siteUrl: `${process.env.NEXTAUTH_URL}/site/${site.slug}`,
        },
        channels: [NotificationChannel.EMAIL, NotificationChannel.IN_APP],
        priority: NotificationPriority.NORMAL,
        siteId: site.id,
      };

      await notificationSystem.sendNotification(notificationData);
    }
  } catch (error) {
    console.error('Failed to trigger site published notification:', error);
  }
}

/**
 * 주문 상태 변경 시 자동 알림 트리거
 */
export async function triggerOrderStatusChangeNotification(
  orderId: string,
  oldStatus: string,
  newStatus: string
): Promise<void> {
  try {
    switch (newStatus) {
      case 'COMPLETED':
        if (oldStatus !== 'COMPLETED') {
          await triggerOrderCompletedNotification(orderId);
        }
        break;
      case 'SHIPPED':
        if (oldStatus !== 'SHIPPED') {
          await triggerOrderShippedNotification(orderId);
        }
        break;
      case 'DELIVERED':
        if (oldStatus !== 'DELIVERED') {
          await triggerOrderDeliveredNotification(orderId);
        }
        break;
      case 'CANCELED':
        if (oldStatus !== 'CANCELED') {
          // 취소 사유와 환불 금액은 별도로 전달받아야 함
          await triggerOrderCancelledNotification(orderId, '주문 취소', 0);
        }
        break;
    }
  } catch (error) {
    console.error('Failed to trigger order status change notification:', error);
  }
}