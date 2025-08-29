import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth-config';
import { prisma } from '@/lib/prisma';
import sharp from 'sharp';
import { writeFile, mkdir } from 'fs/promises';
import { join } from 'path';
import { existsSync } from 'fs';

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB for OG images
const ALLOWED_TYPES = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp'];
const OG_WIDTH = 1200; // Standard OG image width
const OG_HEIGHT = 630; // Standard OG image height

export async function POST(
  request: NextRequest,
  { params }: { params: { siteId: string } }
) {
  try {
    // Get user session
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json(
        { error: '인증이 필요합니다' },
        { status: 401 }
      );
    }

    const { siteId } = params;

    // Verify site ownership or admin access
    const site = await prisma.site.findFirst({
      where: {
        id: siteId,
        OR: [
          { owner: { email: session.user.email } },
          {
            admins: {
              some: {
                user: { email: session.user.email },
                permissions: {
                  path: ['canManageSettings'],
                  equals: true
                }
              }
            }
          }
        ]
      }
    });

    if (!site) {
      return NextResponse.json(
        { error: '사이트를 찾을 수 없거나 권한이 없습니다' },
        { status: 403 }
      );
    }

    // Parse form data
    const formData = await request.formData();
    const fileEntry = formData.get('file') || formData.get('ogImage');

    if (!fileEntry || typeof fileEntry === 'string') {
      return NextResponse.json(
        { error: 'OG 이미지 파일이 필요합니다' },
        { status: 400 }
      );
    }

    const file = fileEntry as File;

    // Validate file type
    if (!ALLOWED_TYPES.includes(file.type)) {
      return NextResponse.json(
        { error: '지원되지 않는 파일 형식입니다. PNG, JPEG, WebP 파일만 업로드 가능합니다' },
        { status: 400 }
      );
    }

    // Validate file size
    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        { error: '파일 크기가 너무 큽니다. 최대 5MB까지 업로드 가능합니다' },
        { status: 400 }
      );
    }

    // Convert file to buffer
    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);

    // Process image with Sharp
    const processedImage = await sharp(buffer)
      .resize(OG_WIDTH, OG_HEIGHT, {
        fit: 'cover',
        position: 'center'
      })
      .jpeg({ quality: 85 }) // Convert to JPEG with good quality
      .toBuffer();

    // Create upload directory if it doesn't exist
    const uploadDir = join(process.cwd(), 'public', 'uploads', 'og-images');
    if (!existsSync(uploadDir)) {
      await mkdir(uploadDir, { recursive: true });
    }

    // Generate unique filename
    const timestamp = Date.now();
    const filename = `og-image-${siteId}-${timestamp}.jpg`;
    const filepath = join(uploadDir, filename);

    // Save processed image
    await writeFile(filepath, processedImage);

    // Generate public URL
    const ogImageUrl = `/uploads/og-images/${filename}`;

    // Update or create site settings
    await prisma.siteSettings.upsert({
      where: { siteId },
      update: { ogImageUrl },
      create: {
        siteId,
        ogImageUrl,
      }
    });

    return NextResponse.json({
      success: true,
      data: { imageUrl: ogImageUrl },
      message: 'OG 이미지가 성공적으로 업로드되었습니다'
    });

  } catch (error) {
    console.error('OG image upload error:', error);

    return NextResponse.json(
      { error: 'OG 이미지 업로드 중 오류가 발생했습니다' },
      { status: 500 }
    );
  }
}