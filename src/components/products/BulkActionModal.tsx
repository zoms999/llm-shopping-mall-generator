'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { 
  AlertTriangle, 
  Trash2, 
  Eye, 
  EyeOff, 
  Tag, 
  Package,
  Settings,
  CheckCircle,
  Loader2,
  Edit3
} from 'lucide-react';
import { useToast } from '@/hooks/useToast';

interface BulkActionModalProps {
  siteId: string;
  selectedProductIds: string[];
  onComplete: () => void;
  onCancel: () => void;
}

type BulkAction = 'delete' | 'activate' | 'deactivate' | 'update_category' | 'update_stock';

export function BulkActionModal({ 
  siteId, 
  selectedProductIds, 
  onComplete, 
  onCancel 
}: BulkActionModalProps) {
  const [selectedAction, setSelectedAction] = useState<BulkAction | ''>('');
  const [actionData, setActionData] = useState({
    category: '',
    stock: 0,
  });
  const [loading, setLoading] = useState(false);
  const { showSuccess, showError } = useToast();

  // 액션 옵션
  const actionOptions = [
    {
      value: 'activate',
      label: '일괄 활성화',
      description: '선택한 상품들을 모두 활성화합니다',
      icon: Eye,
      color: 'text-green-600',
    },
    {
      value: 'deactivate',
      label: '일괄 비활성화',
      description: '선택한 상품들을 모두 비활성화합니다',
      icon: EyeOff,
      color: 'text-gray-600',
    },
    {
      value: 'update_category',
      label: '카테고리 일괄 변경',
      description: '선택한 상품들의 카테고리를 변경합니다',
      icon: Tag,
      color: 'text-blue-600',
    },
    {
      value: 'update_stock',
      label: '재고 일괄 설정',
      description: '선택한 상품들의 재고를 동일하게 설정합니다',
      icon: Package,
      color: 'text-purple-600',
    },
    {
      value: 'delete',
      label: '일괄 삭제',
      description: '선택한 상품들을 삭제합니다 (주문 이력이 있는 상품은 비활성화)',
      icon: Trash2,
      color: 'text-red-600',
    },
  ];

  // 액션 실행
  const handleExecuteAction = async () => {
    if (!selectedAction) {
      showError('작업을 선택해주세요');
      return;
    }

    // 카테고리 변경 시 카테고리 입력 확인
    if (selectedAction === 'update_category' && !actionData.category.trim()) {
      showError('변경할 카테고리를 입력해주세요');
      return;
    }

    // 삭제 확인
    if (selectedAction === 'delete') {
      const confirmed = confirm(
        `선택한 ${selectedProductIds.length}개의 상품을 삭제하시겠습니까?\n\n` +
        '주문 이력이 있는 상품은 삭제되지 않고 비활성화됩니다.'
      );
      if (!confirmed) return;
    }

    try {
      setLoading(true);

      const requestBody: any = {
        action: selectedAction,
        productIds: selectedProductIds,
      };

      // 액션별 추가 데이터
      if (selectedAction === 'update_category') {
        requestBody.data = { category: actionData.category.trim() };
      } else if (selectedAction === 'update_stock') {
        requestBody.data = { stock: actionData.stock };
      }

      const response = await fetch(`/api/sites/${siteId}/products/bulk`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(requestBody),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || '일괄 처리에 실패했습니다');
      }

      const data = await response.json();
      showSuccess(data.message);
      onComplete();
    } catch (error) {
      console.error('일괄 처리 오류:', error);
      showError(
        error instanceof Error ? error.message : '일괄 처리에 실패했습니다'
      );
    } finally {
      setLoading(false);
    }
  };

  // 선택된 액션 정보
  const selectedActionInfo = actionOptions.find(option => option.value === selectedAction);

  return (
    <Dialog open={true} onOpenChange={onCancel}>
      <DialogContent className="max-w-2xl bg-white rounded-2xl shadow-2xl border-0">
        <DialogHeader className="bg-gradient-to-r from-purple-50 to-pink-50 -m-6 mb-6 p-6 rounded-t-2xl border-b border-purple-100">
          <DialogTitle className="flex items-center gap-3 text-xl font-bold text-gray-900">
            <div className="p-2 bg-purple-100 rounded-lg">
              <Edit3 className="w-6 h-6 text-purple-600" />
            </div>
            상품 일괄 처리
          </DialogTitle>
          <p className="text-gray-600 mt-2 ml-11">
            선택한 상품들에 대해 일괄 작업을 수행할 수 있습니다
          </p>
        </DialogHeader>

        <div className="space-y-8">
          {/* 선택된 상품 정보 */}
          <div className="bg-gradient-to-r from-blue-50 to-indigo-50 p-6 rounded-xl border border-blue-100">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-blue-100 rounded-lg">
                  <Package className="w-5 h-5 text-blue-600" />
                </div>
                <div>
                  <span className="font-semibold text-blue-900 text-lg">
                    {selectedProductIds.length}개의 상품
                  </span>
                  <p className="text-blue-700 text-sm">선택된 상품들에 일괄 작업을 적용합니다</p>
                </div>
              </div>
              <Badge className="bg-blue-100 text-blue-800 px-3 py-1">
                {selectedProductIds.length}개 선택됨
              </Badge>
            </div>
          </div>

          {/* 액션 선택 */}
          <div>
            <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
              <Settings className="w-5 h-5 text-gray-600" />
              수행할 작업 선택
            </h3>
            <div className="grid gap-4">
              {actionOptions.map((option) => {
                const Icon = option.icon;
                const isSelected = selectedAction === option.value;
                
                return (
                  <Card
                    key={option.value}
                    className={`cursor-pointer transition-all duration-200 hover:shadow-lg ${
                      isSelected 
                        ? 'border-blue-500 bg-blue-50 shadow-md ring-2 ring-blue-200' 
                        : 'hover:border-gray-300 border-gray-200'
                    }`}
                    onClick={() => setSelectedAction(option.value as BulkAction)}
                  >
                    <CardContent className="p-5">
                      <div className="flex items-start gap-4">
                        <div className={`p-2 rounded-lg ${
                          isSelected ? 'bg-blue-100' : 'bg-gray-100'
                        }`}>
                          <Icon className={`w-5 h-5 ${
                            isSelected ? 'text-blue-600' : option.color
                          }`} />
                        </div>
                        <div className="flex-1">
                          <h4 className={`font-semibold ${
                            isSelected ? 'text-blue-900' : 'text-gray-900'
                          }`}>
                            {option.label}
                          </h4>
                          <p className={`text-sm mt-1 ${
                            isSelected ? 'text-blue-700' : 'text-gray-600'
                          }`}>
                            {option.description}
                          </p>
                        </div>
                        {isSelected && (
                          <div className="flex items-center">
                            <CheckCircle className="w-5 h-5 text-blue-600" />
                            <Badge variant="default" className="ml-2">
                              선택됨
                            </Badge>
                          </div>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </div>

          {/* 액션별 추가 입력 */}
          {selectedAction === 'update_category' && (
            <div>
              <Label htmlFor="category">새 카테고리</Label>
              <Input
                id="category"
                value={actionData.category}
                onChange={(e) => setActionData(prev => ({ ...prev, category: e.target.value }))}
                placeholder="변경할 카테고리를 입력하세요"
              />
            </div>
          )}

          {selectedAction === 'update_stock' && (
            <div>
              <Label htmlFor="stock">재고 수량</Label>
              <Input
                id="stock"
                type="number"
                min="0"
                value={actionData.stock}
                onChange={(e) => setActionData(prev => ({ ...prev, stock: Number(e.target.value) }))}
                placeholder="설정할 재고 수량을 입력하세요"
              />
            </div>
          )}

          {/* 삭제 경고 */}
          {selectedAction === 'delete' && (
            <div className="bg-red-50 border border-red-200 p-4 rounded-lg">
              <div className="flex items-start gap-2">
                <AlertTriangle className="w-5 h-5 text-red-600 mt-0.5" />
                <div>
                  <h4 className="font-medium text-red-900">주의사항</h4>
                  <ul className="text-sm text-red-800 mt-1 space-y-1">
                    <li>• 삭제된 상품은 복구할 수 없습니다</li>
                    <li>• 주문 이력이 있는 상품은 삭제되지 않고 비활성화됩니다</li>
                    <li>• 진행 중인 주문에는 영향을 주지 않습니다</li>
                  </ul>
                </div>
              </div>
            </div>
          )}

          {/* 버튼 */}
          <div className="flex justify-end gap-2 pt-4 border-t">
            <Button variant="outline" onClick={onCancel}>
              취소
            </Button>
            <Button
              onClick={handleExecuteAction}
              disabled={loading || !selectedAction}
              className={selectedActionInfo?.value === 'delete' ? 'bg-red-600 hover:bg-red-700' : ''}
            >
              {loading ? '처리 중...' : selectedActionInfo?.label || '실행'}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}