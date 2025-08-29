'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { Card, CardContent } from '@/components/ui/card';
import { AlertCircle, CheckCircle } from 'lucide-react';

interface OrderStatusUpdateProps {
  siteId: string;
  orderId: string;
  currentStatus: string;
  onStatusUpdate?: () => void;
}

export function OrderStatusUpdate({ 
  siteId, 
  orderId, 
  currentStatus, 
  onStatusUpdate 
}: OrderStatusUpdateProps) {
  const [selectedStatus, setSelectedStatus] = useState('');
  const [reason, setReason] = useState('');
  const [notifyCustomer, setNotifyCustomer] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // 상태 전환 규칙
  const getValidTransitions = (status: string): string[] => {
    const transitions: Record<string, string[]> = {
      'PENDING': ['PROCESSING', 'CANCELED'],
      'PROCESSING': ['COMPLETED', 'SHIPPED', 'CANCELED'],
      'COMPLETED': ['SHIPPED', 'CANCELED'],
      'SHIPPED': ['DELIVERED', 'CANCELED'],
      'DELIVERED': [], // 최종 상태
      'CANCELED': [], // 최종 상태
      'FAILED': ['PENDING'],
      'PARTIAL_CANCELED': ['CANCELED'],
    };

    return transitions[status] || [];
  };

  const statusOptions = [
    { value: 'PENDING', label: '주문 대기', description: '주문이 접수되어 처리를 기다리는 상태' },
    { value: 'PROCESSING', label: '처리 중', description: '주문을 처리하고 상품을 준비하는 상태' },
    { value: 'COMPLETED', label: '처리 완료', description: '상품 준비가 완료되어 발송 대기 상태' },
    { value: 'SHIPPED', label: '배송 중', description: '상품이 발송되어 배송 중인 상태' },
    { value: 'DELIVERED', label: '배송 완료', description: '상품이 고객에게 전달 완료된 상태' },
    { value: 'CANCELED', label: '주문 취소', description: '주문이 취소된 상태' },
    { value: 'FAILED', label: '주문 실패', description: '주문 처리에 실패한 상태' },
  ];

  const validTransitions = getValidTransitions(currentStatus);
  const availableStatuses = statusOptions.filter(option => 
    validTransitions.includes(option.value)
  );

  const handleStatusUpdate = async () => {
    if (!selectedStatus) {
      setMessage({ type: 'error', text: '변경할 상태를 선택해주세요' });
      return;
    }

    setIsLoading(true);
    setMessage(null);

    try {
      const response = await fetch(`/api/sites/${siteId}/orders/${orderId}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          status: selectedStatus,
          reason: reason.trim() || undefined,
          notifyCustomer,
        }),
      });

      const data = await response.json();

      if (response.ok && data.success) {
        setMessage({ type: 'success', text: '주문 상태가 성공적으로 업데이트되었습니다' });
        setSelectedStatus('');
        setReason('');
        onStatusUpdate?.();
      } else {
        setMessage({ type: 'error', text: data.error || '상태 업데이트에 실패했습니다' });
      }
    } catch (error) {
      console.error('상태 업데이트 오류:', error);
      setMessage({ type: 'error', text: '상태 업데이트 중 오류가 발생했습니다' });
    } finally {
      setIsLoading(false);
    }
  };

  const getCurrentStatusInfo = () => {
    const current = statusOptions.find(option => option.value === currentStatus);
    return current || { value: currentStatus, label: currentStatus, description: '' };
  };

  const currentStatusInfo = getCurrentStatusInfo();

  return (
    <div className="space-y-4">
      {/* 현재 상태 */}
      <Card>
        <CardContent className="p-4">
          <div className="flex items-center gap-3">
            <div className="w-3 h-3 bg-blue-500 rounded-full"></div>
            <div>
              <h4 className="font-medium">현재 상태: {currentStatusInfo.label}</h4>
              <p className="text-sm text-gray-600">{currentStatusInfo.description}</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 상태 변경 */}
      {availableStatuses.length > 0 ? (
        <div className="space-y-4">
          <div>
            <Label htmlFor="status-select">변경할 상태</Label>
            <Select value={selectedStatus} onValueChange={setSelectedStatus}>
              <SelectTrigger>
                <SelectValue placeholder="상태를 선택하세요" />
              </SelectTrigger>
              <SelectContent>
                {availableStatuses.map((status) => (
                  <SelectItem key={status.value} value={status.value}>
                    <div>
                      <div className="font-medium">{status.label}</div>
                      <div className="text-xs text-gray-500">{status.description}</div>
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div>
            <Label htmlFor="reason">변경 사유 (선택사항)</Label>
            <Textarea
              id="reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="상태 변경 사유를 입력하세요"
              rows={3}
            />
          </div>

          <div className="flex items-center space-x-2">
            <Checkbox
              id="notify-customer"
              checked={notifyCustomer}
              onCheckedChange={(checked) => setNotifyCustomer(!!checked)}
            />
            <Label htmlFor="notify-customer" className="text-sm">
              고객에게 상태 변경 알림 이메일 발송
            </Label>
          </div>

          <Button
            onClick={handleStatusUpdate}
            disabled={isLoading || !selectedStatus}
            className="w-full"
          >
            {isLoading ? '업데이트 중...' : '상태 업데이트'}
          </Button>
        </div>
      ) : (
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2 text-gray-600">
              <AlertCircle className="w-4 h-4" />
              <span className="text-sm">현재 상태에서 변경할 수 있는 상태가 없습니다</span>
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

      {/* 상태 전환 가이드 */}
      <Card>
        <CardContent className="p-4">
          <h4 className="font-medium mb-2">상태 전환 가이드</h4>
          <div className="text-xs text-gray-600 space-y-1">
            <div>• <strong>주문 대기</strong> → 처리 중, 주문 취소</div>
            <div>• <strong>처리 중</strong> → 처리 완료, 배송 중, 주문 취소</div>
            <div>• <strong>처리 완료</strong> → 배송 중, 주문 취소</div>
            <div>• <strong>배송 중</strong> → 배송 완료, 주문 취소</div>
            <div>• <strong>배송 완료</strong> → 최종 상태 (변경 불가)</div>
            <div>• <strong>주문 취소</strong> → 최종 상태 (변경 불가)</div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}