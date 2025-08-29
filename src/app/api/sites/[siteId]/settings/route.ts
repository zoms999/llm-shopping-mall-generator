import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { withPermissionCheck } from '@/lib/permissions';
import { z } from 'zod';

// Zod schema for site settings validation
const siteSettingsSchema = z.object({
  name: z.string().min(1, '사이트 이름은 필수입니다').max(100, '사이트 이름은 100자를 초과할 수 없습니다'),
  brief: z.string().min(1, '사이트 설명은 필수입니다').max(500, '사이트 설명은 500자를 초과할 수 없습니다'),
});

export const PATCH = withPermissionCheck(
  async (request: NextRequest, { params }, access, session) => {
    try {
      const { siteId } = params;

      // Check if user has settings management permission
      if (!access.isOwner && !access.permissions.canManageSettings) {
        return NextResponse.json(
          { error: '사이트 설정을 변경할 권한이 없습니다' },
          { status: 403 }
        );
      }

      // Parse and validate request body
      const body = await request.json();
      const validatedData = siteSettingsSchema.parse(body);

      // Update site basic information
      const updatedSite = await prisma.site.update({
        where: { id: siteId },
        data: {
          name: validatedData.name,
          brief: validatedData.brief,
        },
        select: {
          id: true,
          name: true,
          brief: true,
        }
      });

      return NextResponse.json({
        success: true,
        data: updatedSite,
        message: '사이트 정보가 성공적으로 업데이트되었습니다'
      });

    } catch (error) {
      console.error('Site settings update error:', error);

      if (error instanceof z.ZodError) {
        return NextResponse.json(
          { 
            error: '입력 데이터가 유효하지 않습니다',
            details: error.issues?.map(err => ({
              field: err.path.join('.'),
              message: err.message
            })) || []
          },
          { status: 400 }
        );
      }

      return NextResponse.json(
        { error: '사이트 정보 업데이트 중 오류가 발생했습니다' },
        { status: 500 }
      );
    }
  }
);