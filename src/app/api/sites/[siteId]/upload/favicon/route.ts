import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth-config';
import { prisma } from '@/lib/prisma';
import { writeFile, mkdir } from 'fs/promises';
import { join } from 'path';
import { existsSync } from 'fs';
import { 
  validateFileUpload, 
  generateFileHash, 
  logFileUpload,
  scanFileForViruses 
} from '@/lib/file-security';
import { 
  validateAdminPermission, 
  logSecurityEvent,
  createSecureResponse 
} from '@/lib/security';
import { 
  checkFileUploadRateLimit, 
  createRateLimitHeaders 
} from '@/lib/rate-limit';

export async function POST(
  request: NextRequest,
  { params }: { params: { siteId: string } }
) {
  let userId: string | undefined;
  let uploadResult: 'success' | 'blocked' | 'error' = 'error';
  let filename = '';
  let fileSize = 0;
  let fileHash = '';

  try {
    // Get user session
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      await logSecurityEvent('unknown', 'favicon_upload', `site:${params.siteId}`, 'denied', {
        reason: 'unauthenticated',
        ip: request.headers.get('x-forwarded-for') || 'unknown'
      });
      
      return createSecureResponse(
        { error: '인증이 필요합니다' },
        401
      );
    }

    // Get user ID
    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
      select: { id: true }
    });

    if (!user) {
      return createSecureResponse(
        { error: '사용자를 찾을 수 없습니다' },
        404
      );
    }

    userId = user.id;
    const { siteId } = params;

    // Check rate limits
    const rateLimitResult = checkFileUploadRateLimit(userId);
    if (!rateLimitResult.allowed) {
      await logSecurityEvent(userId, 'favicon_upload', `site:${siteId}`, 'denied', {
        reason: 'rate_limit_exceeded',
        ip: request.headers.get('x-forwarded-for') || 'unknown'
      });

      return createSecureResponse(
        { error: rateLimitResult.error },
        429,
        createRateLimitHeaders(rateLimitResult)
      );
    }

    // Enhanced admin permission validation
    const permissionResult = await validateAdminPermission(siteId, userId, 'canManageSettings');
    if (!permissionResult.success) {
      await logSecurityEvent(userId, 'favicon_upload', `site:${siteId}`, 'denied', {
        reason: 'insufficient_permissions',
        ip: request.headers.get('x-forwarded-for') || 'unknown'
      });

      return createSecureResponse(
        { error: permissionResult.error },
        permissionResult.statusCode || 403
      );
    }

    // Parse form data
    const formData = await request.formData();
    const fileEntry = formData.get('file') || formData.get('favicon');

    if (!fileEntry || typeof fileEntry === 'string') {
      return createSecureResponse(
        { error: '파비콘 파일이 필요합니다' },
        400
      );
    }

    const file = fileEntry as File;
    filename = file.name;
    fileSize = file.size;

    // Enhanced file security validation
    const validationResult = await validateFileUpload(file, 'favicon');
    if (!validationResult.success) {
      uploadResult = 'blocked';
      
      await logSecurityEvent(userId, 'favicon_upload', `site:${siteId}`, 'denied', {
        reason: 'file_validation_failed',
        error: validationResult.error,
        filename,
        fileSize,
        ip: request.headers.get('x-forwarded-for') || 'unknown'
      });

      logFileUpload(userId, filename, fileSize, '', 'blocked', validationResult.error);

      return createSecureResponse(
        { error: validationResult.error },
        400
      );
    }

    const sanitizedBuffer = validationResult.sanitizedBuffer!;
    fileHash = generateFileHash(sanitizedBuffer);

    // Additional virus scan
    const virusCheck = await scanFileForViruses(sanitizedBuffer);
    if (!virusCheck.clean) {
      uploadResult = 'blocked';
      
      await logSecurityEvent(userId, 'favicon_upload', `site:${siteId}`, 'denied', {
        reason: 'virus_detected',
        threat: virusCheck.threat,
        filename,
        fileSize,
        fileHash,
        ip: request.headers.get('x-forwarded-for') || 'unknown'
      });

      logFileUpload(userId, filename, fileSize, fileHash, 'blocked', virusCheck.threat);

      return createSecureResponse(
        { error: '보안 검사에서 위험 요소가 감지되었습니다' },
        400
      );
    }

    // Create upload directory if it doesn't exist
    const uploadDir = join(process.cwd(), 'public', 'uploads', 'favicons');
    if (!existsSync(uploadDir)) {
      await mkdir(uploadDir, { recursive: true });
    }

    // Generate secure filename
    const timestamp = Date.now();
    const secureFilename = `favicon-${siteId}-${timestamp}-${fileHash.slice(0, 8)}.png`;
    const filepath = join(uploadDir, secureFilename);

    // Save processed image
    await writeFile(filepath, sanitizedBuffer);

    // Generate public URL
    const faviconUrl = `/uploads/favicons/${secureFilename}`;

    // Update or create site settings
    await prisma.siteSettings.upsert({
      where: { siteId },
      update: { faviconUrl },
      create: {
        siteId,
        faviconUrl,
      }
    });

    uploadResult = 'success';

    // Log successful upload
    await logSecurityEvent(userId, 'favicon_upload', `site:${siteId}`, 'success', {
      filename: secureFilename,
      fileSize: validationResult.metadata?.processedSize,
      originalSize: validationResult.metadata?.originalSize,
      fileHash,
      ip: request.headers.get('x-forwarded-for') || 'unknown'
    });

    logFileUpload(userId, filename, fileSize, fileHash, 'success');

    return createSecureResponse({
      success: true,
      data: { 
        imageUrl: faviconUrl,
        metadata: validationResult.metadata
      },
      message: '파비콘이 성공적으로 업로드되었습니다'
    });

  } catch (error) {
    console.error('Favicon upload error:', error);

    if (userId) {
      await logSecurityEvent(userId, 'favicon_upload', `site:${params.siteId}`, 'error', {
        error: error instanceof Error ? error.message : 'unknown_error',
        filename,
        fileSize,
        fileHash,
        ip: request.headers.get('x-forwarded-for') || 'unknown'
      });

      if (filename) {
        logFileUpload(userId, filename, fileSize, fileHash, 'error', 
          error instanceof Error ? error.message : 'unknown_error');
      }
    }

    return createSecureResponse(
      { error: '파비콘 업로드 중 오류가 발생했습니다' },
      500
    );
  }
}