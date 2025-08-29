import { NextRequest, NextResponse } from 'next/server';

// Performance metrics collection
interface PerformanceMetric {
  name: string;
  value: number;
  unit: 'ms' | 'bytes' | 'count';
  timestamp: Date;
  tags?: Record<string, string>;
}

interface APIMetric {
  endpoint: string;
  method: string;
  statusCode: number;
  responseTime: number;
  timestamp: Date;
  userAgent?: string;
  ip?: string;
}

class PerformanceMonitor {
  private metrics: PerformanceMetric[] = [];
  private apiMetrics: APIMetric[] = [];
  private maxMetrics = 10000; // Keep last 10k metrics in memory

  // Record a performance metric
  recordMetric(name: string, value: number, unit: 'ms' | 'bytes' | 'count', tags?: Record<string, string>) {
    const metric: PerformanceMetric = {
      name,
      value,
      unit,
      timestamp: new Date(),
      tags
    };

    this.metrics.push(metric);
    
    // Keep only recent metrics
    if (this.metrics.length > this.maxMetrics) {
      this.metrics = this.metrics.slice(-this.maxMetrics);
    }
  }

  // Record API performance
  recordAPIMetric(
    endpoint: string,
    method: string,
    statusCode: number,
    responseTime: number,
    userAgent?: string,
    ip?: string
  ) {
    const metric: APIMetric = {
      endpoint,
      method,
      statusCode,
      responseTime,
      timestamp: new Date(),
      userAgent,
      ip
    };

    this.apiMetrics.push(metric);
    
    // Keep only recent metrics
    if (this.apiMetrics.length > this.maxMetrics) {
      this.apiMetrics = this.apiMetrics.slice(-this.maxMetrics);
    }
  }

  // Get performance statistics
  getStats(timeWindow: number = 3600000): {
    api: {
      totalRequests: number;
      averageResponseTime: number;
      errorRate: number;
      slowestEndpoints: Array<{ endpoint: string; avgTime: number }>;
    };
    system: {
      memoryUsage: NodeJS.MemoryUsage;
      uptime: number;
      cpuUsage: NodeJS.CpuUsage;
    };
  } {
    const now = new Date();
    const windowStart = new Date(now.getTime() - timeWindow);

    // Filter metrics within time window
    const recentAPIMetrics = this.apiMetrics.filter(m => m.timestamp >= windowStart);
    
    // Calculate API stats
    const totalRequests = recentAPIMetrics.length;
    const averageResponseTime = totalRequests > 0 
      ? recentAPIMetrics.reduce((sum, m) => sum + m.responseTime, 0) / totalRequests 
      : 0;
    
    const errorCount = recentAPIMetrics.filter(m => m.statusCode >= 400).length;
    const errorRate = totalRequests > 0 ? errorCount / totalRequests : 0;

    // Find slowest endpoints
    const endpointStats = new Map<string, { total: number; count: number }>();
    recentAPIMetrics.forEach(m => {
      const key = `${m.method} ${m.endpoint}`;
      const existing = endpointStats.get(key) || { total: 0, count: 0 };
      endpointStats.set(key, {
        total: existing.total + m.responseTime,
        count: existing.count + 1
      });
    });

    const slowestEndpoints = Array.from(endpointStats.entries())
      .map(([endpoint, stats]) => ({
        endpoint,
        avgTime: stats.total / stats.count
      }))
      .sort((a, b) => b.avgTime - a.avgTime)
      .slice(0, 10);

    return {
      api: {
        totalRequests,
        averageResponseTime,
        errorRate,
        slowestEndpoints
      },
      system: {
        memoryUsage: process.memoryUsage(),
        uptime: process.uptime(),
        cpuUsage: process.cpuUsage()
      }
    };
  }

  // Get metrics by name
  getMetricsByName(name: string, timeWindow: number = 3600000): PerformanceMetric[] {
    const now = new Date();
    const windowStart = new Date(now.getTime() - timeWindow);
    
    return this.metrics.filter(m => 
      m.name === name && m.timestamp >= windowStart
    );
  }

  // Clear old metrics
  cleanup(maxAge: number = 86400000) { // 24 hours default
    const cutoff = new Date(Date.now() - maxAge);
    this.metrics = this.metrics.filter(m => m.timestamp >= cutoff);
    this.apiMetrics = this.apiMetrics.filter(m => m.timestamp >= cutoff);
  }
}

// Global performance monitor instance
const performanceMonitor = new PerformanceMonitor();

// Performance middleware for API routes
export function performanceMiddleware(
  handler: (req: NextRequest, ...args: any[]) => Promise<NextResponse>
) {
  return async (req: NextRequest, ...args: any[]): Promise<NextResponse> => {
    const startTime = Date.now();
    const endpoint = new URL(req.url).pathname;
    const method = req.method;
    
    let response: NextResponse;
    let statusCode = 200;

    try {
      response = await handler(req, ...args);
      statusCode = response.status;
    } catch (error) {
      statusCode = 500;
      response = NextResponse.json(
        { error: 'Internal Server Error' },
        { status: 500 }
      );
    }

    const responseTime = Date.now() - startTime;
    const userAgent = req.headers.get('user-agent') || undefined;
    const ip = req.headers.get('x-forwarded-for') || 
               req.headers.get('x-real-ip') || 
               'unknown';

    // Record the API metric
    performanceMonitor.recordAPIMetric(
      endpoint,
      method,
      statusCode,
      responseTime,
      userAgent,
      ip
    );

    // Add performance headers
    response.headers.set('X-Response-Time', `${responseTime}ms`);
    response.headers.set('X-Timestamp', new Date().toISOString());

    return response;
  };
}

// Database query performance tracker
class QueryPerformanceTracker {
  private static queries: Array<{
    query: string;
    duration: number;
    timestamp: Date;
    params?: any;
  }> = [];

  static trackQuery<T>(
    queryName: string,
    queryFn: () => Promise<T>,
    params?: any
  ): Promise<T> {
    return new Promise(async (resolve, reject) => {
      const startTime = Date.now();
      
      try {
        const result = await queryFn();
        const duration = Date.now() - startTime;
        
        this.queries.push({
          query: queryName,
          duration,
          timestamp: new Date(),
          params
        });

        // Keep only recent queries
        if (this.queries.length > 1000) {
          this.queries = this.queries.slice(-1000);
        }

        // Log slow queries
        if (duration > 1000) { // Queries taking more than 1 second
          console.warn(`Slow query detected: ${queryName} took ${duration}ms`);
        }

        resolve(result);
      } catch (error) {
        const duration = Date.now() - startTime;
        
        this.queries.push({
          query: `${queryName} (ERROR)`,
          duration,
          timestamp: new Date(),
          params
        });

        reject(error);
      }
    });
  }

  static getSlowQueries(threshold: number = 500): Array<{
    query: string;
    avgDuration: number;
    count: number;
    maxDuration: number;
  }> {
    const queryStats = new Map<string, { durations: number[]; count: number }>();
    
    this.queries
      .filter(q => q.duration >= threshold)
      .forEach(q => {
        const existing = queryStats.get(q.query) || { durations: [], count: 0 };
        existing.durations.push(q.duration);
        existing.count++;
        queryStats.set(q.query, existing);
      });

    return Array.from(queryStats.entries())
      .map(([query, stats]) => ({
        query,
        avgDuration: stats.durations.reduce((a, b) => a + b, 0) / stats.durations.length,
        count: stats.count,
        maxDuration: Math.max(...stats.durations)
      }))
      .sort((a, b) => b.avgDuration - a.avgDuration);
  }
}

// Memory usage tracker
class MemoryTracker {
  private static samples: Array<{
    timestamp: Date;
    usage: NodeJS.MemoryUsage;
  }> = [];

  static recordSample() {
    this.samples.push({
      timestamp: new Date(),
      usage: process.memoryUsage()
    });

    // Keep only last 1000 samples
    if (this.samples.length > 1000) {
      this.samples = this.samples.slice(-1000);
    }
  }

  static getMemoryTrend(minutes: number = 60): {
    samples: Array<{ timestamp: Date; heapUsed: number; heapTotal: number }>;
    trend: 'increasing' | 'decreasing' | 'stable';
    leakSuspected: boolean;
  } {
    const cutoff = new Date(Date.now() - minutes * 60 * 1000);
    const recentSamples = this.samples.filter(s => s.timestamp >= cutoff);
    
    const samples = recentSamples.map(s => ({
      timestamp: s.timestamp,
      heapUsed: s.usage.heapUsed,
      heapTotal: s.usage.heapTotal
    }));

    // Calculate trend
    let trend: 'increasing' | 'decreasing' | 'stable' = 'stable';
    let leakSuspected = false;

    if (samples.length >= 2) {
      const first = samples[0];
      const last = samples[samples.length - 1];
      const change = (last.heapUsed - first.heapUsed) / first.heapUsed;

      if (change > 0.1) {
        trend = 'increasing';
        leakSuspected = change > 0.5; // 50% increase might indicate a leak
      } else if (change < -0.1) {
        trend = 'decreasing';
      }
    }

    return { samples, trend, leakSuspected };
  }

  static startAutoSampling(intervalMs: number = 60000) {
    setInterval(() => {
      this.recordSample();
    }, intervalMs);
  }
}

// Performance alerts
class PerformanceAlerts {
  private static thresholds = {
    responseTime: 2000, // 2 seconds
    errorRate: 0.05, // 5%
    memoryUsage: 0.8, // 80% of heap
    cpuUsage: 0.8 // 80%
  };

  static checkAlerts(): Array<{
    type: string;
    message: string;
    severity: 'warning' | 'critical';
    timestamp: Date;
  }> {
    const alerts = [];
    const stats = performanceMonitor.getStats();

    // Check response time
    if (stats.api.averageResponseTime > this.thresholds.responseTime) {
      alerts.push({
        type: 'high_response_time',
        message: `Average response time is ${stats.api.averageResponseTime}ms (threshold: ${this.thresholds.responseTime}ms)`,
        severity: 'warning' as const,
        timestamp: new Date()
      });
    }

    // Check error rate
    if (stats.api.errorRate > this.thresholds.errorRate) {
      alerts.push({
        type: 'high_error_rate',
        message: `Error rate is ${(stats.api.errorRate * 100).toFixed(2)}% (threshold: ${this.thresholds.errorRate * 100}%)`,
        severity: 'critical' as const,
        timestamp: new Date()
      });
    }

    // Check memory usage
    const memoryUsageRatio = stats.system.memoryUsage.heapUsed / stats.system.memoryUsage.heapTotal;
    if (memoryUsageRatio > this.thresholds.memoryUsage) {
      alerts.push({
        type: 'high_memory_usage',
        message: `Memory usage is ${(memoryUsageRatio * 100).toFixed(2)}% (threshold: ${this.thresholds.memoryUsage * 100}%)`,
        severity: 'warning' as const,
        timestamp: new Date()
      });
    }

    return alerts;
  }
}

// Export utilities
export {
  performanceMonitor,
  QueryPerformanceTracker,
  MemoryTracker,
  PerformanceAlerts
};

// Auto-start memory sampling
MemoryTracker.startAutoSampling();

// Cleanup old metrics every hour
setInterval(() => {
  performanceMonitor.cleanup();
}, 3600000);