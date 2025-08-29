import nodemailer from 'nodemailer';
import { prisma } from './prisma';

// 알림 타입 정의
export enum NotificationType {
  ORDER_COMPLETED = 'ORDER_COMPLETED',
  ORDER_SHIPPED = 'ORDER_SHIPPED',
  ORDER_DELIVERED = 'ORDER_DELIVERED',
  ORDER_CANCELLED = 'ORDER_CANCELLED',
  PAYMENT_COMPLETED = 'PAYMENT_COMPLETED',
  PAYMENT_FAILED = 'PAYMENT_FAILED',
  ADMIN_INVITED = 'ADMIN_INVITED',
  ADMIN_PERMISSION_CHANGED = 'ADMIN_PERMISSION_CHANGED',
  ADMIN_REMOVED = 'ADMIN_REMOVED',
  STOCK_LOW = 'STOCK_LOW',
  STOCK_OUT = 'STOCK_OUT',
  SITE_PUBLISHED = 'SITE_PUBLISHED',
  SITE_UNPUBLISHED = 'SITE_UNPUBLISHED',
}

// 알림 채널 정의
export enum NotificationChannel {
  EMAIL = 'EMAIL',
  SMS = 'SMS',
  PUSH = 'PUSH',
  IN_APP = 'IN_APP',
}

// 알림 우선순위
export enum NotificationPriority {
  LOW = 'LOW',
  NORMAL = 'NORMAL',
  HIGH = 'HIGH',
  URGENT = 'URGENT',
}

// 알림 데이터 인터페이스
export interface NotificationData {
  type: NotificationType;
  recipient: {
    email: string;
    name?: string;
    phone?: string;
    userId?: string;
  };
  data: Record<string, any>;
  channels: NotificationChannel[];
  priority: NotificationPriority;
  siteId?: string;
  orderId?: string;
  productId?: string;
  scheduledAt?: Date;
}

// 이메일 템플릿 데이터
export interface EmailTemplateData {
  subject: string;
  htmlContent: string;
  textContent: string;
}

// 알림 시스템 클래스
export class NotificationSystem {
  private transporter: nodemailer.Transporter | null = null;

  constructor() {
    this.initializeTransporter();
  }

  private initializeTransporter() {
    const emailHost = process.env.EMAIL_HOST;
    const emailPort = process.env.EMAIL_PORT;
    const emailUser = process.env.EMAIL_USER;
    const emailPass = process.env.EMAIL_PASS;

    if (!emailHost || !emailPort || !emailUser || !emailPass) {
      console.warn('Email configuration not found. Email notifications will be disabled.');
      return;
    }

    this.transporter = nodemailer.createTransport({
      host: emailHost,
      port: parseInt(emailPort),
      secure: parseInt(emailPort) === 465,
      auth: {
        user: emailUser,
        pass: emailPass,
      },
    });
  }

  /**
   * 알림 발송 메인 함수
   */
  async sendNotification(notificationData: NotificationData): Promise<{
    success: boolean;
    results: Record<NotificationChannel, boolean>;
    errors: string[];
  }> {
    const results: Record<NotificationChannel, boolean> = {} as any;
    const errors: string[] = [];

    // 각 채널별로 알림 발송
    for (const channel of notificationData.channels) {
      try {
        let success = false;

        switch (channel) {
          case NotificationChannel.EMAIL:
            success = await this.sendEmailNotification(notificationData);
            break;
          case NotificationChannel.SMS:
            success = await this.sendSMSNotification(notificationData);
            break;
          case NotificationChannel.PUSH:
            success = await this.sendPushNotification(notificationData);
            break;
          case NotificationChannel.IN_APP:
            success = await this.sendInAppNotification(notificationData);
            break;
        }

        results[channel] = success;
      } catch (error) {
        results[channel] = false;
        errors.push(`${channel}: ${error instanceof Error ? error.message : '알 수 없는 오류'}`);
      }
    }

    // 알림 로그 저장
    await this.logNotification(notificationData, results, errors);

    return {
      success: Object.values(results).some(result => result),
      results,
      errors,
    };
  }

  /**
   * 이메일 알림 발송
   */
  private async sendEmailNotification(data: NotificationData): Promise<boolean> {
    if (!this.transporter) {
      throw new Error('Email transporter not configured');
    }

    const template = await this.generateEmailTemplate(data);
    
    const mailOptions = {
      from: `"${process.env.EMAIL_FROM_NAME || 'Q.Shop'}" <${process.env.EMAIL_USER}>`,
      to: data.recipient.email,
      subject: template.subject,
      text: template.textContent,
      html: template.htmlContent,
    };

    try {
      const result = await this.transporter.sendMail(mailOptions);
      console.log(`Email notification sent: ${result.messageId}`);
      return true;
    } catch (error) {
      console.error('Failed to send email notification:', error);
      throw error;
    }
  }

  /**
   * SMS 알림 발송 (향후 구현)
   */
  private async sendSMSNotification(data: NotificationData): Promise<boolean> {
    // SMS 서비스 연동 (예: 네이버 클라우드 플랫폼, AWS SNS 등)
    console.log('SMS notification (not implemented):', data.type);
    return false;
  }

  /**
   * 푸시 알림 발송 (향후 구현)
   */
  private async sendPushNotification(data: NotificationData): Promise<boolean> {
    // 푸시 알림 서비스 연동 (예: Firebase Cloud Messaging)
    console.log('Push notification (not implemented):', data.type);
    return false;
  }

  /**
   * 인앱 알림 발송
   */
  private async sendInAppNotification(data: NotificationData): Promise<boolean> {
    try {
      // 데이터베이스에 인앱 알림 저장
      if (data.recipient.userId) {
        await prisma.notification.create({
          data: {
            userId: data.recipient.userId,
            type: data.type,
            title: this.getNotificationTitle(data.type),
            message: this.getNotificationMessage(data.type, data.data),
            data: data.data,
            isRead: false,
            siteId: data.siteId,
            orderId: data.orderId,
            productId: data.productId,
          },
        });
        return true;
      }
      return false;
    } catch (error) {
      console.error('Failed to send in-app notification:', error);
      throw error;
    }
  }

  /**
   * 이메일 템플릿 생성
   */
  private async generateEmailTemplate(data: NotificationData): Promise<EmailTemplateData> {
    switch (data.type) {
      case NotificationType.ORDER_COMPLETED:
        return this.generateOrderCompletedTemplate(data);
      case NotificationType.ORDER_SHIPPED:
        return this.generateOrderShippedTemplate(data);
      case NotificationType.ORDER_DELIVERED:
        return this.generateOrderDeliveredTemplate(data);
      case NotificationType.ORDER_CANCELLED:
        return this.generateOrderCancelledTemplate(data);
      case NotificationType.PAYMENT_COMPLETED:
        return this.generatePaymentCompletedTemplate(data);
      case NotificationType.PAYMENT_FAILED:
        return this.generatePaymentFailedTemplate(data);
      case NotificationType.ADMIN_INVITED:
        return this.generateAdminInvitedTemplate(data);
      case NotificationType.ADMIN_PERMISSION_CHANGED:
        return this.generateAdminPermissionChangedTemplate(data);
      case NotificationType.STOCK_LOW:
        return this.generateStockLowTemplate(data);
      case NotificationType.STOCK_OUT:
        return this.generateStockOutTemplate(data);
      default:
        return this.generateDefaultTemplate(data);
    }
  }

  /**
   * 주문 완료 이메일 템플릿
   */
  private generateOrderCompletedTemplate(data: NotificationData): EmailTemplateData {
    const { orderNumber, customerName, totalAmount, items, siteName } = data.data;

    const subject = `[${siteName}] 주문이 완료되었습니다 (주문번호: ${orderNumber})`;

    const htmlContent = `
<!DOCTYPE html>
<html lang="ko">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>주문 완료</title>
    <style>
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px; background-color: #f5f5f5; }
        .container { background-color: white; padding: 40px; border-radius: 8px; box-shadow: 0 2px 10px rgba(0, 0, 0, 0.1); }
        .header { text-align: center; margin-bottom: 30px; }
        .logo { font-size: 24px; font-weight: bold; color: #2563eb; margin-bottom: 10px; }
        .title { font-size: 20px; font-weight: 600; color: #1f2937; margin-bottom: 20px; }
        .order-info { background-color: #f8fafc; padding: 20px; border-radius: 6px; margin: 20px 0; }
        .order-number { font-size: 18px; font-weight: 600; color: #2563eb; }
        .items-table { width: 100%; border-collapse: collapse; margin: 20px 0; }
        .items-table th, .items-table td { padding: 12px; text-align: left; border-bottom: 1px solid #e5e7eb; }
        .items-table th { background-color: #f9fafb; font-weight: 600; }
        .total-amount { font-size: 18px; font-weight: 600; color: #dc2626; text-align: right; margin-top: 10px; }
        .footer { margin-top: 30px; padding-top: 20px; border-top: 1px solid #e5e7eb; font-size: 14px; color: #6b7280; text-align: center; }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <div class="logo">${siteName}</div>
            <div class="title">주문이 완료되었습니다</div>
        </div>
        
        <div class="order-info">
            <div class="order-number">주문번호: ${orderNumber}</div>
            <p>안녕하세요 ${customerName}님,</p>
            <p>주문해 주셔서 감사합니다. 주문이 성공적으로 완료되었습니다.</p>
        </div>
        
        <table class="items-table">
            <thead>
                <tr>
                    <th>상품명</th>
                    <th>수량</th>
                    <th>가격</th>
                </tr>
            </thead>
            <tbody>
                ${items.map((item: any) => `
                    <tr>
                        <td>${item.name}</td>
                        <td>${item.quantity}개</td>
                        <td>${item.price.toLocaleString()}원</td>
                    </tr>
                `).join('')}
            </tbody>
        </table>
        
        <div class="total-amount">
            총 결제금액: ${totalAmount.toLocaleString()}원
        </div>
        
        <div class="footer">
            <p>배송 준비가 완료되면 별도로 안내드리겠습니다.</p>
            <p>문의사항이 있으시면 고객센터로 연락해주세요.</p>
        </div>
    </div>
</body>
</html>`;

    const textContent = `
${siteName} - 주문 완료

안녕하세요 ${customerName}님,

주문해 주셔서 감사합니다. 주문이 성공적으로 완료되었습니다.

주문번호: ${orderNumber}
총 결제금액: ${totalAmount.toLocaleString()}원

주문 상품:
${items.map((item: any) => `- ${item.name} (${item.quantity}개) - ${item.price.toLocaleString()}원`).join('\n')}

배송 준비가 완료되면 별도로 안내드리겠습니다.
문의사항이 있으시면 고객센터로 연락해주세요.
`;

    return { subject, htmlContent, textContent };
  }

  /**
   * 배송 시작 이메일 템플릿
   */
  private generateOrderShippedTemplate(data: NotificationData): EmailTemplateData {
    const { orderNumber, customerName, trackingNumber, courier, siteName } = data.data;

    const subject = `[${siteName}] 상품이 발송되었습니다 (주문번호: ${orderNumber})`;

    const htmlContent = `
<!DOCTYPE html>
<html lang="ko">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>배송 시작</title>
    <style>
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px; background-color: #f5f5f5; }
        .container { background-color: white; padding: 40px; border-radius: 8px; box-shadow: 0 2px 10px rgba(0, 0, 0, 0.1); }
        .header { text-align: center; margin-bottom: 30px; }
        .logo { font-size: 24px; font-weight: bold; color: #2563eb; margin-bottom: 10px; }
        .title { font-size: 20px; font-weight: 600; color: #1f2937; margin-bottom: 20px; }
        .shipping-info { background-color: #ecfdf5; padding: 20px; border-radius: 6px; margin: 20px 0; border-left: 4px solid #10b981; }
        .tracking-number { font-size: 18px; font-weight: 600; color: #059669; }
        .footer { margin-top: 30px; padding-top: 20px; border-top: 1px solid #e5e7eb; font-size: 14px; color: #6b7280; text-align: center; }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <div class="logo">${siteName}</div>
            <div class="title">상품이 발송되었습니다</div>
        </div>
        
        <div class="shipping-info">
            <p>안녕하세요 ${customerName}님,</p>
            <p>주문하신 상품이 발송되었습니다.</p>
            
            <div style="margin: 20px 0;">
                <strong>주문번호:</strong> ${orderNumber}<br>
                <strong>택배사:</strong> ${courier}<br>
                <div class="tracking-number">운송장번호: ${trackingNumber}</div>
            </div>
            
            <p>위 운송장번호로 배송 현황을 확인하실 수 있습니다.</p>
        </div>
        
        <div class="footer">
            <p>배송 관련 문의사항이 있으시면 고객센터로 연락해주세요.</p>
        </div>
    </div>
</body>
</html>`;

    const textContent = `
${siteName} - 상품 발송

안녕하세요 ${customerName}님,

주문하신 상품이 발송되었습니다.

주문번호: ${orderNumber}
택배사: ${courier}
운송장번호: ${trackingNumber}

위 운송장번호로 배송 현황을 확인하실 수 있습니다.
배송 관련 문의사항이 있으시면 고객센터로 연락해주세요.
`;

    return { subject, htmlContent, textContent };
  }

  /**
   * 배송 완료 이메일 템플릿
   */
  private generateOrderDeliveredTemplate(data: NotificationData): EmailTemplateData {
    const { orderNumber, customerName, siteName } = data.data;

    const subject = `[${siteName}] 배송이 완료되었습니다 (주문번호: ${orderNumber})`;

    const htmlContent = `
<!DOCTYPE html>
<html lang="ko">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>배송 완료</title>
    <style>
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px; background-color: #f5f5f5; }
        .container { background-color: white; padding: 40px; border-radius: 8px; box-shadow: 0 2px 10px rgba(0, 0, 0, 0.1); }
        .header { text-align: center; margin-bottom: 30px; }
        .logo { font-size: 24px; font-weight: bold; color: #2563eb; margin-bottom: 10px; }
        .title { font-size: 20px; font-weight: 600; color: #1f2937; margin-bottom: 20px; }
        .delivery-info { background-color: #f0f9ff; padding: 20px; border-radius: 6px; margin: 20px 0; border-left: 4px solid #0ea5e9; }
        .footer { margin-top: 30px; padding-top: 20px; border-top: 1px solid #e5e7eb; font-size: 14px; color: #6b7280; text-align: center; }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <div class="logo">${siteName}</div>
            <div class="title">배송이 완료되었습니다</div>
        </div>
        
        <div class="delivery-info">
            <p>안녕하세요 ${customerName}님,</p>
            <p>주문하신 상품의 배송이 완료되었습니다.</p>
            
            <div style="margin: 20px 0;">
                <strong>주문번호:</strong> ${orderNumber}
            </div>
            
            <p>상품을 잘 받으셨는지 확인 부탁드립니다.</p>
            <p>만족스러운 쇼핑이셨기를 바랍니다!</p>
        </div>
        
        <div class="footer">
            <p>상품에 문제가 있거나 문의사항이 있으시면 고객센터로 연락해주세요.</p>
            <p>리뷰 작성으로 다른 고객들에게 도움을 주세요.</p>
        </div>
    </div>
</body>
</html>`;

    const textContent = `
${siteName} - 배송 완료

안녕하세요 ${customerName}님,

주문하신 상품의 배송이 완료되었습니다.

주문번호: ${orderNumber}

상품을 잘 받으셨는지 확인 부탁드립니다.
만족스러운 쇼핑이셨기를 바랍니다!

상품에 문제가 있거나 문의사항이 있으시면 고객센터로 연락해주세요.
리뷰 작성으로 다른 고객들에게 도움을 주세요.
`;

    return { subject, htmlContent, textContent };
  }

  /**
   * 주문 취소 이메일 템플릿
   */
  private generateOrderCancelledTemplate(data: NotificationData): EmailTemplateData {
    const { orderNumber, customerName, reason, refundAmount, siteName } = data.data;

    const subject = `[${siteName}] 주문이 취소되었습니다 (주문번호: ${orderNumber})`;

    const htmlContent = `
<!DOCTYPE html>
<html lang="ko">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>주문 취소</title>
    <style>
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px; background-color: #f5f5f5; }
        .container { background-color: white; padding: 40px; border-radius: 8px; box-shadow: 0 2px 10px rgba(0, 0, 0, 0.1); }
        .header { text-align: center; margin-bottom: 30px; }
        .logo { font-size: 24px; font-weight: bold; color: #2563eb; margin-bottom: 10px; }
        .title { font-size: 20px; font-weight: 600; color: #1f2937; margin-bottom: 20px; }
        .cancel-info { background-color: #fef2f2; padding: 20px; border-radius: 6px; margin: 20px 0; border-left: 4px solid #ef4444; }
        .refund-amount { font-size: 18px; font-weight: 600; color: #dc2626; }
        .footer { margin-top: 30px; padding-top: 20px; border-top: 1px solid #e5e7eb; font-size: 14px; color: #6b7280; text-align: center; }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <div class="logo">${siteName}</div>
            <div class="title">주문이 취소되었습니다</div>
        </div>
        
        <div class="cancel-info">
            <p>안녕하세요 ${customerName}님,</p>
            <p>주문이 취소되었습니다.</p>
            
            <div style="margin: 20px 0;">
                <strong>주문번호:</strong> ${orderNumber}<br>
                <strong>취소 사유:</strong> ${reason}<br>
                <div class="refund-amount">환불 금액: ${refundAmount.toLocaleString()}원</div>
            </div>
            
            <p>환불은 결제 수단에 따라 3-7일 내에 처리됩니다.</p>
        </div>
        
        <div class="footer">
            <p>환불 관련 문의사항이 있으시면 고객센터로 연락해주세요.</p>
        </div>
    </div>
</body>
</html>`;

    const textContent = `
${siteName} - 주문 취소

안녕하세요 ${customerName}님,

주문이 취소되었습니다.

주문번호: ${orderNumber}
취소 사유: ${reason}
환불 금액: ${refundAmount.toLocaleString()}원

환불은 결제 수단에 따라 3-7일 내에 처리됩니다.
환불 관련 문의사항이 있으시면 고객센터로 연락해주세요.
`;

    return { subject, htmlContent, textContent };
  }

  /**
   * 결제 완료 이메일 템플릿
   */
  private generatePaymentCompletedTemplate(data: NotificationData): EmailTemplateData {
    const { orderNumber, customerName, paymentMethod, amount, siteName } = data.data;

    const subject = `[${siteName}] 결제가 완료되었습니다 (주문번호: ${orderNumber})`;

    const htmlContent = `
<!DOCTYPE html>
<html lang="ko">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>결제 완료</title>
    <style>
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px; background-color: #f5f5f5; }
        .container { background-color: white; padding: 40px; border-radius: 8px; box-shadow: 0 2px 10px rgba(0, 0, 0, 0.1); }
        .header { text-align: center; margin-bottom: 30px; }
        .logo { font-size: 24px; font-weight: bold; color: #2563eb; margin-bottom: 10px; }
        .title { font-size: 20px; font-weight: 600; color: #1f2937; margin-bottom: 20px; }
        .payment-info { background-color: #f0fdf4; padding: 20px; border-radius: 6px; margin: 20px 0; border-left: 4px solid #22c55e; }
        .amount { font-size: 18px; font-weight: 600; color: #16a34a; }
        .footer { margin-top: 30px; padding-top: 20px; border-top: 1px solid #e5e7eb; font-size: 14px; color: #6b7280; text-align: center; }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <div class="logo">${siteName}</div>
            <div class="title">결제가 완료되었습니다</div>
        </div>
        
        <div class="payment-info">
            <p>안녕하세요 ${customerName}님,</p>
            <p>결제가 성공적으로 완료되었습니다.</p>
            
            <div style="margin: 20px 0;">
                <strong>주문번호:</strong> ${orderNumber}<br>
                <strong>결제 수단:</strong> ${paymentMethod}<br>
                <div class="amount">결제 금액: ${amount.toLocaleString()}원</div>
            </div>
            
            <p>주문 처리를 시작하겠습니다.</p>
        </div>
        
        <div class="footer">
            <p>결제 관련 문의사항이 있으시면 고객센터로 연락해주세요.</p>
        </div>
    </div>
</body>
</html>`;

    const textContent = `
${siteName} - 결제 완료

안녕하세요 ${customerName}님,

결제가 성공적으로 완료되었습니다.

주문번호: ${orderNumber}
결제 수단: ${paymentMethod}
결제 금액: ${amount.toLocaleString()}원

주문 처리를 시작하겠습니다.
결제 관련 문의사항이 있으시면 고객센터로 연락해주세요.
`;

    return { subject, htmlContent, textContent };
  }

  /**
   * 결제 실패 이메일 템플릿
   */
  private generatePaymentFailedTemplate(data: NotificationData): EmailTemplateData {
    const { orderNumber, customerName, reason, siteName } = data.data;

    const subject = `[${siteName}] 결제에 실패했습니다 (주문번호: ${orderNumber})`;

    const htmlContent = `
<!DOCTYPE html>
<html lang="ko">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>결제 실패</title>
    <style>
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px; background-color: #f5f5f5; }
        .container { background-color: white; padding: 40px; border-radius: 8px; box-shadow: 0 2px 10px rgba(0, 0, 0, 0.1); }
        .header { text-align: center; margin-bottom: 30px; }
        .logo { font-size: 24px; font-weight: bold; color: #2563eb; margin-bottom: 10px; }
        .title { font-size: 20px; font-weight: 600; color: #1f2937; margin-bottom: 20px; }
        .failure-info { background-color: #fef2f2; padding: 20px; border-radius: 6px; margin: 20px 0; border-left: 4px solid #ef4444; }
        .footer { margin-top: 30px; padding-top: 20px; border-top: 1px solid #e5e7eb; font-size: 14px; color: #6b7280; text-align: center; }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <div class="logo">${siteName}</div>
            <div class="title">결제에 실패했습니다</div>
        </div>
        
        <div class="failure-info">
            <p>안녕하세요 ${customerName}님,</p>
            <p>결제 처리 중 문제가 발생했습니다.</p>
            
            <div style="margin: 20px 0;">
                <strong>주문번호:</strong> ${orderNumber}<br>
                <strong>실패 사유:</strong> ${reason}
            </div>
            
            <p>다시 시도해 주시거나 다른 결제 수단을 이용해 주세요.</p>
        </div>
        
        <div class="footer">
            <p>결제 관련 문의사항이 있으시면 고객센터로 연락해주세요.</p>
        </div>
    </div>
</body>
</html>`;

    const textContent = `
${siteName} - 결제 실패

안녕하세요 ${customerName}님,

결제 처리 중 문제가 발생했습니다.

주문번호: ${orderNumber}
실패 사유: ${reason}

다시 시도해 주시거나 다른 결제 수단을 이용해 주세요.
결제 관련 문의사항이 있으시면 고객센터로 연락해주세요.
`;

    return { subject, htmlContent, textContent };
  }

  /**
   * 관리자 초대 이메일 템플릿
   */
  private generateAdminInvitedTemplate(data: NotificationData): EmailTemplateData {
    const { inviterName, siteName, invitationUrl, expiresAt } = data.data;

    const subject = `[Q.Shop] ${siteName} 사이트 관리자 초대`;

    const htmlContent = `
<!DOCTYPE html>
<html lang="ko">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>관리자 초대</title>
    <style>
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px; background-color: #f5f5f5; }
        .container { background-color: white; padding: 40px; border-radius: 8px; box-shadow: 0 2px 10px rgba(0, 0, 0, 0.1); }
        .header { text-align: center; margin-bottom: 30px; }
        .logo { font-size: 24px; font-weight: bold; color: #2563eb; margin-bottom: 10px; }
        .title { font-size: 20px; font-weight: 600; color: #1f2937; margin-bottom: 20px; }
        .cta-button { display: inline-block; background-color: #2563eb; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: 500; margin: 20px 0; }
        .expiry-notice { background-color: #fef3c7; border: 1px solid #f59e0b; border-radius: 6px; padding: 12px; margin: 20px 0; font-size: 14px; }
        .footer { margin-top: 30px; padding-top: 20px; border-top: 1px solid #e5e7eb; font-size: 14px; color: #6b7280; text-align: center; }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <div class="logo">Q.Shop</div>
            <div class="title">사이트 관리자 초대</div>
        </div>
        
        <div>
            <p>안녕하세요!</p>
            <p><strong>${inviterName}</strong>님이 <strong>${siteName}</strong> 사이트의 관리자로 초대하셨습니다.</p>
            <p>아래 버튼을 클릭하여 초대를 수락하고 관리자 권한을 받으세요:</p>
            
            <div style="text-align: center;">
                <a href="${invitationUrl}" class="cta-button">초대 수락하기</a>
            </div>
            
            <div class="expiry-notice">
                <strong>⚠️ 중요:</strong> 이 초대는 <strong>${expiresAt}</strong>까지 유효합니다.
            </div>
        </div>
        
        <div class="footer">
            <p>이 이메일은 Q.Shop 시스템에서 자동으로 발송되었습니다.</p>
        </div>
    </div>
</body>
</html>`;

    const textContent = `
Q.Shop - 사이트 관리자 초대

안녕하세요!

${inviterName}님이 ${siteName} 사이트의 관리자로 초대하셨습니다.

아래 링크를 클릭하여 초대를 수락하고 관리자 권한을 받으세요:
${invitationUrl}

⚠️ 중요: 이 초대는 ${expiresAt}까지 유효합니다.

이 이메일은 Q.Shop 시스템에서 자동으로 발송되었습니다.
`;

    return { subject, htmlContent, textContent };
  }

  /**
   * 관리자 권한 변경 이메일 템플릿
   */
  private generateAdminPermissionChangedTemplate(data: NotificationData): EmailTemplateData {
    const { adminName, siteName, permissions, changedBy } = data.data;

    const subject = `[${siteName}] 관리자 권한이 변경되었습니다`;

    const htmlContent = `
<!DOCTYPE html>
<html lang="ko">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>권한 변경</title>
    <style>
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px; background-color: #f5f5f5; }
        .container { background-color: white; padding: 40px; border-radius: 8px; box-shadow: 0 2px 10px rgba(0, 0, 0, 0.1); }
        .header { text-align: center; margin-bottom: 30px; }
        .logo { font-size: 24px; font-weight: bold; color: #2563eb; margin-bottom: 10px; }
        .title { font-size: 20px; font-weight: 600; color: #1f2937; margin-bottom: 20px; }
        .permission-info { background-color: #f0f9ff; padding: 20px; border-radius: 6px; margin: 20px 0; border-left: 4px solid #0ea5e9; }
        .footer { margin-top: 30px; padding-top: 20px; border-top: 1px solid #e5e7eb; font-size: 14px; color: #6b7280; text-align: center; }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <div class="logo">${siteName}</div>
            <div class="title">관리자 권한이 변경되었습니다</div>
        </div>
        
        <div class="permission-info">
            <p>안녕하세요 ${adminName}님,</p>
            <p><strong>${siteName}</strong> 사이트에서 귀하의 관리자 권한이 변경되었습니다.</p>
            
            <div style="margin: 20px 0;">
                <strong>변경자:</strong> ${changedBy}<br>
                <strong>현재 권한:</strong><br>
                ${permissions.map((perm: string) => `• ${perm}`).join('<br>')}
            </div>
        </div>
        
        <div class="footer">
            <p>권한 변경에 대한 문의사항이 있으시면 사이트 소유자에게 연락해주세요.</p>
        </div>
    </div>
</body>
</html>`;

    const textContent = `
${siteName} - 관리자 권한 변경

안녕하세요 ${adminName}님,

${siteName} 사이트에서 귀하의 관리자 권한이 변경되었습니다.

변경자: ${changedBy}
현재 권한:
${permissions.map((perm: string) => `• ${perm}`).join('\n')}

권한 변경에 대한 문의사항이 있으시면 사이트 소유자에게 연락해주세요.
`;

    return { subject, htmlContent, textContent };
  }

  /**
   * 재고 부족 알림 템플릿
   */
  private generateStockLowTemplate(data: NotificationData): EmailTemplateData {
    const { productName, currentStock, threshold, siteName } = data.data;

    const subject = `[${siteName}] 재고 부족 알림: ${productName}`;

    const htmlContent = `
<!DOCTYPE html>
<html lang="ko">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>재고 부족 알림</title>
    <style>
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px; background-color: #f5f5f5; }
        .container { background-color: white; padding: 40px; border-radius: 8px; box-shadow: 0 2px 10px rgba(0, 0, 0, 0.1); }
        .header { text-align: center; margin-bottom: 30px; }
        .logo { font-size: 24px; font-weight: bold; color: #2563eb; margin-bottom: 10px; }
        .title { font-size: 20px; font-weight: 600; color: #1f2937; margin-bottom: 20px; }
        .warning-info { background-color: #fef3c7; padding: 20px; border-radius: 6px; margin: 20px 0; border-left: 4px solid #f59e0b; }
        .stock-number { font-size: 18px; font-weight: 600; color: #d97706; }
        .footer { margin-top: 30px; padding-top: 20px; border-top: 1px solid #e5e7eb; font-size: 14px; color: #6b7280; text-align: center; }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <div class="logo">${siteName}</div>
            <div class="title">재고 부족 알림</div>
        </div>
        
        <div class="warning-info">
            <p><strong>${productName}</strong>의 재고가 부족합니다.</p>
            
            <div style="margin: 20px 0;">
                <strong>상품명:</strong> ${productName}<br>
                <div class="stock-number">현재 재고: ${currentStock}개</div>
                <strong>알림 기준:</strong> ${threshold}개 이하
            </div>
            
            <p>재고를 보충해 주세요.</p>
        </div>
        
        <div class="footer">
            <p>재고 관리는 상품 관리 페이지에서 할 수 있습니다.</p>
        </div>
    </div>
</body>
</html>`;

    const textContent = `
${siteName} - 재고 부족 알림

${productName}의 재고가 부족합니다.

상품명: ${productName}
현재 재고: ${currentStock}개
알림 기준: ${threshold}개 이하

재고를 보충해 주세요.
재고 관리는 상품 관리 페이지에서 할 수 있습니다.
`;

    return { subject, htmlContent, textContent };
  }

  /**
   * 재고 소진 알림 템플릿
   */
  private generateStockOutTemplate(data: NotificationData): EmailTemplateData {
    const { productName, siteName } = data.data;

    const subject = `[${siteName}] 재고 소진 알림: ${productName}`;

    const htmlContent = `
<!DOCTYPE html>
<html lang="ko">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>재고 소진 알림</title>
    <style>
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px; background-color: #f5f5f5; }
        .container { background-color: white; padding: 40px; border-radius: 8px; box-shadow: 0 2px 10px rgba(0, 0, 0, 0.1); }
        .header { text-align: center; margin-bottom: 30px; }
        .logo { font-size: 24px; font-weight: bold; color: #2563eb; margin-bottom: 10px; }
        .title { font-size: 20px; font-weight: 600; color: #1f2937; margin-bottom: 20px; }
        .danger-info { background-color: #fef2f2; padding: 20px; border-radius: 6px; margin: 20px 0; border-left: 4px solid #ef4444; }
        .footer { margin-top: 30px; padding-top: 20px; border-top: 1px solid #e5e7eb; font-size: 14px; color: #6b7280; text-align: center; }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <div class="logo">${siteName}</div>
            <div class="title">재고 소진 알림</div>
        </div>
        
        <div class="danger-info">
            <p><strong>${productName}</strong>의 재고가 모두 소진되었습니다.</p>
            
            <div style="margin: 20px 0;">
                <strong>상품명:</strong> ${productName}<br>
                <strong style="color: #dc2626;">현재 재고: 0개</strong>
            </div>
            
            <p>즉시 재고를 보충하거나 상품을 비활성화해 주세요.</p>
        </div>
        
        <div class="footer">
            <p>재고 관리는 상품 관리 페이지에서 할 수 있습니다.</p>
        </div>
    </div>
</body>
</html>`;

    const textContent = `
${siteName} - 재고 소진 알림

${productName}의 재고가 모두 소진되었습니다.

상품명: ${productName}
현재 재고: 0개

즉시 재고를 보충하거나 상품을 비활성화해 주세요.
재고 관리는 상품 관리 페이지에서 할 수 있습니다.
`;

    return { subject, htmlContent, textContent };
  }

  /**
   * 기본 알림 템플릿
   */
  private generateDefaultTemplate(data: NotificationData): EmailTemplateData {
    const subject = `알림: ${this.getNotificationTitle(data.type)}`;

    const htmlContent = `
<!DOCTYPE html>
<html lang="ko">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>알림</title>
    <style>
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px; background-color: #f5f5f5; }
        .container { background-color: white; padding: 40px; border-radius: 8px; box-shadow: 0 2px 10px rgba(0, 0, 0, 0.1); }
        .header { text-align: center; margin-bottom: 30px; }
        .logo { font-size: 24px; font-weight: bold; color: #2563eb; margin-bottom: 10px; }
        .title { font-size: 20px; font-weight: 600; color: #1f2937; margin-bottom: 20px; }
        .content { background-color: #f8fafc; padding: 20px; border-radius: 6px; margin: 20px 0; }
        .footer { margin-top: 30px; padding-top: 20px; border-top: 1px solid #e5e7eb; font-size: 14px; color: #6b7280; text-align: center; }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <div class="logo">Q.Shop</div>
            <div class="title">${this.getNotificationTitle(data.type)}</div>
        </div>
        
        <div class="content">
            <p>안녕하세요 ${data.recipient.name || data.recipient.email}님,</p>
            <p>${this.getNotificationMessage(data.type, data.data)}</p>
        </div>
        
        <div class="footer">
            <p>이 이메일은 Q.Shop 시스템에서 자동으로 발송되었습니다.</p>
        </div>
    </div>
</body>
</html>`;

    const textContent = `
${this.getNotificationTitle(data.type)}

안녕하세요 ${data.recipient.name || data.recipient.email}님,

${this.getNotificationMessage(data.type, data.data)}

이 이메일은 Q.Shop 시스템에서 자동으로 발송되었습니다.
`;

    return { subject, htmlContent, textContent };
  }

  /**
   * 알림 타입별 제목 반환
   */
  private getNotificationTitle(type: NotificationType): string {
    const titles: Record<NotificationType, string> = {
      [NotificationType.ORDER_COMPLETED]: '주문이 완료되었습니다',
      [NotificationType.ORDER_SHIPPED]: '상품이 발송되었습니다',
      [NotificationType.ORDER_DELIVERED]: '배송이 완료되었습니다',
      [NotificationType.ORDER_CANCELLED]: '주문이 취소되었습니다',
      [NotificationType.PAYMENT_COMPLETED]: '결제가 완료되었습니다',
      [NotificationType.PAYMENT_FAILED]: '결제에 실패했습니다',
      [NotificationType.ADMIN_INVITED]: '관리자로 초대되었습니다',
      [NotificationType.ADMIN_PERMISSION_CHANGED]: '관리자 권한이 변경되었습니다',
      [NotificationType.ADMIN_REMOVED]: '관리자에서 제외되었습니다',
      [NotificationType.STOCK_LOW]: '재고가 부족합니다',
      [NotificationType.STOCK_OUT]: '재고가 소진되었습니다',
      [NotificationType.SITE_PUBLISHED]: '사이트가 게시되었습니다',
      [NotificationType.SITE_UNPUBLISHED]: '사이트가 비공개되었습니다',
    };

    return titles[type] || '알림';
  }

  /**
   * 알림 타입별 메시지 반환
   */
  private getNotificationMessage(type: NotificationType, data: Record<string, any>): string {
    switch (type) {
      case NotificationType.ORDER_COMPLETED:
        return `주문번호 ${data.orderNumber}의 주문이 완료되었습니다.`;
      case NotificationType.ORDER_SHIPPED:
        return `주문번호 ${data.orderNumber}의 상품이 발송되었습니다. 운송장번호: ${data.trackingNumber}`;
      case NotificationType.ORDER_DELIVERED:
        return `주문번호 ${data.orderNumber}의 배송이 완료되었습니다.`;
      case NotificationType.ORDER_CANCELLED:
        return `주문번호 ${data.orderNumber}이 취소되었습니다.`;
      case NotificationType.PAYMENT_COMPLETED:
        return `주문번호 ${data.orderNumber}의 결제가 완료되었습니다.`;
      case NotificationType.PAYMENT_FAILED:
        return `주문번호 ${data.orderNumber}의 결제에 실패했습니다.`;
      case NotificationType.ADMIN_INVITED:
        return `${data.siteName} 사이트의 관리자로 초대되었습니다.`;
      case NotificationType.ADMIN_PERMISSION_CHANGED:
        return `${data.siteName} 사이트에서 관리자 권한이 변경되었습니다.`;
      case NotificationType.ADMIN_REMOVED:
        return `${data.siteName} 사이트의 관리자에서 제외되었습니다.`;
      case NotificationType.STOCK_LOW:
        return `${data.productName}의 재고가 부족합니다. (현재: ${data.currentStock}개)`;
      case NotificationType.STOCK_OUT:
        return `${data.productName}의 재고가 모두 소진되었습니다.`;
      case NotificationType.SITE_PUBLISHED:
        return `${data.siteName} 사이트가 게시되었습니다.`;
      case NotificationType.SITE_UNPUBLISHED:
        return `${data.siteName} 사이트가 비공개되었습니다.`;
      default:
        return '새로운 알림이 있습니다.';
    }
  }

  /**
   * 알림 로그 저장
   */
  private async logNotification(
    data: NotificationData,
    results: Record<NotificationChannel, boolean>,
    errors: string[]
  ): Promise<void> {
    try {
      await prisma.notificationLog.create({
        data: {
          type: data.type,
          recipientEmail: data.recipient.email,
          channels: data.channels,
          results,
          errors: errors.length > 0 ? errors : undefined,
          siteId: data.siteId,
          orderId: data.orderId,
          productId: data.productId,
        },
      });
    } catch (error) {
      console.error('Failed to log notification:', error);
    }
  }
}

// 알림 시스템 인스턴스 생성 및 내보내기
export const notificationSystem = new NotificationSystem();