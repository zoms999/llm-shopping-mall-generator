'use client';

import { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import { OrderDashboard } from '@/components/orders/OrderDashboard';
import { OrderTable } from '@/components/orders/OrderTable';
import { Card, CardContent } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Package, BarChart3 } from 'lucide-react';

interface OrderStats {
  totalOrders: number;
  statusCounts: Record<string, number>;
  totalRevenue: number;
  averageOrderValue: number;
  recentOrdersCount: number;
}

export default function OrderManagementPage() {
  const params = useParams();
  const siteId = params.siteId as string;
  
  const [stats, setStats] = useState<OrderStats>({
    totalOrders: 0,
    statusCounts: {},
    totalRevenue: 0,
    averageOrderValue: 0,
    recentOrdersCount: 0,
  });
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('dashboard');

  const fetchStats = async () => {
    setIsLoading(true);
    try {
      // 기본 주문 통계 조회
      const ordersResponse = await fetch(`/api/sites/${siteId}/orders?limit=1`);
      if (ordersResponse.ok) {
        const ordersData = await ordersResponse.json();
        if (ordersData.success) {
          // 매출 및 평균 주문 금액 계산을 위한 추가 API 호출이 필요
          // 현재는 기본 통계만 사용
          const totalOrders = ordersData.statistics.totalOrders;
          const statusCounts = ordersData.statistics.statusCounts;
          
          // 임시로 매출 데이터 계산 (실제로는 별도 API 필요)
          const estimatedRevenue = totalOrders * 50000; // 평균 주문 금액 가정
          const averageOrderValue = totalOrders > 0 ? estimatedRevenue / totalOrders : 0;
          
          setStats({
            totalOrders,
            statusCounts,
            totalRevenue: estimatedRevenue,
            averageOrderValue,
            recentOrdersCount: statusCounts.PENDING || 0,
          });
        }
      }
    } catch (error) {
      console.error('통계 조회 오류:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleStatsUpdate = (newStats: OrderStats) => {
    setStats(newStats);
  };

  const handleOrderUpdate = () => {
    fetchStats();
  };

  useEffect(() => {
    if (siteId) {
      fetchStats();
    }
  }, [siteId]);

  if (isLoading) {
    return (
      <div className="container mx-auto px-4 py-8">
        <div className="flex items-center justify-center min-h-[400px]">
          <div className="flex items-center gap-2">
            <Package className="w-6 h-6 animate-pulse" />
            <span>주문 데이터를 불러오는 중...</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold mb-2">주문 관리</h1>
        <p className="text-gray-600">
          주문 현황을 확인하고 주문 상태를 관리하세요
        </p>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="grid w-full grid-cols-2 mb-6">
          <TabsTrigger value="dashboard" className="flex items-center gap-2">
            <BarChart3 className="w-4 h-4" />
            대시보드
          </TabsTrigger>
          <TabsTrigger value="orders" className="flex items-center gap-2">
            <Package className="w-4 h-4" />
            주문 목록
          </TabsTrigger>
        </TabsList>

        <TabsContent value="dashboard">
          <OrderDashboard
            siteId={siteId}
            stats={stats}
            onStatsUpdate={handleStatsUpdate}
          />
        </TabsContent>

        <TabsContent value="orders">
          <OrderTable
            siteId={siteId}
            onOrderUpdate={handleOrderUpdate}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}