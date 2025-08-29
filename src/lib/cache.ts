import { NextRequest, NextResponse } from 'next/server';

// In-memory cache for development/small deployments
// For production, consider Redis or other external cache
class MemoryCache {
  private cache = new Map<string, { data: any; expires: number }>();
  private maxSize = 1000; // Maximum number of cached items

  set(key: string, data: any, ttlSeconds: number = 300): void {
    // Clean up expired entries if cache is getting full
    if (this.cache.size >= this.maxSize) {
      this.cleanup();
    }

    const expires = Date.now() + (ttlSeconds * 1000);
    this.cache.set(key, { data, expires });
  }

  get(key: string): any | null {
    const item = this.cache.get(key);
    if (!item) return null;

    if (Date.now() > item.expires) {
      this.cache.delete(key);
      return null;
    }

    return item.data;
  }

  delete(key: string): void {
    this.cache.delete(key);
  }

  clear(): void {
    this.cache.clear();
  }

  private cleanup(): void {
    const now = Date.now();
    for (const [key, item] of this.cache.entries()) {
      if (now > item.expires) {
        this.cache.delete(key);
      }
    }
  }

  // Get cache statistics
  getStats(): { size: number; maxSize: number } {
    return {
      size: this.cache.size,
      maxSize: this.maxSize
    };
  }
}

// Global cache instance
const cache = new MemoryCache();

// Cache configuration for different data types
export const CACHE_CONFIGS = {
  SITE_DATA: { ttl: 300, key: (siteId: string) => `site:${siteId}` },
  SITE_BY_SLUG: { ttl: 600, key: (slug: string) => `site:slug:${slug}` },
  PRODUCTS: { ttl: 180, key: (siteId: string, params?: string) => `products:${siteId}:${params || 'all'}` },
  ORDERS: { ttl: 60, key: (siteId: string, params?: string) => `orders:${siteId}:${params || 'all'}` },
  SITE_SETTINGS: { ttl: 300, key: (siteId: string) => `settings:${siteId}` },
  ADMINS: { ttl: 300, key: (siteId: string) => `admins:${siteId}` },
  ADDRESSES: { ttl: 300, key: (siteId: string) => `addresses:${siteId}` },
  NOTIFICATIONS: { ttl: 30, key: (userId: string, params?: string) => `notifications:${userId}:${params || 'all'}` },
  SEO_DATA: { ttl: 3600, key: (siteId: string) => `seo:${siteId}` },
  FOOTER_SETTINGS: { ttl: 600, key: (siteId: string) => `footer:${siteId}` }
} as const;

// Cache invalidation patterns
export const CACHE_INVALIDATION = {
  SITE: (siteId: string) => [
    `site:${siteId}`,
    `settings:${siteId}`,
    `seo:${siteId}`,
    `footer:${siteId}`
  ],
  PRODUCTS: (siteId: string) => [
    `products:${siteId}:all`,
    // Invalidate paginated results
    ...Array.from({ length: 10 }, (_, i) => `products:${siteId}:page=${i + 1}`)
  ],
  ORDERS: (siteId: string) => [
    `orders:${siteId}:all`,
    // Invalidate paginated and filtered results
    ...Array.from({ length: 10 }, (_, i) => `orders:${siteId}:page=${i + 1}`),
    ...['PENDING', 'PROCESSING', 'COMPLETED', 'SHIPPED'].map(status => 
      `orders:${siteId}:status=${status}`
    )
  ],
  ADMINS: (siteId: string) => [`admins:${siteId}`],
  ADDRESSES: (siteId: string) => [`addresses:${siteId}`],
  NOTIFICATIONS: (userId: string) => [
    `notifications:${userId}:all`,
    `notifications:${userId}:unread`
  ]
} as const;

// Cache wrapper for API responses
export function withCache<T>(
  config: { ttl: number; key: (...args: any[]) => string },
  handler: (...args: any[]) => Promise<T>
) {
  return async (...args: any[]): Promise<T> => {
    const cacheKey = config.key(...args);
    
    // Try to get from cache first
    const cached = cache.get(cacheKey);
    if (cached !== null) {
      return cached;
    }

    // Execute handler and cache result
    const result = await handler(...args);
    cache.set(cacheKey, result, config.ttl);
    
    return result;
  };
}

// Cache middleware for Next.js API routes
export function cacheMiddleware(
  config: { ttl: number; key: (req: NextRequest, params?: any) => string }
) {
  return function middleware(
    handler: (req: NextRequest, params?: any) => Promise<NextResponse>
  ) {
    return async (req: NextRequest, params?: any): Promise<NextResponse> => {
      // Only cache GET requests
      if (req.method !== 'GET') {
        return handler(req, params);
      }

      const cacheKey = config.key(req, params);
      
      // Try to get from cache
      const cached = cache.get(cacheKey);
      if (cached !== null) {
        return NextResponse.json(cached, {
          headers: {
            'X-Cache': 'HIT',
            'Cache-Control': 'public, max-age=60'
          }
        });
      }

      // Execute handler
      const response = await handler(req, params);
      
      // Cache successful responses
      if (response.ok) {
        try {
          const data = await response.clone().json();
          cache.set(cacheKey, data, config.ttl);
          
          // Add cache headers
          response.headers.set('X-Cache', 'MISS');
          response.headers.set('Cache-Control', 'public, max-age=60');
        } catch (error) {
          // If response is not JSON, don't cache
          console.warn('Failed to cache non-JSON response:', error);
        }
      }

      return response;
    };
  };
}

// Cache invalidation helper
export function invalidateCache(patterns: string[]): void {
  patterns.forEach(pattern => {
    if (pattern.includes('*')) {
      // Handle wildcard patterns
      const prefix = pattern.replace('*', '');
      cache.clear(); // For simplicity, clear all cache for wildcard patterns
      // In production, implement proper pattern matching
    } else {
      cache.delete(pattern);
    }
  });
}

// Batch cache operations
export function batchInvalidate(operations: Array<{ type: keyof typeof CACHE_INVALIDATION; id: string }>): void {
  const patterns: string[] = [];
  
  operations.forEach(({ type, id }) => {
    switch (type) {
      case 'SITE':
        patterns.push(...CACHE_INVALIDATION.SITE(id));
        break;
      case 'PRODUCTS':
        patterns.push(...CACHE_INVALIDATION.PRODUCTS(id));
        break;
      case 'ORDERS':
        patterns.push(...CACHE_INVALIDATION.ORDERS(id));
        break;
      case 'ADMINS':
        patterns.push(...CACHE_INVALIDATION.ADMINS(id));
        break;
      case 'ADDRESSES':
        patterns.push(...CACHE_INVALIDATION.ADDRESSES(id));
        break;
      case 'NOTIFICATIONS':
        patterns.push(...CACHE_INVALIDATION.NOTIFICATIONS(id));
        break;
    }
  });

  invalidateCache(patterns);
}

// Cache warming functions
export async function warmCache(): Promise<void> {
  // Implement cache warming logic for frequently accessed data
  console.log('Cache warming started...');
  
  try {
    // This would typically warm up frequently accessed data
    // For now, just log the operation
    console.log('Cache warming completed');
  } catch (error) {
    console.error('Cache warming failed:', error);
  }
}

// Export cache instance for direct access if needed
export { cache };

// Cache health check
export function getCacheHealth(): {
  status: 'healthy' | 'degraded';
  stats: { size: number; maxSize: number };
  uptime: number;
} {
  const stats = cache.getStats();
  const utilizationRatio = stats.size / stats.maxSize;
  
  return {
    status: utilizationRatio > 0.9 ? 'degraded' : 'healthy',
    stats,
    uptime: process.uptime()
  };
}