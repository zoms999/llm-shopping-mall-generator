import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCacheHealth } from '@/lib/cache';
import { QueryOptimizer } from '@/lib/query-optimization';

// Health check endpoint for production monitoring
export async function GET(request: NextRequest) {
  const startTime = Date.now();
  
  try {
    // Basic health status
    const health = {
      status: 'healthy',
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      version: process.env.APP_VERSION || '1.0.0',
      environment: process.env.NODE_ENV || 'development',
      responseTime: 0,
      checks: {
        database: { status: 'unknown', responseTime: 0, error: undefined as string | undefined },
        cache: { status: 'unknown', responseTime: 0, stats: undefined as any, error: undefined as string | undefined },
        memory: { status: 'unknown', usage: 0, details: undefined as any },
        disk: { status: 'unknown', usage: 0 }
      }
    };

    // Database health check
    const dbStartTime = Date.now();
    try {
      await QueryOptimizer.healthCheck();
      health.checks.database = {
        status: 'healthy',
        responseTime: Date.now() - dbStartTime,
        error: undefined
      };
    } catch (error) {
      health.checks.database = {
        status: 'unhealthy',
        responseTime: Date.now() - dbStartTime,
        error: error instanceof Error ? error.message : 'Unknown error'
      };
      health.status = 'degraded';
    }

    // Cache health check
    const cacheStartTime = Date.now();
    try {
      const cacheHealth = getCacheHealth();
      health.checks.cache = {
        status: cacheHealth.status,
        responseTime: Date.now() - cacheStartTime,
        stats: cacheHealth.stats,
        error: undefined
      };
      
      if (cacheHealth.status === 'degraded') {
        health.status = 'degraded';
      }
    } catch (error) {
      health.checks.cache = {
        status: 'unhealthy',
        responseTime: Date.now() - cacheStartTime,
        stats: undefined,
        error: error instanceof Error ? error.message : 'Unknown error'
      };
      health.status = 'degraded';
    }

    // Memory health check
    const memoryUsage = process.memoryUsage();
    const memoryUsagePercent = (memoryUsage.heapUsed / memoryUsage.heapTotal) * 100;
    
    health.checks.memory = {
      status: memoryUsagePercent > 90 ? 'unhealthy' : memoryUsagePercent > 80 ? 'degraded' : 'healthy',
      usage: memoryUsagePercent,
      details: {
        heapUsed: Math.round(memoryUsage.heapUsed / 1024 / 1024), // MB
        heapTotal: Math.round(memoryUsage.heapTotal / 1024 / 1024), // MB
        external: Math.round(memoryUsage.external / 1024 / 1024), // MB
        rss: Math.round(memoryUsage.rss / 1024 / 1024) // MB
      }
    };

    if (health.checks.memory.status !== 'healthy' && health.status === 'healthy') {
      health.status = health.checks.memory.status;
    }

    // Overall response time
    const totalResponseTime = Date.now() - startTime;
    
    // Determine final status based on response time
    if (totalResponseTime > 5000) { // 5 seconds
      health.status = 'unhealthy';
    } else if (totalResponseTime > 2000) { // 2 seconds
      health.status = 'degraded';
    }

    // Add response time to health object
    health.responseTime = totalResponseTime;

    // Return appropriate HTTP status code
    const httpStatus = health.status === 'healthy' ? 200 : 
                      health.status === 'degraded' ? 200 : 503;

    return NextResponse.json(health, { 
      status: httpStatus,
      headers: {
        'Cache-Control': 'no-cache, no-store, must-revalidate',
        'Pragma': 'no-cache',
        'Expires': '0'
      }
    });

  } catch (error) {
    // Critical error - return unhealthy status
    const errorResponse = {
      status: 'unhealthy',
      timestamp: new Date().toISOString(),
      error: error instanceof Error ? error.message : 'Unknown error',
      responseTime: Date.now() - startTime
    };

    return NextResponse.json(errorResponse, { 
      status: 503,
      headers: {
        'Cache-Control': 'no-cache, no-store, must-revalidate',
        'Pragma': 'no-cache',
        'Expires': '0'
      }
    });
  }
}

// Readiness check - determines if the application is ready to receive traffic
export async function HEAD(request: NextRequest) {
  try {
    // Quick database connectivity check
    await prisma.$queryRaw`SELECT 1`;
    
    return new NextResponse(null, { 
      status: 200,
      headers: {
        'Cache-Control': 'no-cache'
      }
    });
  } catch (error) {
    return new NextResponse(null, { 
      status: 503,
      headers: {
        'Cache-Control': 'no-cache'
      }
    });
  }
}