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
 * Default rate limit configurations
 */
export const RATE_LIMITS = {
  SITE_GENERATION: {
    windowMs: 60 * 60 * 1000, // 1 hour
    maxRequests: 3, // 3 requests per hour
  },
  API_GENERAL: {
    windowMs: 15 * 60 * 1000, // 15 minutes
    maxRequests: 100, // 100 requests per 15 minutes
  },
  AUTH_ATTEMPTS: {
    windowMs: 15 * 60 * 1000, // 15 minutes
    maxRequests: 5, // 5 failed attempts per 15 minutes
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
 * Utility to create rate limit response headers
 */
export function createRateLimitHeaders(result: RateLimitResult): Record<string, string> {
  return {
    'X-RateLimit-Remaining': result.remaining.toString(),
    'X-RateLimit-Reset': Math.ceil(result.resetTime.getTime() / 1000).toString(),
    ...(result.error && { 'X-RateLimit-Error': result.error })
  }
}