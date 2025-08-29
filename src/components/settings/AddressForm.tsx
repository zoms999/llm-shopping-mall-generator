'use client';

import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Search, MapPin } from 'lucide-react';
import { useToast } from '@/hooks/useToast';
import { AddressSearchDialog } from './AddressSearchDialog';

interface Address {
  id: string;
  type: 'SHIPPING' | 'RETURN';
  name: string;
  address: string;
  detailAddress: string;
  postalCode: string;
  phone: string;
  isDefault: boolean;
}

interface AddressFormProps {
  siteId: string;
  address?: Address | null;
  onComplete: () => void;
  onCancel: () => void;
}

export function AddressForm({ siteId, address, onComplete, onCancel }: AddressFormProps) {
  const [formData, setFormData] = useState({
    type: 'SHIPPING' as 'SHIPPING' | 'RETURN',
    name: '',
    address: '',
    detailAddress: '',
    postalCode: '',
    phone: '',
    isDefault: false,
  });
  const [loading, setLoading] = useState(false);
  const [showAddressSearch, setShowAddressSearch] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const { showSuccess, showError } = useToast();

  // 편집 모드일 때 기존 데이터 로드
  useEffect(() => {
    if (address) {
      setFormData({
        type: address.type,
        name: address.name,
        address: address.address,
        detailAddress: address.detailAddress,
        postalCode: address.postalCode,
        phone: address.phone,
        isDefault: address.isDefault,
      });
    }
  }, [address]);

  // 입력값 변경 처리
  const handleChange = (field: string, value: string | boolean) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors(prev => ({ ...prev, [field]: '' }));
    }
  };

  // 주소 검색 결과 선택
  const handleAddressSelect = (selectedAddress: { address: string; postalCode: string }) => {
    setFormData(prev => ({
      ...prev,
      address: selectedAddress.address,
      postalCode: selectedAddress.postalCode,
    }));
    setShowAddressSearch(false);
    if (errors.address) setErrors(prev => ({ ...prev, address: '' }));
    if (errors.postalCode) setErrors(prev => ({ ...prev, postalCode: '' }));
  };

  // 폼 검증
  const validateForm = () => {
    const newErrors: Record<string, string> = {};

    if (!formData.name.trim()) {
      newErrors.name = '주소명을 입력해주세요';
    }

    if (!formData.address.trim()) {
      newErrors.address = '주소를 입력해주세요';
    }

    if (!formData.detailAddress.trim()) {
      newErrors.detailAddress = '상세주소를 입력해주세요';
    }

    if (!formData.postalCode.trim()) {
      newErrors.postalCode = '우편번호를 입력해주세요';
    } else if (!/^\d{5}$/.test(formData.postalCode)) {
      newErrors.postalCode = '올바른 우편번호를 입력해주세요 (5자리 숫자)';
    }

    if (!formData.phone.trim()) {
      newErrors.phone = '전화번호를 입력해주세요';
    } else if (!/^01[0-9]-\d{3,4}-\d{4}$/.test(formData.phone)) {
      newErrors.phone = '올바른 전화번호를 입력해주세요 (예: 010-1234-5678)';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  // 폼 제출
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateForm()) {
      return;
    }

    try {
      setLoading(true);

      const url = address
        ? `/api/sites/${siteId}/addresses/${address.id}`
        : `/api/sites/${siteId}/addresses`;

      const method = address ? 'PATCH' : 'POST';

      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(formData),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || '주소 저장에 실패했습니다');
      }

      showSuccess(
        address ? '주소가 수정되었습니다' : '주소가 추가되었습니다'
      );
      onComplete();
    } catch (error) {
      console.error('주소 저장 오류:', error);
      showError(
        error instanceof Error ? error.message : '주소 저장에 실패했습니다'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle>
            {address ? '주소 수정' : '새 주소 추가'}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* 주소 타입 */}
            <div>
              <Label htmlFor="type">주소 타입</Label>
              <Select
                value={formData.type}
                onValueChange={(value) => handleChange('type', value)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="SHIPPING">출고지</SelectItem>
                  <SelectItem value="RETURN">반품지</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* 주소명 */}
            <div>
              <Label htmlFor="name">주소명</Label>
              <Input
                id="name"
                value={formData.name}
                onChange={(e) => handleChange('name', e.target.value)}
                placeholder="예: 본사, 창고 등"
                className={errors.name ? 'border-red-500' : ''}
              />
              {errors.name && (
                <p className="text-sm text-red-500 mt-1">{errors.name}</p>
              )}
            </div>

            {/* 주소 검색 */}
            <div>
              <Label>주소</Label>
              <div className="flex gap-2">
                <Input
                  value={formData.address}
                  onChange={(e) => handleChange('address', e.target.value)}
                  placeholder="주소를 입력하거나 검색하세요"
                  className={errors.address ? 'border-red-500' : ''}
                  readOnly
                />
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowAddressSearch(true)}
                  className="flex items-center gap-2"
                >
                  <Search className="w-4 h-4" />
                  검색
                </Button>
              </div>
              {errors.address && (
                <p className="text-sm text-red-500 mt-1">{errors.address}</p>
              )}
            </div>

            {/* 우편번호 */}
            <div>
              <Label htmlFor="postalCode">우편번호</Label>
              <Input
                id="postalCode"
                value={formData.postalCode}
                onChange={(e) => handleChange('postalCode', e.target.value)}
                placeholder="12345"
                maxLength={5}
                className={errors.postalCode ? 'border-red-500' : ''}
              />
              {errors.postalCode && (
                <p className="text-sm text-red-500 mt-1">{errors.postalCode}</p>
              )}
            </div>

            {/* 상세주소 */}
            <div>
              <Label htmlFor="detailAddress">상세주소</Label>
              <Input
                id="detailAddress"
                value={formData.detailAddress}
                onChange={(e) => handleChange('detailAddress', e.target.value)}
                placeholder="동, 호수 등 상세주소를 입력하세요"
                className={errors.detailAddress ? 'border-red-500' : ''}
              />
              {errors.detailAddress && (
                <p className="text-sm text-red-500 mt-1">{errors.detailAddress}</p>
              )}
            </div>

            {/* 전화번호 */}
            <div>
              <Label htmlFor="phone">전화번호</Label>
              <Input
                id="phone"
                value={formData.phone}
                onChange={(e) => handleChange('phone', e.target.value)}
                placeholder="010-1234-5678"
                className={errors.phone ? 'border-red-500' : ''}
              />
              {errors.phone && (
                <p className="text-sm text-red-500 mt-1">{errors.phone}</p>
              )}
            </div>

            {/* 기본 주소 설정 */}
            <div className="flex items-center space-x-2">
              <Checkbox
                id="isDefault"
                checked={formData.isDefault}
                onCheckedChange={(checked) => handleChange('isDefault', checked as boolean)}
              />
              <Label htmlFor="isDefault">기본 주소로 설정</Label>
            </div>

            {/* 버튼 */}
            <div className="flex justify-end gap-2 pt-4">
              <Button type="button" variant="outline" onClick={onCancel}>
                취소
              </Button>
              <Button type="submit" disabled={loading}>
                {loading ? '저장 중...' : address ? '수정' : '추가'}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* 주소 검색 다이얼로그 */}
      {showAddressSearch && (
        <AddressSearchDialog
          onSelect={handleAddressSelect}
          onClose={() => setShowAddressSearch(false)}
        />
      )}
    </>
  );
}