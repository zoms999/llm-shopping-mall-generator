import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth-config';
import { 
  performanceMonitor, 
  QueryPerformanceTracker, 
  MemoryTracker, 
  PerformanceAlerts 
} from '@/lib/performance-monitor';
import { getCacheHealth } from '@/lib/cache';
import { QueryOptimizer } from '@/lib/query-optimization';

// 성능 대시보드 데이터 조회 (GET)
export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    
    // 관리자 권한 확인 (실제 구현에서는 더 엄격한 권한 체크 필요)
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const timeWindow = parseInt(searchParams.get('timeWindow') || '3600000'); // 1 hour default

    // 성능 통계 수집
    const [
      performanceStats,
      slowQueries,
      memoryTrend,
      alerts,
      cacheHealth,
      dbHealth
    ] = await Promise.all([
      performanceMonitor.getStats(timeWindow),
      QueryPerformanceTracker.getSlowQueries(500), // Queries slower than 500ms
      MemoryTracker.getMemoryTrend(60), // Last 60 minutes
      PerformanceAlerts.checkAlerts(),
      getCacheHealth(),
      QueryOptimizer.healthCheck()
    ]);

    // 추가 시스템 메트릭
    const systemMetrics = {
      nodeVersion: process.version,
      platform: process.platform,
      arch: process.arch,
      pid: process.pid,
      uptime: process.uptime(),
      loadAverage: process.platform !== 'win32' && 'loadavg' in process ? (process as any).loadavg() : null,
      memoryUsage: process.memoryUsage(),
      cpuUsage: process.cpuUsage()
    };

    // 응답 데이터 구성
    const dashboardData = {
      timestamp: new Date().toISOString(),
      timeWindow,
      performance: performanceStats,
      database: {
        health: dbHealth,
        slowQueries: slowQueries.slice(0, 10), // Top 10 slow queries
      },
      memory: {
        current: systemMetrics.memoryUsage,
        trend: memoryTrend,
        alerts: alerts.filter(a => a.type === 'high_memory_usage')
      },
      cache: cacheHealth,
      alerts: alerts,
      system: systemMetrics,
      recommendations: generateRecommendations(performanceStats, slowQueries, memoryTrend, alerts)
    };

    return NextResponse.json(dashboardData);

  } catch (error) {
    console.error('Error fetching performance data:', error);
    return NextResponse.json(
      { error: 'Failed to fetch performance data' },
      { status: 500 }
    );
  }
}

// 성능 최적화 권장사항 생성
function generateRecommendations(
  performanceStats: any,
  slowQueries: any[],
  memoryTrend: any,
  alerts: any[]
): Array<{
  type: 'performance' | 'database' | 'memory' | 'cache';
  priority: 'low' | 'medium' | 'high' | 'critical';
  title: string;
  description: string;
  action: string;
}> {
  const recommendations = [];

  // API 성능 권장사항
  if (performanceStats.api.averageResponseTime > 1000) {
    recommendations.push({
      type: 'performance' as const,
      priority: 'high' as const,
      title: 'High API Response Time',
      description: `Average response time is ${performanceStats.api.averageResponseTime}ms, which is above the recommended 1000ms threshold.`,
      action: 'Consider implementing caching, optimizing database queries, or scaling server resources.'
    });
  }

  // 데이터베이스 권장사항
  if (slowQueries.length > 0) {
    const slowestQuery = slowQueries[0];
    recommendations.push({
      type: 'database' as const,
      priority: slowestQuery.avgDuration > 2000 ? 'critical' as const : 'high' as const,
      title: 'Slow Database Queries Detected',
      description: `${slowQueries.length} slow queries found. Slowest: "${slowestQuery.query}" (${slowestQuery.avgDuration}ms avg)`,
      action: 'Add database indexes, optimize query structure, or implement query result caching.'
    });
  }

  // 메모리 권장사항
  if (memoryTrend.leakSuspected) {
    recommendations.push({
      type: 'memory' as const,
      priority: 'critical' as const,
      title: 'Potential Memory Leak Detected',
      description: 'Memory usage has increased significantly over time, suggesting a possible memory leak.',
      action: 'Review application code for memory leaks, implement proper cleanup, and consider restarting the application.'
    });
  } else if (memoryTrend.trend === 'increasing') {
    recommendations.push({
      type: 'memory' as const,
      priority: 'medium' as const,
      title: 'Increasing Memory Usage',
      description: 'Memory usage is gradually increasing over time.',
      action: 'Monitor memory usage patterns and consider implementing memory optimization strategies.'
    });
  }

  // 오류율 권장사항
  if (performanceStats.api.errorRate > 0.01) { // 1% error rate
    recommendations.push({
      type: 'performance' as const,
      priority: performanceStats.api.errorRate > 0.05 ? 'critical' as const : 'high' as const,
      title: 'High Error Rate',
      description: `API error rate is ${(performanceStats.api.errorRate * 100).toFixed(2)}%, which is above the recommended 1% threshold.`,
      action: 'Review error logs, improve error handling, and fix underlying issues causing failures.'
    });
  }

  // 느린 엔드포인트 권장사항
  const slowEndpoints = performanceStats.api.slowestEndpoints.filter((ep: any) => ep.avgTime > 1000);
  if (slowEndpoints.length > 0) {
    recommendations.push({
      type: 'performance' as const,
      priority: 'medium' as const,
      title: 'Slow API Endpoints',
      description: `${slowEndpoints.length} endpoints have average response times over 1000ms.`,
      action: 'Optimize slow endpoints by implementing caching, database query optimization, or code improvements.'
    });
  }

  return recommendations.sort((a, b) => {
    const priorityOrder = { critical: 4, high: 3, medium: 2, low: 1 };
    return priorityOrder[b.priority] - priorityOrder[a.priority];
  });
}

// 성능 메트릭 리셋 (POST)
export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const { action } = body;

    switch (action) {
      case 'reset_metrics':
        // 메트릭 초기화 (실제 구현에서는 더 세밀한 제어 필요)
        performanceMonitor.cleanup(0); // Clear all metrics
        return NextResponse.json({ message: 'Performance metrics reset successfully' });

      case 'clear_cache':
        // 캐시 초기화
        const { cache } = await import('@/lib/cache');
        cache.clear();
        return NextResponse.json({ message: 'Cache cleared successfully' });

      default:
        return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
    }

  } catch (error) {
    console.error('Error performing performance action:', error);
    return NextResponse.json(
      { error: 'Failed to perform action' },
      { status: 500 }
    );
  }
}