'use client';

import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { 
  Truck, 
  Package, 
  ExternalLink, 
  Calendar, 
  AlertCircle, 
  CheckCircle,
  RefreshCw
} from 'lucide-react';

interface ShippingInfo {
  id: string;
  trackingNumber: string;
  carrier: string;
  shippedAt: string;
  estimatedDelivery?: string;
  deliveredAt?: string;
  notes?: string;
  status: string;
  trackingUrl: string;
  createdAt: string;
  updatedAt: string;
}

interface ShippingManagementProps {
  siteId: string;
  orderId: string;
  currentStatus: string;
  onShippingUpdate?: () => void;
}

export function ShippingManagement({ 
  siteId, 
  orderId, 
  currentStatus, 
  onShippingUpdate 
}: ShippingManagementProps) {
  const [shippingInfo, setShippingInfo] = useState<ShippingInfo | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // 배송 등록 폼 상태
  const [formData, setFormData] = useState({
    trackingNumber: '',
    carrier: '',
    shippedAt: new Date().toISOString().split('T')[0],
    estimatedDelivery: '',
    notes: '',
    notifyCustomer: true,
  });

  const carriers = [
    { value: 'CJ대한통운', label: 'CJ대한통운' },
    { value: '한진택배', label: '한진택배' },
    { value: '로젠택배', label: '로젠택배' },
    { value: '우체국택배', label: '우체국택배' },
    { value: '롯데택배', label: '롯데택배' },
    { value: 'GSMNtoN', label: 'GSMNtoN' },
    { value: '대한통운', label: '대한통운' },
  ];

  const fetchShippingInfo = async () => {
    setIsLoading(true);
    try {
      const response = await fetch(`/api/sites/${siteId}/orders/${orderId}/shipping`);
      if (response.ok) {
        const data = await response.json();
        if (data.success && data.shipping) {
          setShippingInfo(data.shipping);
          // 기존 배송 정보로 폼 초기화
          setFormData({
            trackingNumber: data.shipping.trackingNumber,
            carrier: data.shipping.carrier,
            shippedAt: data.shipping.shippedAt.split('T')[0],
            estimatedDelivery: data.shipping.estimatedDelivery ? 
              data.shipping.estimatedDelivery.split('T')[0] : '',
            notes: data.shipping.notes || '',
            notifyCustomer: true,
          });
        }
      }
    } catch (error) {
      console.error('배송 정보 조회 오류:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!formData.trackingNumber.trim() || !formData.carrier) {
      setMessage({ type: 'error', text: '운송장 번호와 택배사를 입력해주세요' });
      return;
    }

    setIsSubmitting(true);
    setMessage(null);

    try {
      const response = await fetch(`/api/sites/${siteId}/orders/${orderId}/shipping`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          trackingNumber: formData.trackingNumber.trim(),
          carrier: formData.carrier,
          shippedAt: formData.shippedAt,
          estimatedDelivery: formData.estimatedDelivery || undefined,
          notes: formData.notes.trim() || undefined,
          notifyCustomer: formData.notifyCustomer,
        }),
      });

      const data = await response.json();

      if (response.ok && data.success) {
        setMessage({ type: 'success', text: '배송 정보가 성공적으로 등록되었습니다' });
        fetchShippingInfo();
        onShippingUpdate?.();
      } else {
        setMessage({ type: 'error', text: data.error || '배송 정보 등록에 실패했습니다' });
      }
    } catch (error) {
      console.error('배송 정보 등록 오류:', error);
      setMessage({ type: 'error', text: '배송 정보 등록 중 오류가 발생했습니다' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleInputChange = (field: string, value: string | boolean) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const canManageShipping = ['COMPLETED', 'PROCESSING', 'SHIPPED'].includes(currentStatus);

  useEffect(() => {
    fetchShippingInfo();
  }, [siteId, orderId]);

  return (
    <div className="space-y-4">
      {/* 현재 배송 정보 */}
      {shippingInfo ? (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Truck className="w-5 h-5" />
              배송 정보
              <Badge variant="secondary">{shippingInfo.status}</Badge>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="flex justify-between">
                <span className="text-gray-600">택배사</span>
                <span className="font-medium">{shippingInfo.carrier}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">운송장번호</span>
                <span className="font-medium">{shippingInfo.trackingNumber}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">발송일시</span>
                <span className="font-medium">
                  {new Date(shippingInfo.shippedAt).toLocaleString('ko-KR')}
                </span>
              </div>
              {shippingInfo.estimatedDelivery && (
                <div className="flex justify-between">
                  <span className="text-gray-600">예상 배송일</span>
                  <span className="font-medium">
                    {new Date(shippingInfo.estimatedDelivery).toLocaleDateString('ko-KR')}
                  </span>
                </div>
              )}
            </div>

            {shippingInfo.notes && (
              <div>
                <span className="text-gray-600">배송 메모</span>
                <p className="mt-1 text-sm bg-gray-50 p-2 rounded">{shippingInfo.notes}</p>
              </div>
            )}

            <div className="flex gap-2">
              <Button
                variant="outline"
                onClick={() => window.open(shippingInfo.trackingUrl, '_blank')}
                className="flex items-center gap-2"
              >
                <ExternalLink className="w-4 h-4" />
                배송 조회
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={fetchShippingInfo}
                disabled={isLoading}
              >
                <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="p-6 text-center text-gray-500">
            <Package className="w-8 h-8 mx-auto mb-2" />
            <p>배송 정보가 등록되지 않았습니다</p>
          </CardContent>
        </Card>
      )}

      {/* 배송 정보 등록/수정 폼 */}
      {canManageShipping ? (
        <Card>
          <CardHeader>
            <CardTitle>
              {shippingInfo ? '배송 정보 수정' : '배송 정보 등록'}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="carrier">택배사 *</Label>
                  <Select 
                    value={formData.carrier} 
                    onValueChange={(value) => handleInputChange('carrier', value)}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="택배사를 선택하세요" />
                    </SelectTrigger>
                    <SelectContent>
                      {carriers.map((carrier) => (
                        <SelectItem key={carrier.value} value={carrier.value}>
                          {carrier.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label htmlFor="trackingNumber">운송장 번호 *</Label>
                  <Input
                    id="trackingNumber"
                    value={formData.trackingNumber}
                    onChange={(e) => handleInputChange('trackingNumber', e.target.value)}
                    placeholder="운송장 번호를 입력하세요"
                  />
                </div>

                <div>
                  <Label htmlFor="shippedAt">발송일 *</Label>
                  <Input
                    id="shippedAt"
                    type="date"
                    value={formData.shippedAt}
                    onChange={(e) => handleInputChange('shippedAt', e.target.value)}
                  />
                </div>

                <div>
                  <Label htmlFor="estimatedDelivery">예상 배송일</Label>
                  <Input
                    id="estimatedDelivery"
                    type="date"
                    value={formData.estimatedDelivery}
                    onChange={(e) => handleInputChange('estimatedDelivery', e.target.value)}
                  />
                </div>
              </div>

              <div>
                <Label htmlFor="notes">배송 메모</Label>
                <Textarea
                  id="notes"
                  value={formData.notes}
                  onChange={(e) => handleInputChange('notes', e.target.value)}
                  placeholder="배송 관련 메모를 입력하세요"
                  rows={3}
                />
              </div>

              <div className="flex items-center space-x-2">
                <Checkbox
                  id="notify-customer"
                  checked={formData.notifyCustomer}
                  onCheckedChange={(checked) => handleInputChange('notifyCustomer', !!checked)}
                />
                <Label htmlFor="notify-customer" className="text-sm">
                  고객에게 배송 시작 알림 이메일 발송
                </Label>
              </div>

              <Button
                type="submit"
                disabled={isSubmitting}
                className="w-full"
              >
                {isSubmitting ? '등록 중...' : (shippingInfo ? '배송 정보 수정' : '배송 정보 등록')}
              </Button>
            </form>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2 text-gray-600">
              <AlertCircle className="w-4 h-4" />
              <span className="text-sm">
                현재 주문 상태({currentStatus})에서는 배송 정보를 관리할 수 없습니다
              </span>
            </div>
          </CardContent>
        </Card>
      )}

      {/* 메시지 표시 */}
      {message && (
        <Card>
          <CardContent className="p-4">
            <div className={`flex items-center gap-2 ${
              message.type === 'success' ? 'text-green-600' : 'text-red-600'
            }`}>
              {message.type === 'success' ? (
                <CheckCircle className="w-4 h-4" />
              ) : (
                <AlertCircle className="w-4 h-4" />
              )}
              <span className="text-sm">{message.text}</span>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}