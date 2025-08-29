import { prisma } from '@/lib/prisma'

export interface RateLimitConfig {
  windowMs: number // Time window in milliseconds
  maxRequests: number // Maximum requests allowed in the window
  keyGenerator?: (userId: string) => string // Custom key generator
}

export interface RateLimitResult {
  allowed: boolean
  remaining: number
  resetTime: Date
  error?: string
}

/**
 * Enhanced rate limit configurations
 */
export const RATE_LIMITS = {
  // Site generation limits
  SITE_GENERATION: {
    windowMs: 60 * 60 * 1000, // 1 hour
    maxRequests: 3, // 3 requests per hour
  },
  
  // General API limits
  API_GENERAL: {
    windowMs: 15 * 60 * 1000, // 15 minutes
    maxRequests: 100, // 100 requests per 15 minutes
  },
  
  // Authentication limits
  AUTH_ATTEMPTS: {
    windowMs: 15 * 60 * 1000, // 15 minutes
    maxRequests: 5, // 5 failed attempts per 15 minutes
  },
  
  // File upload limits
  FILE_UPLOAD: {
    windowMs: 60 * 60 * 1000, // 1 hour
    maxRequests: 50, // 50 uploads per hour
  },
  
  // Payment processing limits
  PAYMENT_PROCESSING: {
    windowMs: 60 * 60 * 1000, // 1 hour
    maxRequests: 20, // 20 payment attempts per hour
  },
  
  // Admin operations limits
  ADMIN_OPERATIONS: {
    windowMs: 60 * 60 * 1000, // 1 hour
    maxRequests: 100, // 100 admin operations per hour
  },
  
  // Email sending limits
  EMAIL_SENDING: {
    windowMs: 60 * 60 * 1000, // 1 hour
    maxRequests: 10, // 10 emails per hour per user
  },
  
  // Password reset limits
  PASSWORD_RESET: {
    windowMs: 60 * 60 * 1000, // 1 hour
    maxRequests: 3, // 3 password reset attempts per hour
  },
  
  // Search/Query limits
  SEARCH_QUERIES: {
    windowMs: 60 * 1000, // 1 minute
    maxRequests: 30, // 30 searches per minute
  },
  
  // Webhook processing limits
  WEBHOOK_PROCESSING: {
    windowMs: 60 * 1000, // 1 minute
    maxRequests: 100, // 100 webhook calls per minute
  }
} as const

/**
 * Check rate limit for site generation specifically
 * Uses GenerationJob table to track attempts
 */
export async function checkSiteGenerationRateLimit(userId: string): Promise<RateLimitResult> {
  try {
    const config = RATE_LIMITS.SITE_GENERATION
    const windowStart = new Date(Date.now() - config.windowMs)
    
    // Count recent generation jobs for this user
    const recentJobs = await prisma.generationJob.count({
      where: {
        site: {
          ownerId: userId
        },
        createdAt: {
          gte: windowStart
        }
      }
    })
    
    const remaining = Math.max(0, config.maxRequests - recentJobs)
    const resetTime = new Date(Date.now() + config.windowMs)
    
    return {
      allowed: recentJobs < config.maxRequests,
      remaining,
      resetTime,
      error: recentJobs >= config.maxRequests 
        ? `시간당 사이트 생성 제한(${config.maxRequests}회)을 초과했습니다. ${Math.ceil(config.windowMs / (60 * 1000))}분 후 다시 시도해주세요.`
        : undefined
    }
  } catch (error) {
    console.error('Rate limit check failed:', error)
    return {
      allowed: false,
      remaining: 0,
      resetTime: new Date(),
      error: '레이트 리밋 확인 중 오류가 발생했습니다'
    }
  }
}

/**
 * Generic rate limiter using a simple in-memory store
 * For production, consider using Redis or a proper rate limiting service
 */
class InMemoryRateLimiter {
  private store = new Map<string, { count: number; resetTime: number }>()
  
  check(key: string, config: RateLimitConfig): RateLimitResult {
    const now = Date.now()
    const resetTime = now + config.windowMs
    
    // Clean up expired entries
    this.cleanup()
    
    const existing = this.store.get(key)
    
    if (!existing || existing.resetTime <= now) {
      // First request or window expired
      this.store.set(key, { count: 1, resetTime })
      return {
        allowed: true,
        remaining: config.maxRequests - 1,
        resetTime: new Date(resetTime)
      }
    }
    
    // Increment count
    existing.count++
    this.store.set(key, existing)
    
    const remaining = Math.max(0, config.maxRequests - existing.count)
    
    return {
      allowed: existing.count <= config.maxRequests,
      remaining,
      resetTime: new Date(existing.resetTime),
      error: existing.count > config.maxRequests 
        ? `요청 제한을 초과했습니다. ${Math.ceil((existing.resetTime - now) / (60 * 1000))}분 후 다시 시도해주세요.`
        : undefined
    }
  }
  
  private cleanup() {
    const now = Date.now()
    for (const [key, value] of this.store.entries()) {
      if (value.resetTime <= now) {
        this.store.delete(key)
      }
    }
  }
}

// Global rate limiter instance
const rateLimiter = new InMemoryRateLimiter()

/**
 * Check general API rate limit
 */
export function checkApiRateLimit(userId: string, config = RATE_LIMITS.API_GENERAL): RateLimitResult {
  return rateLimiter.check(`api:${userId}`, config)
}

/**
 * Check authentication rate limit (for failed login attempts)
 */
export function checkAuthRateLimit(identifier: string, config = RATE_LIMITS.AUTH_ATTEMPTS): RateLimitResult {
  return rateLimiter.check(`auth:${identifier}`, config)
}

/**
 * Check file upload rate limit
 */
export function checkFileUploadRateLimit(userId: string): RateLimitResult {
  return rateLimiter.check(`upload:${userId}`, RATE_LIMITS.FILE_UPLOAD);
}

/**
 * Check payment processing rate limit
 */
export function checkPaymentRateLimit(userId: string): RateLimitResult {
  return rateLimiter.check(`payment:${userId}`, RATE_LIMITS.PAYMENT_PROCESSING);
}

/**
 * Check admin operations rate limit
 */
export function checkAdminOperationsRateLimit(userId: string): RateLimitResult {
  return rateLimiter.check(`admin:${userId}`, RATE_LIMITS.ADMIN_OPERATIONS);
}

/**
 * Check email sending rate limit
 */
export function checkEmailRateLimit(userId: string): RateLimitResult {
  return rateLimiter.check(`email:${userId}`, RATE_LIMITS.EMAIL_SENDING);
}

/**
 * Check password reset rate limit
 */
export function checkPasswordResetRateLimit(identifier: string): RateLimitResult {
  return rateLimiter.check(`password-reset:${identifier}`, RATE_LIMITS.PASSWORD_RESET);
}

/**
 * Check search queries rate limit
 */
export function checkSearchRateLimit(userId: string): RateLimitResult {
  return rateLimiter.check(`search:${userId}`, RATE_LIMITS.SEARCH_QUERIES);
}

/**
 * Check webhook processing rate limit (by IP)
 */
export function checkWebhookRateLimit(ip: string): RateLimitResult {
  return rateLimiter.check(`webhook:${ip}`, RATE_LIMITS.WEBHOOK_PROCESSING);
}

/**
 * Advanced rate limiting with burst protection
 */
export class BurstProtectionRateLimiter {
  private burstStore = new Map<string, { count: number; firstRequest: number }>();
  private burstWindow = 10 * 1000; // 10 seconds
  private burstLimit = 10; // 10 requests in 10 seconds

  checkBurst(key: string): { allowed: boolean; error?: string } {
    const now = Date.now();
    const existing = this.burstStore.get(key);

    if (!existing || now - existing.firstRequest > this.burstWindow) {
      // New burst window
      this.burstStore.set(key, { count: 1, firstRequest: now });
      return { allowed: true };
    }

    existing.count++;
    this.burstStore.set(key, existing);

    if (existing.count > this.burstLimit) {
      return {
        allowed: false,
        error: `너무 많은 요청이 짧은 시간에 발생했습니다. ${Math.ceil(this.burstWindow / 1000)}초 후 다시 시도해주세요.`
      };
    }

    return { allowed: true };
  }

  cleanup(): void {
    const now = Date.now();
    for (const [key, value] of this.burstStore.entries()) {
      if (now - value.firstRequest > this.burstWindow) {
        this.burstStore.delete(key);
      }
    }
  }
}

// Global burst protection instance
const burstProtection = new BurstProtectionRateLimiter();

/**
 * Check for burst attacks
 */
export function checkBurstProtection(identifier: string): { allowed: boolean; error?: string } {
  // Clean up old entries periodically
  if (Math.random() < 0.1) { // 10% chance to cleanup
    burstProtection.cleanup();
  }
  
  return burstProtection.checkBurst(identifier);
}

/**
 * Comprehensive rate limit check combining multiple limits
 */
export function checkComprehensiveRateLimit(
  userId: string,
  action: keyof typeof RATE_LIMITS,
  ip?: string
): RateLimitResult & { burstProtection?: { allowed: boolean; error?: string } } {
  // Check burst protection first
  const burstCheck = checkBurstProtection(ip || userId);
  if (!burstCheck.allowed) {
    return {
      allowed: false,
      remaining: 0,
      resetTime: new Date(Date.now() + 10000), // 10 seconds
      error: burstCheck.error,
      burstProtection: burstCheck
    };
  }

  // Check specific rate limit
  const config = RATE_LIMITS[action];
  const result = rateLimiter.check(`${action.toLowerCase()}:${userId}`, config);
  
  return {
    ...result,
    burstProtection: burstCheck
  };
}

/**
 * Utility to create rate limit response headers
 */
export function createRateLimitHeaders(result: RateLimitResult): Record<string, string> {
  return {
    'X-RateLimit-Remaining': result.remaining.toString(),
    'X-RateLimit-Reset': Math.ceil(result.resetTime.getTime() / 1000).toString(),
    ...(result.error && { 'X-RateLimit-Error': result.error })
  }
}

/**
 * Create enhanced rate limit headers with burst protection info
 */
export function createEnhancedRateLimitHeaders(
  result: RateLimitResult & { burstProtection?: { allowed: boolean; error?: string } }
): Record<string, string> {
  const headers = createRateLimitHeaders(result);
  
  if (result.burstProtection && !result.burstProtection.allowed) {
    headers['X-Burst-Protection'] = 'triggered';
  }
  
  return headers;
}