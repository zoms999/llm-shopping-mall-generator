import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth-config';
import { performanceMonitor } from '@/lib/performance-monitor';
import { getCacheHealth } from '@/lib/cache';

// Prometheus-style metrics endpoint
export async function GET(request: NextRequest) {
  try {
    // Basic authentication check (in production, use proper API key authentication)
    const session = await getServerSession(authOptions);
    
    // Allow access from monitoring systems (configure IP whitelist in production)
    const userAgent = request.headers.get('user-agent') || '';
    const isMonitoringRequest = userAgent.includes('Prometheus') || 
                               userAgent.includes('curl') ||
                               request.headers.get('x-monitoring-token') === process.env.MONITORING_TOKEN;

    if (!session && !isMonitoringRequest) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Get performance statistics
    const stats = performanceMonitor.getStats();
    const cacheHealth = getCacheHealth();
    const memoryUsage = process.memoryUsage();

    // Generate Prometheus-style metrics
    const metrics = [];

    // Application info
    metrics.push(`# HELP app_info Application information`);
    metrics.push(`# TYPE app_info gauge`);
    metrics.push(`app_info{version="${process.env.APP_VERSION || '1.0.0'}",environment="${process.env.NODE_ENV || 'development'}"} 1`);

    // Uptime
    metrics.push(`# HELP app_uptime_seconds Application uptime in seconds`);
    metrics.push(`# TYPE app_uptime_seconds counter`);
    metrics.push(`app_uptime_seconds ${process.uptime()}`);

    // Memory metrics
    metrics.push(`# HELP app_memory_usage_bytes Memory usage in bytes`);
    metrics.push(`# TYPE app_memory_usage_bytes gauge`);
    metrics.push(`app_memory_usage_bytes{type="heap_used"} ${memoryUsage.heapUsed}`);
    metrics.push(`app_memory_usage_bytes{type="heap_total"} ${memoryUsage.heapTotal}`);
    metrics.push(`app_memory_usage_bytes{type="external"} ${memoryUsage.external}`);
    metrics.push(`app_memory_usage_bytes{type="rss"} ${memoryUsage.rss}`);

    // API metrics
    metrics.push(`# HELP app_http_requests_total Total number of HTTP requests`);
    metrics.push(`# TYPE app_http_requests_total counter`);
    metrics.push(`app_http_requests_total ${stats.api.totalRequests}`);

    metrics.push(`# HELP app_http_request_duration_seconds HTTP request duration in seconds`);
    metrics.push(`# TYPE app_http_request_duration_seconds histogram`);
    metrics.push(`app_http_request_duration_seconds_sum ${stats.api.averageResponseTime * stats.api.totalRequests / 1000}`);
    metrics.push(`app_http_request_duration_seconds_count ${stats.api.totalRequests}`);

    metrics.push(`# HELP app_http_error_rate HTTP error rate`);
    metrics.push(`# TYPE app_http_error_rate gauge`);
    metrics.push(`app_http_error_rate ${stats.api.errorRate}`);

    // Cache metrics
    metrics.push(`# HELP app_cache_size Current cache size`);
    metrics.push(`# TYPE app_cache_size gauge`);
    metrics.push(`app_cache_size ${cacheHealth.stats.size}`);

    metrics.push(`# HELP app_cache_max_size Maximum cache size`);
    metrics.push(`# TYPE app_cache_max_size gauge`);
    metrics.push(`app_cache_max_size ${cacheHealth.stats.maxSize}`);

    metrics.push(`# HELP app_cache_status Cache status (1=healthy, 0=degraded)`);
    metrics.push(`# TYPE app_cache_status gauge`);
    metrics.push(`app_cache_status ${cacheHealth.status === 'healthy' ? 1 : 0}`);

    // Slow endpoints
    if (stats.api.slowestEndpoints.length > 0) {
      metrics.push(`# HELP app_slow_endpoints_duration_seconds Slow endpoints average duration`);
      metrics.push(`# TYPE app_slow_endpoints_duration_seconds gauge`);
      
      stats.api.slowestEndpoints.forEach((endpoint: any) => {
        const sanitizedEndpoint = endpoint.endpoint.replace(/[^a-zA-Z0-9_]/g, '_');
        metrics.push(`app_slow_endpoints_duration_seconds{endpoint="${sanitizedEndpoint}"} ${endpoint.avgTime / 1000}`);
      });
    }

    // CPU usage (if available)
    try {
      const cpuUsage = process.cpuUsage();
      metrics.push(`# HELP app_cpu_usage_seconds CPU usage in seconds`);
      metrics.push(`# TYPE app_cpu_usage_seconds counter`);
      metrics.push(`app_cpu_usage_seconds{type="user"} ${cpuUsage.user / 1000000}`); // Convert microseconds to seconds
      metrics.push(`app_cpu_usage_seconds{type="system"} ${cpuUsage.system / 1000000}`);
    } catch (error) {
      // CPU usage not available
    }

    // Custom business metrics (example)
    try {
      // You could add custom metrics here, such as:
      // - Number of active sites
      // - Number of orders processed
      // - Payment success rate
      // - etc.
      
      metrics.push(`# HELP app_custom_metrics Custom application metrics`);
      metrics.push(`# TYPE app_custom_metrics gauge`);
      metrics.push(`app_custom_metrics{type="example"} 1`);
    } catch (error) {
      // Custom metrics not available
    }

    // Join all metrics with newlines
    const metricsText = metrics.join('\n') + '\n';

    return new NextResponse(metricsText, {
      status: 200,
      headers: {
        'Content-Type': 'text/plain; version=0.0.4; charset=utf-8',
        'Cache-Control': 'no-cache, no-store, must-revalidate'
      }
    });

  } catch (error) {
    console.error('Error generating metrics:', error);
    return NextResponse.json(
      { error: 'Failed to generate metrics' },
      { status: 500 }
    );
  }
}