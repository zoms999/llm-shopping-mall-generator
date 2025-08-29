import { NextRequest } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth-config'
import { prisma } from '@/lib/prisma'
import { z } from 'zod'

/**
 * Security validation result
 */
export interface SecurityValidationResult {
  success: boolean
  user?: {
    id: string
    email: string
  }
  error?: string
  statusCode?: number
}

/**
 * Enhanced authentication check with user data retrieval
 */
export async function validateAuthentication(): Promise<SecurityValidationResult> {
  try {
    const session = await getServerSession(authOptions)
    
    if (!session?.user?.email) {
      return {
        success: false,
        error: '인증이 필요합니다',
        statusCode: 401
      }
    }
    
    // Get full user data from database
    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
      select: {
        id: true,
        email: true
      }
    })
    
    if (!user) {
      return {
        success: false,
        error: '사용자를 찾을 수 없습니다',
        statusCode: 404
      }
    }
    
    return {
      success: true,
      user
    }
  } catch (error) {
    console.error('Authentication validation error:', error)
    return {
      success: false,
      error: '인증 확인 중 오류가 발생했습니다',
      statusCode: 500
    }
  }
}

/**
 * Enhanced admin permission validation result
 */
export interface AdminPermissionResult {
  success: boolean;
  role?: 'owner' | 'admin';
  permissions?: Record<string, boolean>;
  error?: string;
  statusCode?: number;
}

/**
 * Validate site ownership
 */
export async function validateSiteOwnership(
  siteId: string, 
  userId: string
): Promise<SecurityValidationResult> {
  try {
    const site = await prisma.site.findFirst({
      where: {
        id: siteId,
        ownerId: userId
      },
      select: {
        id: true,
        ownerId: true
      }
    })
    
    if (!site) {
      return {
        success: false,
        error: '사이트를 찾을 수 없거나 권한이 없습니다',
        statusCode: 404
      }
    }
    
    return { success: true }
  } catch (error) {
    console.error('Site ownership validation error:', error)
    return {
      success: false,
      error: '권한 확인 중 오류가 발생했습니다',
      statusCode: 500
    }
  }
}

/**
 * Enhanced admin permission validation with detailed permission checking
 */
export async function validateAdminPermission(
  siteId: string,
  userId: string,
  requiredPermission?: string
): Promise<AdminPermissionResult> {
  try {
    // First check if user is the site owner
    const site = await prisma.site.findFirst({
      where: {
        id: siteId,
        ownerId: userId
      },
      select: {
        id: true,
        ownerId: true
      }
    });

    if (site) {
      // Site owner has all permissions
      return {
        success: true,
        role: 'owner',
        permissions: {
          canManageProducts: true,
          canManageOrders: true,
          canManageSettings: true,
          canManageAdmins: true,
          canViewAnalytics: true
        }
      };
    }

    // Check if user is an admin
    const adminRecord = await prisma.siteAdmin.findFirst({
      where: {
        siteId,
        userId,
      },
      select: {
        id: true,
        role: true,
        permissions: true,
        user: {
          select: {
            id: true,
            email: true
          }
        }
      }
    });

    if (!adminRecord) {
      return {
        success: false,
        error: '사이트에 대한 접근 권한이 없습니다',
        statusCode: 403
      };
    }

    const permissions = adminRecord.permissions as Record<string, boolean>;

    // Check specific permission if required
    if (requiredPermission && !permissions[requiredPermission]) {
      return {
        success: false,
        error: `${requiredPermission} 권한이 필요합니다`,
        statusCode: 403
      };
    }

    return {
      success: true,
      role: adminRecord.role as 'admin',
      permissions
    };

  } catch (error) {
    console.error('Admin permission validation error:', error);
    return {
      success: false,
      error: '권한 확인 중 오류가 발생했습니다',
      statusCode: 500
    };
  }
}

/**
 * Validate multiple permissions at once
 */
export async function validateMultiplePermissions(
  siteId: string,
  userId: string,
  requiredPermissions: string[]
): Promise<AdminPermissionResult> {
  try {
    const permissionResult = await validateAdminPermission(siteId, userId);
    
    if (!permissionResult.success) {
      return permissionResult;
    }

    // Site owner has all permissions
    if (permissionResult.role === 'owner') {
      return permissionResult;
    }

    // Check each required permission
    const missingPermissions: string[] = [];
    for (const permission of requiredPermissions) {
      if (!permissionResult.permissions?.[permission]) {
        missingPermissions.push(permission);
      }
    }

    if (missingPermissions.length > 0) {
      return {
        success: false,
        error: `다음 권한이 필요합니다: ${missingPermissions.join(', ')}`,
        statusCode: 403
      };
    }

    return permissionResult;

  } catch (error) {
    console.error('Multiple permissions validation error:', error);
    return {
      success: false,
      error: '권한 확인 중 오류가 발생했습니다',
      statusCode: 500
    };
  }
}

/**
 * Log security events for audit trail
 */
export async function logSecurityEvent(
  userId: string,
  action: string,
  resource: string,
  result: 'success' | 'denied' | 'error',
  details?: Record<string, any>
): Promise<void> {
  try {
    const logEntry = {
      timestamp: new Date().toISOString(),
      userId,
      action,
      resource,
      result,
      details: details ? sanitize.string(JSON.stringify(details), 500) : undefined,
      ip: details?.ip || 'unknown',
      userAgent: details?.userAgent || 'unknown'
    };

    // In production, this should be stored in a secure audit log
    console.log('Security audit log:', logEntry);

    // Alert on suspicious activities
    if (result === 'denied' || result === 'error') {
      console.warn('Security alert:', logEntry);
    }

  } catch (error) {
    console.error('Failed to log security event:', error);
  }
}

/**
 * Input sanitization utilities
 */
export const sanitize = {
  /**
   * Sanitize string input by trimming and limiting length
   */
  string: (input: string, maxLength = 1000): string => {
    return input.trim().slice(0, maxLength)
  },
  
  /**
   * Sanitize email input
   */
  email: (input: string): string => {
    return input.trim().toLowerCase()
  },
  
  /**
   * Remove potentially dangerous characters from slug
   */
  slug: (input: string): string => {
    return input
      .toLowerCase()
      .replace(/[^a-z0-9가-힣\-]/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 100)
  }
}

/**
 * Common validation schemas
 */
export const validationSchemas = {
  siteId: z.string().cuid('유효하지 않은 사이트 ID입니다'),
  email: z.string().email('유효한 이메일 주소를 입력해주세요'),
  password: z.string().min(6, '비밀번호는 최소 6자 이상이어야 합니다'),
  siteBrief: z.string()
    .min(10, '사이트 설명은 최소 10자 이상이어야 합니다')
    .max(1000, '사이트 설명은 최대 1000자까지 입력 가능합니다'),
  brandName: z.string()
    .max(100, '브랜드명은 최대 100자까지 입력 가능합니다')
    .optional(),
  styleKeywords: z.string()
    .max(200, '스타일 키워드는 최대 200자까지 입력 가능합니다')
    .optional()
}

/**
 * Request validation helper
 */
export async function validateRequest<T>(
  request: NextRequest,
  schema: z.ZodSchema<T>
): Promise<{ success: true; data: T } | { success: false; error: string; statusCode: number }> {
  try {
    const body = await request.json()
    const result = schema.safeParse(body)
    
    if (!result.success) {
      const errorMessages = result.error.issues
        .map(issue => `${issue.path.join('.')}: ${issue.message}`)
        .join(', ')
      
      return {
        success: false,
        error: `입력 데이터가 유효하지 않습니다: ${errorMessages}`,
        statusCode: 400
      }
    }
    
    return {
      success: true,
      data: result.data
    }
  } catch (error) {
    return {
      success: false,
      error: '요청 데이터를 파싱할 수 없습니다',
      statusCode: 400
    }
  }
}

/**
 * Security headers for API responses
 */
export const securityHeaders = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'X-XSS-Protection': '1; mode=block',
  'Referrer-Policy': 'strict-origin-when-cross-origin'
}

/**
 * Create secure API response with security headers
 */
export function createSecureResponse(data: any, status = 200, additionalHeaders: Record<string, string> = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json',
      ...securityHeaders,
      ...additionalHeaders
    }
  })
}