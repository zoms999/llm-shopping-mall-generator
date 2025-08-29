import nodemailer from 'nodemailer';

interface EmailConfig {
  host: string;
  port: number;
  secure: boolean;
  auth: {
    user: string;
    pass: string;
  };
}

interface AdminInvitationEmailData {
  inviterEmail: string;
  inviterName?: string;
  siteName: string;
  invitationToken: string;
  expiresAt: Date;
}

class EmailService {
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
      console.warn('Email configuration not found. Email features will be disabled.');
      return;
    }

    const config: EmailConfig = {
      host: emailHost,
      port: parseInt(emailPort),
      secure: parseInt(emailPort) === 465, // true for 465, false for other ports
      auth: {
        user: emailUser,
        pass: emailPass,
      },
    };

    this.transporter = nodemailer.createTransport(config);
  }

  async sendAdminInvitation(
    recipientEmail: string,
    data: AdminInvitationEmailData
  ): Promise<boolean> {
    if (!this.transporter) {
      console.error('Email transporter not configured');
      return false;
    }

    try {
      const invitationUrl = `${process.env.NEXTAUTH_URL}/admin-invitation/${data.invitationToken}`;
      const expiresAtFormatted = data.expiresAt.toLocaleDateString('ko-KR', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });

      const htmlContent = this.generateInvitationEmailHTML({
        inviterEmail: data.inviterEmail,
        inviterName: data.inviterName || data.inviterEmail,
        siteName: data.siteName,
        invitationUrl,
        expiresAt: expiresAtFormatted,
      });

      const textContent = this.generateInvitationEmailText({
        inviterEmail: data.inviterEmail,
        inviterName: data.inviterName || data.inviterEmail,
        siteName: data.siteName,
        invitationUrl,
        expiresAt: expiresAtFormatted,
      });

      const mailOptions = {
        from: `"${process.env.EMAIL_FROM_NAME || 'Q.Shop'}" <${process.env.EMAIL_USER}>`,
        to: recipientEmail,
        subject: `[Q.Shop] ${data.siteName} 사이트 관리자 초대`,
        text: textContent,
        html: htmlContent,
      };

      const result = await this.transporter.sendMail(mailOptions);
      console.log('Admin invitation email sent:', result.messageId);
      return true;
    } catch (error) {
      console.error('Failed to send admin invitation email:', error);
      return false;
    }
  }

  private generateInvitationEmailHTML(data: {
    inviterName: string;
    inviterEmail: string;
    siteName: string;
    invitationUrl: string;
    expiresAt: string;
  }): string {
    return `
<!DOCTYPE html>
<html lang="ko">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>관리자 초대</title>
    <style>
        body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
            line-height: 1.6;
            color: #333;
            max-width: 600px;
            margin: 0 auto;
            padding: 20px;
            background-color: #f5f5f5;
        }
        .container {
            background-color: white;
            padding: 40px;
            border-radius: 8px;
            box-shadow: 0 2px 10px rgba(0, 0, 0, 0.1);
        }
        .header {
            text-align: center;
            margin-bottom: 30px;
        }
        .logo {
            font-size: 24px;
            font-weight: bold;
            color: #2563eb;
            margin-bottom: 10px;
        }
        .title {
            font-size: 20px;
            font-weight: 600;
            color: #1f2937;
            margin-bottom: 20px;
        }
        .content {
            margin-bottom: 30px;
        }
        .site-name {
            font-weight: 600;
            color: #2563eb;
        }
        .inviter {
            font-weight: 500;
            color: #374151;
        }
        .cta-button {
            display: inline-block;
            background-color: #2563eb;
            color: white;
            padding: 12px 24px;
            text-decoration: none;
            border-radius: 6px;
            font-weight: 500;
            margin: 20px 0;
        }
        .cta-button:hover {
            background-color: #1d4ed8;
        }
        .expiry-notice {
            background-color: #fef3c7;
            border: 1px solid #f59e0b;
            border-radius: 6px;
            padding: 12px;
            margin: 20px 0;
            font-size: 14px;
        }
        .footer {
            margin-top: 30px;
            padding-top: 20px;
            border-top: 1px solid #e5e7eb;
            font-size: 14px;
            color: #6b7280;
            text-align: center;
        }
        .url-fallback {
            word-break: break-all;
            background-color: #f3f4f6;
            padding: 10px;
            border-radius: 4px;
            font-family: monospace;
            font-size: 12px;
            margin-top: 10px;
        }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <div class="logo">Q.Shop</div>
            <div class="title">사이트 관리자 초대</div>
        </div>
        
        <div class="content">
            <p>안녕하세요!</p>
            
            <p><span class="inviter">${data.inviterName} (${data.inviterEmail})</span>님이 
            <span class="site-name">${data.siteName}</span> 사이트의 관리자로 초대하셨습니다.</p>
            
            <p>아래 버튼을 클릭하여 초대를 수락하고 관리자 권한을 받으세요:</p>
            
            <div style="text-align: center;">
                <a href="${data.invitationUrl}" class="cta-button">초대 수락하기</a>
            </div>
            
            <div class="expiry-notice">
                <strong>⚠️ 중요:</strong> 이 초대는 <strong>${data.expiresAt}</strong>까지 유효합니다.
            </div>
            
            <p>버튼이 작동하지 않는 경우, 아래 링크를 복사하여 브라우저에 직접 입력해주세요:</p>
            <div class="url-fallback">${data.invitationUrl}</div>
        </div>
        
        <div class="footer">
            <p>이 이메일은 Q.Shop 시스템에서 자동으로 발송되었습니다.</p>
            <p>초대를 요청하지 않으셨다면 이 이메일을 무시해주세요.</p>
        </div>
    </div>
</body>
</html>`;
  }

  private generateInvitationEmailText(data: {
    inviterName: string;
    inviterEmail: string;
    siteName: string;
    invitationUrl: string;
    expiresAt: string;
  }): string {
    return `
Q.Shop - 사이트 관리자 초대

안녕하세요!

${data.inviterName} (${data.inviterEmail})님이 ${data.siteName} 사이트의 관리자로 초대하셨습니다.

아래 링크를 클릭하여 초대를 수락하고 관리자 권한을 받으세요:
${data.invitationUrl}

⚠️ 중요: 이 초대는 ${data.expiresAt}까지 유효합니다.

이 이메일은 Q.Shop 시스템에서 자동으로 발송되었습니다.
초대를 요청하지 않으셨다면 이 이메일을 무시해주세요.
`;
  }

  async verifyConnection(): Promise<boolean> {
    if (!this.transporter) {
      return false;
    }

    try {
      await this.transporter.verify();
      return true;
    } catch (error) {
      console.error('Email connection verification failed:', error);
      return false;
    }
  }
}

export const emailService = new EmailService();

// Generic sendEmail function
export async function sendEmail(options: {
  to: string;
  subject: string;
  html: string;
  text?: string;
}): Promise<boolean> {
  if (!emailService['transporter']) {
    console.error('Email transporter not configured');
    return false;
  }

  try {
    const mailOptions = {
      from: `"${process.env.EMAIL_FROM_NAME || 'Q.Shop'}" <${process.env.EMAIL_USER}>`,
      to: options.to,
      subject: options.subject,
      html: options.html,
      text: options.text || options.html.replace(/<[^>]*>/g, ''), // Strip HTML for text version
    };

    const result = await emailService['transporter'].sendMail(mailOptions);
    console.log('Email sent:', result.messageId);
    return true;
  } catch (error) {
    console.error('Failed to send email:', error);
    return false;
  }
}

// Export sendAdminInvitation for backward compatibility
export const sendAdminInvitation = emailService.sendAdminInvitation.bind(emailService);