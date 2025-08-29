import { Prisma } from '@prisma/client';
import { prisma } from './prisma';

// Optimized query builders with proper indexing and pagination
export class QueryOptimizer {
  
  // Optimized site queries
  static getSiteWithRelations(siteId: string) {
    return prisma.site.findUnique({
      where: { id: siteId },
      include: {
        pages: {
          include: {
            sections: {
              orderBy: { order: 'asc' }
            }
          },
          orderBy: { order: 'asc' }
        },
        settings: true,
        owner: {
          select: { id: true, email: true }
        }
      }
    });
  }

  static getSiteBySlug(slug: string) {
    return prisma.site.findUnique({
      where: { 
        slug,
        status: 'PUBLISHED' // Only published sites
      },
      include: {
        pages: {
          include: {
            sections: {
              orderBy: { order: 'asc' }
            }
          },
          orderBy: { order: 'asc' }
        },
        products: {
          where: { isActive: true },
          orderBy: { createdAt: 'desc' },
          take: 50 // Limit initial load
        }
      }
    });
  }

  // Optimized product queries with pagination and filtering
  static getProducts(params: {
    siteId: string;
    page?: number;
    limit?: number;
    search?: string;
    category?: string;
    isActive?: boolean;
    sortBy?: 'createdAt' | 'title' | 'price' | 'stock';
    sortOrder?: 'asc' | 'desc';
  }) {
    const {
      siteId,
      page = 1,
      limit = 20,
      search,
      category,
      isActive,
      sortBy = 'createdAt',
      sortOrder = 'desc'
    } = params;

    const skip = (page - 1) * limit;
    
    // Build where clause
    const where: Prisma.ProductWhereInput = {
      siteId,
      ...(isActive !== undefined && { isActive }),
      ...(category && { category }),
      ...(search && {
        OR: [
          { title: { contains: search, mode: 'insensitive' } },
          { tags: { has: search } }
        ]
      })
    };

    // Build orderBy clause
    const orderBy: Prisma.ProductOrderByWithRelationInput = {
      [sortBy]: sortOrder
    };

    return Promise.all([
      prisma.product.findMany({
        where,
        orderBy,
        skip,
        take: limit,
        include: {
          _count: {
            select: { orderItems: true }
          }
        }
      }),
      prisma.product.count({ where })
    ]);
  }

  // Optimized order queries with complex filtering
  static getOrders(params: {
    siteId: string;
    page?: number;
    limit?: number;
    status?: string[];
    customerEmail?: string;
    dateFrom?: Date;
    dateTo?: Date;
    sortBy?: 'createdAt' | 'totalAmount' | 'status';
    sortOrder?: 'asc' | 'desc';
  }) {
    const {
      siteId,
      page = 1,
      limit = 20,
      status,
      customerEmail,
      dateFrom,
      dateTo,
      sortBy = 'createdAt',
      sortOrder = 'desc'
    } = params;

    const skip = (page - 1) * limit;
    
    // Build where clause
    const where: Prisma.OrderWhereInput = {
      siteId,
      ...(status && status.length > 0 && { status: { in: status as any[] } }),
      ...(customerEmail && { 
        customerEmail: { contains: customerEmail, mode: 'insensitive' } 
      }),
      ...(dateFrom || dateTo) && {
        createdAt: {
          ...(dateFrom && { gte: dateFrom }),
          ...(dateTo && { lte: dateTo })
        }
      }
    };

    const orderBy: Prisma.OrderOrderByWithRelationInput = {
      [sortBy]: sortOrder
    };

    return Promise.all([
      prisma.order.findMany({
        where,
        orderBy,
        skip,
        take: limit,
        include: {
          items: {
            include: {
              product: {
                select: { id: true, title: true, imageUrl: true }
              }
            }
          },
          payment: {
            select: { id: true, status: true, method: true }
          },
          shipping: {
            select: { id: true, status: true, trackingNumber: true }
          }
        }
      }),
      prisma.order.count({ where })
    ]);
  }

  // Optimized notification queries
  static getNotifications(params: {
    userId: string;
    page?: number;
    limit?: number;
    isRead?: boolean;
    type?: string;
  }) {
    const {
      userId,
      page = 1,
      limit = 20,
      isRead,
      type
    } = params;

    const skip = (page - 1) * limit;
    
    const where: Prisma.NotificationWhereInput = {
      userId,
      ...(isRead !== undefined && { isRead }),
      ...(type && { type })
    };

    return Promise.all([
      prisma.notification.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
        include: {
          site: {
            select: { id: true, name: true, slug: true }
          },
          order: {
            select: { id: true, customerName: true, totalAmount: true }
          },
          product: {
            select: { id: true, title: true, stock: true }
          }
        }
      }),
      prisma.notification.count({ where })
    ]);
  }

  // Batch operations for better performance
  static async batchUpdateProductStock(updates: Array<{ id: string; stock: number }>) {
    const transactions = updates.map(({ id, stock }) =>
      prisma.product.update({
        where: { id },
        data: { stock }
      })
    );

    return prisma.$transaction(transactions);
  }

  static async batchCreateNotifications(notifications: Array<{
    userId: string;
    type: string;
    title: string;
    message: string;
    data?: any;
    siteId?: string;
    orderId?: string;
    productId?: string;
  }>) {
    return prisma.notification.createMany({
      data: notifications
    });
  }

  // Analytics queries with aggregation
  static async getSiteAnalytics(siteId: string, dateFrom: Date, dateTo: Date) {
    const [
      orderStats,
      productStats,
      revenueByDay,
      topProducts
    ] = await Promise.all([
      // Order statistics
      prisma.order.aggregate({
        where: {
          siteId,
          createdAt: { gte: dateFrom, lte: dateTo }
        },
        _count: { id: true },
        _sum: { totalAmount: true },
        _avg: { totalAmount: true }
      }),

      // Product statistics
      prisma.product.aggregate({
        where: { siteId, isActive: true },
        _count: { id: true },
        _sum: { stock: true }
      }),

      // Revenue by day
      prisma.$queryRaw`
        SELECT 
          DATE(created_at) as date,
          COUNT(*) as order_count,
          SUM(total_amount) as revenue
        FROM orders 
        WHERE site_id = ${siteId} 
          AND created_at >= ${dateFrom} 
          AND created_at <= ${dateTo}
          AND status IN ('COMPLETED', 'SHIPPED', 'DELIVERED')
        GROUP BY DATE(created_at)
        ORDER BY date DESC
      `,

      // Top selling products
      prisma.$queryRaw`
        SELECT 
          p.id,
          p.title,
          p.price,
          SUM(oi.quantity) as total_sold,
          SUM(oi.amount) as total_revenue
        FROM products p
        JOIN order_items oi ON p.id = oi.product_id
        JOIN orders o ON oi.order_id = o.id
        WHERE p.site_id = ${siteId}
          AND o.created_at >= ${dateFrom}
          AND o.created_at <= ${dateTo}
          AND o.status IN ('COMPLETED', 'SHIPPED', 'DELIVERED')
        GROUP BY p.id, p.title, p.price
        ORDER BY total_sold DESC
        LIMIT 10
      `
    ]);

    return {
      orders: orderStats,
      products: productStats,
      revenueByDay,
      topProducts
    };
  }

  // Low stock alerts
  static async getLowStockProducts(siteId: string) {
    return prisma.product.findMany({
      where: {
        siteId,
        isActive: true,
        OR: [
          { stock: { lte: prisma.product.fields.lowStockAlert } },
          { AND: [{ lowStockAlert: null }, { stock: { lte: 10 } }] }
        ]
      },
      orderBy: { stock: 'asc' },
      select: {
        id: true,
        title: true,
        stock: true,
        lowStockAlert: true,
        category: true
      }
    });
  }

  // Bulk operations with transaction
  static async bulkUpdateOrderStatus(
    orderIds: string[],
    status: string,
    updatedBy: string
  ) {
    return prisma.$transaction(async (tx) => {
      // Update orders
      const updatedOrders = await tx.order.updateMany({
        where: { id: { in: orderIds } },
        data: { 
          status: status as any,
          updatedAt: new Date()
        }
      });

      // Create notifications for customers
      const orders = await tx.order.findMany({
        where: { id: { in: orderIds } },
        select: { 
          id: true, 
          customerEmail: true, 
          customerName: true,
          siteId: true
        }
      });

      const notifications = orders.map(order => ({
        userId: updatedBy, // This should be the customer's user ID in a real system
        type: `ORDER_${status}`,
        title: 'Order Status Updated',
        message: `Your order status has been updated to ${status}`,
        data: { orderId: order.id, newStatus: status },
        siteId: order.siteId,
        orderId: order.id
      }));

      if (notifications.length > 0) {
        await tx.notification.createMany({
          data: notifications
        });
      }

      return { updatedCount: updatedOrders.count, notificationCount: notifications.length };
    });
  }

  // Connection pooling optimization
  static async healthCheck() {
    try {
      await prisma.$queryRaw`SELECT 1`;
      return { status: 'healthy', timestamp: new Date() };
    } catch (error) {
      return { 
        status: 'unhealthy', 
        error: error instanceof Error ? error.message : 'Unknown error',
        timestamp: new Date() 
      };
    }
  }

  // Query performance monitoring
  static async getSlowQueries(limit: number = 10) {
    // This would typically integrate with PostgreSQL's pg_stat_statements
    // For now, return a placeholder structure
    return {
      slowQueries: [],
      averageQueryTime: 0,
      totalQueries: 0
    };
  }
}

// Query result caching decorator
export function withQueryCache<T extends any[], R>(
  cacheKey: string,
  ttlSeconds: number = 300
) {
  return function decorator(
    target: any,
    propertyName: string,
    descriptor: TypedPropertyDescriptor<(...args: T) => Promise<R>>
  ) {
    const method = descriptor.value!;
    
    descriptor.value = async function (...args: T): Promise<R> {
      // This would integrate with the cache system
      // For now, just call the original method
      return method.apply(this, args);
    };
  };
}

// Database connection optimization
export class ConnectionManager {
  private static instance: ConnectionManager;
  private connectionCount = 0;
  private maxConnections = 20;

  static getInstance(): ConnectionManager {
    if (!ConnectionManager.instance) {
      ConnectionManager.instance = new ConnectionManager();
    }
    return ConnectionManager.instance;
  }

  async getConnection() {
    if (this.connectionCount >= this.maxConnections) {
      throw new Error('Maximum database connections reached');
    }
    
    this.connectionCount++;
    return prisma;
  }

  releaseConnection() {
    if (this.connectionCount > 0) {
      this.connectionCount--;
    }
  }

  getStats() {
    return {
      activeConnections: this.connectionCount,
      maxConnections: this.maxConnections,
      utilizationRatio: this.connectionCount / this.maxConnections
    };
  }
}