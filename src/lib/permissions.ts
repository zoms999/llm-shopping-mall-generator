import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth-config';
import { prisma } from '@/lib/prisma';
import { NextRequest, NextResponse } from 'next/server';

export interface UserPermissions {
  canManageProducts: boolean;
  canManageOrders: boolean;
  canManageSettings: boolean;
  canManageAdmins: boolean;
}

export interface SiteAccess {
  isOwner: boolean;
  isAdmin: boolean;
  permissions: UserPermissions;
  siteAdmin?: {
    id: string;
    role: 'OWNER' | 'ADMIN';
    permissions: UserPermissions;
  };
}

/**
 * 사용자의 사이트 접근 권한을 확인합니다.
 */
export async function checkSiteAccess(
  siteId: string,
  userId?: string
): Promise<SiteAccess | null> {
  if (!userId) {
    return null;
  }

  try {
    // 사이트 소유자인지 확인
    const site = await prisma.site.findFirst({
      where: {
        id: siteId,
        ownerId: userId,
      },
    });

    if (site) {
      return {
        isOwner: true,
        isAdmin: true,
        permissions: {
          canManageProducts: true,
          canManageOrders: true,
          canManageSettings: true,
          canManageAdmins: true,
        },
      };
    }

    // 관리자인지 확인
    const siteAdmin = await prisma.siteAdmin.findFirst({
      where: {
        siteId,
        userId,
      },
    });

    if (siteAdmin) {
      return {
        isOwner: siteAdmin.role === 'OWNER',
        isAdmin: true,
        permissions: siteAdmin.permissions as UserPermissions,
        siteAdmin: {
          id: siteAdmin.id,
          role: siteAdmin.role,
          permissions: siteAdmin.permissions as UserPermissions,
        },
      };
    }

    return null;
  } catch (error) {
    console.error('Error checking site access:', error);
    return null;
  }
}

/**
 * 특정 권한이 있는지 확인합니다.
 */
export function hasPermission(
  access: SiteAccess | null,
  permission: keyof UserPermissions
): boolean {
  if (!access) return false;
  if (access.isOwner) return true;
  return access.permissions[permission] === true;
}

/**
 * API 엔드포인트에서 사용할 권한 검증 미들웨어
 */
export async function withSitePermission(
  siteId: string,
  requiredPermission?: keyof UserPermissions
): Promise<{
  success: boolean;
  response?: NextResponse;
  access?: SiteAccess;
  session?: any;
}> {
  try {
    const session = await getServerSession(authOptions);
    
    if (!session?.user?.email) {
      return {
        success: false,
        response: NextResponse.json(
          { error: '로그인이 필요합니다' },
          { status: 401 }
        ),
      };
    }

    const access = await checkSiteAccess(siteId, session.user.id);

    if (!access) {
      return {
        success: false,
        response: NextResponse.json(
          { error: '사이트를 찾을 수 없거나 권한이 없습니다' },
          { status: 404 }
        ),
      };
    }

    // 특정 권한이 필요한 경우 확인
    if (requiredPermission && !hasPermission(access, requiredPermission)) {
      return {
        success: false,
        response: NextResponse.json(
          { error: '해당 작업을 수행할 권한이 없습니다' },
          { status: 403 }
        ),
      };
    }

    return {
      success: true,
      access,
      session,
    };
  } catch (error) {
    console.error('Permission check error:', error);
    return {
      success: false,
      response: NextResponse.json(
        { error: '권한 확인 중 오류가 발생했습니다' },
        { status: 500 }
      ),
    };
  }
}

/**
 * 사이트 소유자만 접근 가능한 작업을 위한 미들웨어
 */
export async function withOwnerPermission(siteId: string): Promise<{
  success: boolean;
  response?: NextResponse;
  access?: SiteAccess;
  session?: any;
}> {
  const result = await withSitePermission(siteId);
  
  if (!result.success) {
    return result;
  }

  if (!result.access?.isOwner) {
    return {
      success: false,
      response: NextResponse.json(
        { error: '사이트 소유자만 수행할 수 있는 작업입니다' },
        { status: 403 }
      ),
    };
  }

  return result;
}

/**
 * 권한 검증을 위한 HOC (Higher-Order Component) 함수
 */
export function withPermissionCheck<T extends any[]>(
  handler: (request: NextRequest, context: any, access: SiteAccess, session: any) => Promise<NextResponse>,
  requiredPermission?: keyof UserPermissions
) {
  return async (request: NextRequest, context: { params: { siteId: string } & any }) => {
    const { siteId } = context.params;
    const permissionResult = await withSitePermission(siteId, requiredPermission);

    if (!permissionResult.success) {
      return permissionResult.response!;
    }

    return handler(request, context, permissionResult.access!, permissionResult.session!);
  };
}

/**
 * 소유자 권한 검증을 위한 HOC 함수
 */
export function withOwnerCheck<T extends any[]>(
  handler: (request: NextRequest, context: any, access: SiteAccess, session: any) => Promise<NextResponse>
) {
  return async (request: NextRequest, context: { params: { siteId: string } & any }) => {
    const { siteId } = context.params;
    const permissionResult = await withOwnerPermission(siteId);

    if (!permissionResult.success) {
      return permissionResult.response!;
    }

    return handler(request, context, permissionResult.access!, permissionResult.session!);
  };
}

/**
 * 권한 정보를 클라이언트에서 사용할 수 있는 형태로 변환
 */
export function serializePermissions(access: SiteAccess) {
  return {
    isOwner: access.isOwner,
    isAdmin: access.isAdmin,
    permissions: access.permissions,
    role: access.siteAdmin?.role || (access.isOwner ? 'OWNER' : null),
  };
}