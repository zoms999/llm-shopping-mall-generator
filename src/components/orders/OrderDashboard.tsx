'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { 
  Package, 
  Clock, 
  CheckCircle, 
  Truck, 
  MapPin, 
  XCircle,
  TrendingUp,
  DollarSign
} from 'lucide-react';

interface OrderStats {
  totalOrders: number;
  statusCounts: Record<string, number>;
  totalRevenue: number;
  averageOrderValue: number;
  recentOrdersCount: number;
}

interface OrderDashboardProps {
  siteId: string;
  stats: OrderStats;
  onStatsUpdate?: (stats: OrderStats) => void;
}

export function OrderDashboard({ siteId, stats, onStatsUpdate }: OrderDashboardProps) {
  const [isLoading, setIsLoading] = useState(false);

  const statusConfig = {
    PENDING: { label: '주문 대기', icon: Clock, color: 'bg-yellow-500', textColor: 'text-yellow-700' },
    PROCESSING: { label: '처리 중', icon: Package, color: 'bg-blue-500', textColor: 'text-blue-700' },
    COMPLETED: { label: '처리 완료', icon: CheckCircle, color: 'bg-green-500', textColor: 'text-green-700' },
    SHIPPED: { label: '배송 중', icon: Truck, color: 'bg-purple-500', textColor: 'text-purple-700' },
    DELIVERED: { label: '배송 완료', icon: MapPin, color: 'bg-emerald-500', textColor: 'text-emerald-700' },
    CANCELED: { label: '주문 취소', icon: XCircle, color: 'bg-red-500', textColor: 'text-red-700' },
    FAILED: { label: '주문 실패', icon: XCircle, color: 'bg-gray-500', textColor: 'text-gray-700' },
    PARTIAL_CANCELED: { label: '부분 취소', icon: XCircle, color: 'bg-orange-500', textColor: 'text-orange-700' },
  };

  const refreshStats = async () => {
    if (isLoading) return;
    
    setIsLoading(true);
    try {
      const response = await fetch(`/api/sites/${siteId}/orders?limit=1`);
      if (response.ok) {
        const data = await response.json();
        if (data.success && onStatsUpdate) {
          onStatsUpdate({
            totalOrders: data.statistics.totalOrders,
            statusCounts: data.statistics.statusCounts,
            totalRevenue: stats.totalRevenue, // 별도 API에서 가져와야 함
            averageOrderValue: stats.averageOrderValue,
            recentOrdersCount: stats.recentOrdersCount,
          });
        }
      }
    } catch (error) {
      console.error('통계 새로고침 오류:', error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    // 컴포넌트 마운트 시 통계 새로고침
    refreshStats();
  }, [siteId]);

  return (
    <div className="space-y-6">
      {/* 주요 지표 카드 */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">총 주문 수</p>
                <p className="text-2xl font-bold">{stats.totalOrders.toLocaleString()}</p>
              </div>
              <div className="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center">
                <Package className="w-6 h-6 text-blue-600" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">총 매출</p>
                <p className="text-2xl font-bold">{stats.totalRevenue.toLocaleString()}원</p>
              </div>
              <div className="w-12 h-12 bg-green-100 rounded-lg flex items-center justify-center">
                <DollarSign className="w-6 h-6 text-green-600" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">평균 주문 금액</p>
                <p className="text-2xl font-bold">{stats.averageOrderValue.toLocaleString()}원</p>
              </div>
              <div className="w-12 h-12 bg-purple-100 rounded-lg flex items-center justify-center">
                <TrendingUp className="w-6 h-6 text-purple-600" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">최근 24시간</p>
                <p className="text-2xl font-bold">{stats.recentOrdersCount}</p>
                <p className="text-xs text-gray-500">새 주문</p>
              </div>
              <div className="w-12 h-12 bg-orange-100 rounded-lg flex items-center justify-center">
                <Clock className="w-6 h-6 text-orange-600" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* 주문 상태별 통계 */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            <span>주문 상태별 현황</span>
            <button
              onClick={refreshStats}
              disabled={isLoading}
              className="text-sm text-blue-600 hover:text-blue-800 disabled:opacity-50"
            >
              {isLoading ? '새로고침 중...' : '새로고침'}
            </button>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-8 gap-4">
            {Object.entries(statusConfig).map(([status, config]) => {
              const count = stats.statusCounts[status] || 0;
              const Icon = config.icon;
              
              return (
                <div key={status} className="text-center">
                  <div className={`w-12 h-12 ${config.color} rounded-lg flex items-center justify-center mx-auto mb-2`}>
                    <Icon className="w-6 h-6 text-white" />
                  </div>
                  <p className="text-2xl font-bold">{count}</p>
                  <p className={`text-xs ${config.textColor} font-medium`}>
                    {config.label}
                  </p>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* 주문 상태 분포 */}
      <Card>
        <CardHeader>
          <CardTitle>주문 상태 분포</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {Object.entries(statusConfig).map(([status, config]) => {
              const count = stats.statusCounts[status] || 0;
              const percentage = stats.totalOrders > 0 ? (count / stats.totalOrders) * 100 : 0;
              
              if (count === 0) return null;
              
              return (
                <div key={status} className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <Badge variant="secondary" className={config.textColor}>
                      {config.label}
                    </Badge>
                    <span className="text-sm text-gray-600">
                      {count}건 ({percentage.toFixed(1)}%)
                    </span>
                  </div>
                  <div className="flex-1 mx-4">
                    <div className="w-full bg-gray-200 rounded-full h-2">
                      <div
                        className={`h-2 rounded-full ${config.color}`}
                        style={{ width: `${percentage}%` }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}