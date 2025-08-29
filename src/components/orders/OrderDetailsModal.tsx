'use client';

import { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { 
  User, 
  MapPin, 
  CreditCard, 
  Package, 
  Truck, 
  Clock,
  ExternalLink,
  RefreshCw
} from 'lucide-react';
import { OrderStatusUpdate } from './OrderStatusUpdate';
import { ShippingManagement } from './ShippingManagement';

interface OrderDetails {
  id: string;
  customer: {
    name: string;
    email: string;
    phone?: string;
  };
  shipping: {
    name: string;
    address: string;
    detailAddress: string;
    postalCode: string;
    phone: string;
    fullAddress: string;
  };
  status: string;
  totalAmount: number;
  paymentMethod: string;
  paymentProvider: string;
  items: Array<{
    id: string;
    productId: string;
    title: string;
    price: number;
    quantity: number;
    amount: number;
    product?: {
      id: string;
      title: string;
      imageUrl?: string;
      category?: string;
      tags?: string[];
    };
  }>;
  payment?: {
    id: string;
    paymentKey: string;
    provider: string;
    method: string;
    amount: number;
    status: string;
    requestedAt: string;
    approvedAt?: string;
    canceledAt?: string;
    cancelReason?: string;
    receiptUrl?: string;
    cancels: Array<{
      id: string;
      amount: number;
      reason: string;
      canceledBy: string;
      canceledAt: string;
    }>;
  };
  site: {
    id: string;
    name: string;
    businessInfo?: any;
  };
  createdAt: string;
  updatedAt: string;
  completedAt?: string;
  canceledAt?: string;
  history: Array<{
    type: string;
    field: string;
    new_value: string;
    changed_at: string;
  }>;
}

interface OrderDetailsModalProps {
  siteId: string;
  orderId: string;
  isOpen: boolean;
  onClose: () => void;
  onOrderUpdate?: () => void;
}

export function OrderDetailsModal({ 
  siteId, 
  orderId, 
  isOpen, 
  onClose, 
  onOrderUpdate 
}: OrderDetailsModalProps) {
  const [orderDetails, setOrderDetails] = useState<OrderDetails | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [activeTab, setActiveTab] = useState('overview');

  const fetchOrderDetails = async () => {
    setIsLoading(true);
    try {
      const response = await fetch(`/api/sites/${siteId}/orders/${orderId}`);
      if (response.ok) {
        const data = await response.json();
        if (data.success) {
          setOrderDetails(data.order);
        }
      }
    } catch (error) {
      console.error('주문 상세 조회 오류:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleOrderUpdate = () => {
    fetchOrderDetails();
    onOrderUpdate?.();
  };

  const getStatusBadge = (status: string) => {
    const statusConfig: Record<string, { label: string; variant: 'default' | 'secondary' | 'destructive' | 'outline' }> = {
      'PENDING': { label: '주문 대기', variant: 'outline' },
      'PROCESSING': { label: '처리 중', variant: 'default' },
      'COMPLETED': { label: '처리 완료', variant: 'secondary' },
      'SHIPPED': { label: '배송 중', variant: 'default' },
      'DELIVERED': { label: '배송 완료', variant: 'secondary' },
      'CANCELED': { label: '주문 취소', variant: 'destructive' },
      'FAILED': { label: '주문 실패', variant: 'destructive' },
      'PARTIAL_CANCELED': { label: '부분 취소', variant: 'outline' },
    };

    const config = statusConfig[status] || { label: status, variant: 'outline' as const };
    return <Badge variant={config.variant}>{config.label}</Badge>;
  };

  useEffect(() => {
    if (isOpen && orderId) {
      fetchOrderDetails();
    }
  }, [isOpen, orderId, siteId]);

  if (!orderDetails) {
    return (
      <Dialog open={isOpen} onOpenChange={onClose}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>주문 상세 정보</DialogTitle>
          </DialogHeader>
          <div className="flex items-center justify-center py-8">
            {isLoading ? (
              <div className="flex items-center gap-2">
                <RefreshCw className="w-4 h-4 animate-spin" />
                로딩 중...
              </div>
            ) : (
              <div className="text-gray-500">주문 정보를 불러올 수 없습니다</div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-6xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center justify-between">
            <span>주문 상세 정보</span>
            <div className="flex items-center gap-2">
              {getStatusBadge(orderDetails.status)}
              <Button
                variant="ghost"
                size="sm"
                onClick={fetchOrderDetails}
                disabled={isLoading}
              >
                <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
              </Button>
            </div>
          </DialogTitle>
        </DialogHeader>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="overview">개요</TabsTrigger>
            <TabsTrigger value="items">상품</TabsTrigger>
            <TabsTrigger value="payment">결제</TabsTrigger>
            <TabsTrigger value="shipping">배송</TabsTrigger>
          </TabsList>

          <TabsContent value="overview" className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* 주문 정보 */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Package className="w-5 h-5" />
                    주문 정보
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="flex justify-between">
                    <span className="text-gray-600">주문번호</span>
                    <span className="font-medium">{orderDetails.id}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">주문일시</span>
                    <span className="font-medium">
                      {new Date(orderDetails.createdAt).toLocaleString('ko-KR')}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">주문상태</span>
                    {getStatusBadge(orderDetails.status)}
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">총 주문금액</span>
                    <span className="font-bold text-lg">
                      {orderDetails.totalAmount.toLocaleString()}원
                    </span>
                  </div>
                  {orderDetails.completedAt && (
                    <div className="flex justify-between">
                      <span className="text-gray-600">완료일시</span>
                      <span className="font-medium">
                        {new Date(orderDetails.completedAt).toLocaleString('ko-KR')}
                      </span>
                    </div>
                  )}
                  {orderDetails.canceledAt && (
                    <div className="flex justify-between">
                      <span className="text-gray-600">취소일시</span>
                      <span className="font-medium">
                        {new Date(orderDetails.canceledAt).toLocaleString('ko-KR')}
                      </span>
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* 고객 정보 */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <User className="w-5 h-5" />
                    고객 정보
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="flex justify-between">
                    <span className="text-gray-600">고객명</span>
                    <span className="font-medium">{orderDetails.customer.name}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">이메일</span>
                    <span className="font-medium">{orderDetails.customer.email}</span>
                  </div>
                  {orderDetails.customer.phone && (
                    <div className="flex justify-between">
                      <span className="text-gray-600">전화번호</span>
                      <span className="font-medium">{orderDetails.customer.phone}</span>
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* 배송지 정보 */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <MapPin className="w-5 h-5" />
                    배송지 정보
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="flex justify-between">
                    <span className="text-gray-600">받는분</span>
                    <span className="font-medium">{orderDetails.shipping.name}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">연락처</span>
                    <span className="font-medium">{orderDetails.shipping.phone}</span>
                  </div>
                  <div>
                    <span className="text-gray-600">주소</span>
                    <div className="mt-1 text-sm">
                      <div>({orderDetails.shipping.postalCode})</div>
                      <div>{orderDetails.shipping.address}</div>
                      <div>{orderDetails.shipping.detailAddress}</div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* 상태 변경 */}
              <Card>
                <CardHeader>
                  <CardTitle>주문 상태 관리</CardTitle>
                </CardHeader>
                <CardContent>
                  <OrderStatusUpdate
                    siteId={siteId}
                    orderId={orderDetails.id}
                    currentStatus={orderDetails.status}
                    onStatusUpdate={handleOrderUpdate}
                  />
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          <TabsContent value="items" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>주문 상품 목록</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {orderDetails.items.map((item) => (
                    <div key={item.id} className="flex items-center gap-4 p-4 border rounded-lg">
                      <div className="w-16 h-16 bg-gray-100 rounded-lg overflow-hidden">
                        {item.product?.imageUrl ? (
                          <img
                            src={item.product.imageUrl}
                            alt={item.title}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-gray-400">
                            <Package className="w-6 h-6" />
                          </div>
                        )}
                      </div>
                      <div className="flex-1">
                        <h4 className="font-medium">{item.title}</h4>
                        {item.product?.category && (
                          <p className="text-sm text-gray-600">{item.product.category}</p>
                        )}
                        <div className="flex items-center gap-4 mt-2">
                          <span className="text-sm text-gray-600">
                            {item.price.toLocaleString()}원 × {item.quantity}개
                          </span>
                          <span className="font-medium">
                            {item.amount.toLocaleString()}원
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                  <div className="border-t pt-4">
                    <div className="flex justify-between font-bold text-lg">
                      <span>총 주문금액</span>
                      <span>{orderDetails.totalAmount.toLocaleString()}원</span>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="payment" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <CreditCard className="w-5 h-5" />
                  결제 정보
                </CardTitle>
              </CardHeader>
              <CardContent>
                {orderDetails.payment ? (
                  <div className="space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                      <div className="flex justify-between">
                        <span className="text-gray-600">결제 방법</span>
                        <span className="font-medium">{orderDetails.payment.method}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-600">결제 상태</span>
                        <Badge variant={orderDetails.payment.status === 'DONE' ? 'secondary' : 'outline'}>
                          {orderDetails.payment.status}
                        </Badge>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-600">결제 금액</span>
                        <span className="font-medium">
                          {orderDetails.payment.amount.toLocaleString()}원
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-600">결제 제공자</span>
                        <span className="font-medium">{orderDetails.payment.provider}</span>
                      </div>
                    </div>

                    {orderDetails.payment.approvedAt && (
                      <div className="flex justify-between">
                        <span className="text-gray-600">승인 일시</span>
                        <span className="font-medium">
                          {new Date(orderDetails.payment.approvedAt).toLocaleString('ko-KR')}
                        </span>
                      </div>
                    )}

                    {orderDetails.payment.receiptUrl && (
                      <div className="flex justify-between">
                        <span className="text-gray-600">영수증</span>
                        <a
                          href={orderDetails.payment.receiptUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center gap-1 text-blue-600 hover:text-blue-800"
                        >
                          영수증 보기
                          <ExternalLink className="w-4 h-4" />
                        </a>
                      </div>
                    )}

                    {orderDetails.payment.cancels.length > 0 && (
                      <div className="border-t pt-4">
                        <h4 className="font-medium mb-2">환불 내역</h4>
                        <div className="space-y-2">
                          {orderDetails.payment.cancels.map((cancel) => (
                            <div key={cancel.id} className="flex justify-between text-sm">
                              <span>{cancel.reason}</span>
                              <span>{cancel.amount.toLocaleString()}원</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="text-gray-500">결제 정보가 없습니다</div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="shipping" className="space-y-4">
            <ShippingManagement
              siteId={siteId}
              orderId={orderDetails.id}
              currentStatus={orderDetails.status}
              onShippingUpdate={handleOrderUpdate}
            />
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}