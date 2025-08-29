'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { Badge } from '@/components/ui/badge';
import { CreditCard, MapPin, User, Phone, Mail, Package } from 'lucide-react';
import { CartItemData } from '../cart/CartItem';

interface CheckoutFormData {
  customerInfo: {
    name: string;
    email: string;
    phone: string;
  };
  shippingAddress: {
    name: string;
    address: string;
    detailAddress: string;
    postalCode: string;
    phone: string;
  };
  paymentMethod: string;
  provider: string;
  agreeToTerms: boolean;
  agreeToPrivacy: boolean;
}

interface CheckoutFormProps {
  siteId: string;
  items: CartItemData[];
  onSubmit: (formData: CheckoutFormData) => Promise<void>;
  isLoading?: boolean;
}

export function CheckoutForm({ siteId, items, onSubmit, isLoading = false }: CheckoutFormProps) {
  const [formData, setFormData] = useState<CheckoutFormData>({
    customerInfo: {
      name: '',
      email: '',
      phone: '',
    },
    shippingAddress: {
      name: '',
      address: '',
      detailAddress: '',
      postalCode: '',
      phone: '',
    },
    paymentMethod: 'CARD',
    provider: 'toss',
    agreeToTerms: false,
    agreeToPrivacy: false,
  });

  const [sameAsCustomer, setSameAsCustomer] = useState(true);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const totalAmount = items.reduce((sum, item) => sum + (item.price * item.quantity), 0);
  const totalItems = items.reduce((sum, item) => sum + item.quantity, 0);

  const handleCustomerInfoChange = (field: string, value: string) => {
    setFormData(prev => ({
      ...prev,
      customerInfo: {
        ...prev.customerInfo,
        [field]: value,
      },
    }));

    // 주문자와 동일한 경우 배송지 정보도 업데이트
    if (sameAsCustomer && (field === 'name' || field === 'phone')) {
      setFormData(prev => ({
        ...prev,
        shippingAddress: {
          ...prev.shippingAddress,
          [field]: value,
        },
      }));
    }

    // 에러 제거
    if (errors[field]) {
      setErrors(prev => ({ ...prev, [field]: '' }));
    }
  };

  const handleShippingAddressChange = (field: string, value: string) => {
    setFormData(prev => ({
      ...prev,
      shippingAddress: {
        ...prev.shippingAddress,
        [field]: value,
      },
    }));

    if (errors[`shipping.${field}`]) {
      setErrors(prev => ({ ...prev, [`shipping.${field}`]: '' }));
    }
  };

  const handleSameAsCustomerChange = (checked: boolean) => {
    setSameAsCustomer(checked);
    if (checked) {
      setFormData(prev => ({
        ...prev,
        shippingAddress: {
          ...prev.shippingAddress,
          name: prev.customerInfo.name,
          phone: prev.customerInfo.phone,
        },
      }));
    }
  };

  const validateForm = (): boolean => {
    const newErrors: Record<string, string> = {};

    // 주문자 정보 검증
    if (!formData.customerInfo.name.trim()) {
      newErrors.name = '이름을 입력해주세요';
    }
    if (!formData.customerInfo.email.trim()) {
      newErrors.email = '이메일을 입력해주세요';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.customerInfo.email)) {
      newErrors.email = '올바른 이메일 형식을 입력해주세요';
    }
    if (!formData.customerInfo.phone.trim()) {
      newErrors.phone = '전화번호를 입력해주세요';
    }

    // 배송지 정보 검증
    if (!formData.shippingAddress.name.trim()) {
      newErrors['shipping.name'] = '받는 분 이름을 입력해주세요';
    }
    if (!formData.shippingAddress.address.trim()) {
      newErrors['shipping.address'] = '주소를 입력해주세요';
    }
    if (!formData.shippingAddress.detailAddress.trim()) {
      newErrors['shipping.detailAddress'] = '상세주소를 입력해주세요';
    }
    if (!formData.shippingAddress.postalCode.trim()) {
      newErrors['shipping.postalCode'] = '우편번호를 입력해주세요';
    }
    if (!formData.shippingAddress.phone.trim()) {
      newErrors['shipping.phone'] = '연락처를 입력해주세요';
    }

    // 약관 동의 검증
    if (!formData.agreeToTerms) {
      newErrors.agreeToTerms = '이용약관에 동의해주세요';
    }
    if (!formData.agreeToPrivacy) {
      newErrors.agreeToPrivacy = '개인정보 처리방침에 동의해주세요';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!validateForm()) {
      return;
    }

    try {
      await onSubmit(formData);
    } catch (error) {
      console.error('결제 요청 오류:', error);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* 주문 상품 정보 */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Package className="w-5 h-5" />
            주문 상품
            <Badge variant="secondary">{totalItems}개</Badge>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {items.map((item) => (
            <div key={item.productId} className="flex justify-between items-center py-2 border-b last:border-b-0">
              <div>
                <h4 className="font-medium">{item.title}</h4>
                <p className="text-sm text-gray-600">
                  {item.price.toLocaleString()}원 × {item.quantity}개
                </p>
              </div>
              <span className="font-medium">
                {(item.price * item.quantity).toLocaleString()}원
              </span>
            </div>
          ))}
          <div className="flex justify-between font-semibold text-lg pt-3 border-t">
            <span>총 결제 금액</span>
            <span className="text-blue-600">{totalAmount.toLocaleString()}원</span>
          </div>
        </CardContent>
      </Card>

      {/* 주문자 정보 */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <User className="w-5 h-5" />
            주문자 정보
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <Label htmlFor="customerName">이름 *</Label>
            <Input
              id="customerName"
              value={formData.customerInfo.name}
              onChange={(e) => handleCustomerInfoChange('name', e.target.value)}
              placeholder="이름을 입력해주세요"
              disabled={isLoading}
            />
            {errors.name && <p className="text-sm text-red-600 mt-1">{errors.name}</p>}
          </div>

          <div>
            <Label htmlFor="customerEmail">이메일 *</Label>
            <Input
              id="customerEmail"
              type="email"
              value={formData.customerInfo.email}
              onChange={(e) => handleCustomerInfoChange('email', e.target.value)}
              placeholder="example@email.com"
              disabled={isLoading}
            />
            {errors.email && <p className="text-sm text-red-600 mt-1">{errors.email}</p>}
          </div>

          <div>
            <Label htmlFor="customerPhone">전화번호 *</Label>
            <Input
              id="customerPhone"
              value={formData.customerInfo.phone}
              onChange={(e) => handleCustomerInfoChange('phone', e.target.value)}
              placeholder="010-0000-0000"
              disabled={isLoading}
            />
            {errors.phone && <p className="text-sm text-red-600 mt-1">{errors.phone}</p>}
          </div>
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
        <CardContent className="space-y-4">
          <div className="flex items-center space-x-2">
            <Checkbox
              id="sameAsCustomer"
              checked={sameAsCustomer}
              onCheckedChange={handleSameAsCustomerChange}
              disabled={isLoading}
            />
            <Label htmlFor="sameAsCustomer">주문자와 동일</Label>
          </div>

          <div>
            <Label htmlFor="shippingName">받는 분 *</Label>
            <Input
              id="shippingName"
              value={formData.shippingAddress.name}
              onChange={(e) => handleShippingAddressChange('name', e.target.value)}
              placeholder="받는 분 이름"
              disabled={isLoading}
            />
            {errors['shipping.name'] && <p className="text-sm text-red-600 mt-1">{errors['shipping.name']}</p>}
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div>
              <Label htmlFor="postalCode">우편번호 *</Label>
              <Input
                id="postalCode"
                value={formData.shippingAddress.postalCode}
                onChange={(e) => handleShippingAddressChange('postalCode', e.target.value)}
                placeholder="12345"
                disabled={isLoading}
              />
              {errors['shipping.postalCode'] && <p className="text-sm text-red-600 mt-1">{errors['shipping.postalCode']}</p>}
            </div>
            <div className="col-span-2">
              <Label htmlFor="address">주소 *</Label>
              <Input
                id="address"
                value={formData.shippingAddress.address}
                onChange={(e) => handleShippingAddressChange('address', e.target.value)}
                placeholder="기본 주소"
                disabled={isLoading}
              />
              {errors['shipping.address'] && <p className="text-sm text-red-600 mt-1">{errors['shipping.address']}</p>}
            </div>
          </div>

          <div>
            <Label htmlFor="detailAddress">상세주소 *</Label>
            <Input
              id="detailAddress"
              value={formData.shippingAddress.detailAddress}
              onChange={(e) => handleShippingAddressChange('detailAddress', e.target.value)}
              placeholder="상세주소 (동, 호수 등)"
              disabled={isLoading}
            />
            {errors['shipping.detailAddress'] && <p className="text-sm text-red-600 mt-1">{errors['shipping.detailAddress']}</p>}
          </div>

          <div>
            <Label htmlFor="shippingPhone">연락처 *</Label>
            <Input
              id="shippingPhone"
              value={formData.shippingAddress.phone}
              onChange={(e) => handleShippingAddressChange('phone', e.target.value)}
              placeholder="010-0000-0000"
              disabled={isLoading}
            />
            {errors['shipping.phone'] && <p className="text-sm text-red-600 mt-1">{errors['shipping.phone']}</p>}
          </div>
        </CardContent>
      </Card>

      {/* 결제 방법 */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CreditCard className="w-5 h-5" />
            결제 방법
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <Label htmlFor="paymentMethod">결제 수단</Label>
            <Select
              value={formData.paymentMethod}
              onValueChange={(value) => setFormData(prev => ({ ...prev, paymentMethod: value }))}
              disabled={isLoading}
            >
              <SelectTrigger>
                <SelectValue placeholder="결제 수단을 선택해주세요" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="CARD">신용카드</SelectItem>
                <SelectItem value="TRANSFER">계좌이체</SelectItem>
                <SelectItem value="VIRTUAL_ACCOUNT">가상계좌</SelectItem>
                <SelectItem value="MOBILE_PHONE">휴대폰 결제</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div>
            <Label htmlFor="provider">결제 서비스</Label>
            <Select
              value={formData.provider}
              onValueChange={(value) => setFormData(prev => ({ ...prev, provider: value }))}
              disabled={isLoading}
            >
              <SelectTrigger>
                <SelectValue placeholder="결제 서비스를 선택해주세요" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="toss">토스페이먼츠</SelectItem>
                <SelectItem value="iamport">아임포트</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* 약관 동의 */}
      <Card>
        <CardContent className="p-4 space-y-3">
          <div className="flex items-center space-x-2">
            <Checkbox
              id="agreeToTerms"
              checked={formData.agreeToTerms}
              onCheckedChange={(checked) => setFormData(prev => ({ ...prev, agreeToTerms: !!checked }))}
              disabled={isLoading}
            />
            <Label htmlFor="agreeToTerms" className="text-sm">
              이용약관에 동의합니다 *
            </Label>
          </div>
          {errors.agreeToTerms && <p className="text-sm text-red-600">{errors.agreeToTerms}</p>}

          <div className="flex items-center space-x-2">
            <Checkbox
              id="agreeToPrivacy"
              checked={formData.agreeToPrivacy}
              onCheckedChange={(checked) => setFormData(prev => ({ ...prev, agreeToPrivacy: !!checked }))}
              disabled={isLoading}
            />
            <Label htmlFor="agreeToPrivacy" className="text-sm">
              개인정보 처리방침에 동의합니다 *
            </Label>
          </div>
          {errors.agreeToPrivacy && <p className="text-sm text-red-600">{errors.agreeToPrivacy}</p>}
        </CardContent>
      </Card>

      {/* 결제 버튼 */}
      <Button
        type="submit"
        disabled={isLoading || items.length === 0}
        className="w-full h-12 text-lg font-semibold"
        size="lg"
      >
        {isLoading ? (
          <>
            <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin mr-2" />
            결제 처리 중...
          </>
        ) : (
          `${totalAmount.toLocaleString()}원 결제하기`
        )}
      </Button>
    </form>
  );
}