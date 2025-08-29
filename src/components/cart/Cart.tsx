'use client';

import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { CartItem, CartItemData } from './CartItem';
import { ShoppingCart, ArrowRight, Package } from 'lucide-react';
import { useRouter } from 'next/navigation';

interface CartProps {
  siteId: string;
  items: CartItemData[];
  onUpdateCart: (items: CartItemData[]) => void;
  className?: string;
}

export function Cart({ siteId, items, onUpdateCart, className = '' }: CartProps) {
  const [isLoading, setIsLoading] = useState(false);
  const router = useRouter();

  const handleUpdateQuantity = async (productId: string, quantity: number) => {
    const updatedItems = items.map(item =>
      item.productId === productId ? { ...item, quantity } : item
    );
    onUpdateCart(updatedItems);
  };

  const handleRemoveItem = async (productId: string) => {
    const updatedItems = items.filter(item => item.productId !== productId);
    onUpdateCart(updatedItems);
  };

  const handleCheckout = () => {
    if (items.length === 0) return;
    
    // 장바구니 데이터를 세션 스토리지에 저장
    sessionStorage.setItem('cart', JSON.stringify(items));
    
    // 결제 페이지로 이동
    router.push(`/site/${siteId}/checkout`);
  };

  const totalAmount = items.reduce((sum, item) => sum + (item.price * item.quantity), 0);
  const totalItems = items.reduce((sum, item) => sum + item.quantity, 0);

  if (items.length === 0) {
    return (
      <Card className={className}>
        <CardContent className="p-8 text-center">
          <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <ShoppingCart className="w-8 h-8 text-gray-400" />
          </div>
          <h3 className="text-lg font-medium text-gray-900 mb-2">장바구니가 비어있습니다</h3>
          <p className="text-gray-600 mb-4">원하는 상품을 장바구니에 담아보세요</p>
          <Button onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>
            상품 보러가기
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className={`space-y-4 ${className}`}>
      {/* 장바구니 헤더 */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ShoppingCart className="w-5 h-5" />
            장바구니
            <Badge variant="secondary">{totalItems}개</Badge>
          </CardTitle>
        </CardHeader>
      </Card>

      {/* 장바구니 아이템 목록 */}
      <div className="space-y-3">
        {items.map((item) => (
          <CartItem
            key={item.productId}
            item={item}
            onUpdateQuantity={handleUpdateQuantity}
            onRemove={handleRemoveItem}
            disabled={isLoading}
          />
        ))}
      </div>

      {/* 주문 요약 */}
      <Card>
        <CardContent className="p-4">
          <div className="space-y-3">
            <div className="flex justify-between text-sm">
              <span className="text-gray-600">상품 수량</span>
              <span>{totalItems}개</span>
            </div>
            
            <div className="flex justify-between text-sm">
              <span className="text-gray-600">상품 금액</span>
              <span>{totalAmount.toLocaleString()}원</span>
            </div>
            
            <div className="border-t pt-3">
              <div className="flex justify-between font-semibold text-lg">
                <span>총 결제 금액</span>
                <span className="text-blue-600">{totalAmount.toLocaleString()}원</span>
              </div>
            </div>

            <Button 
              onClick={handleCheckout}
              disabled={isLoading || items.length === 0}
              className="w-full mt-4 flex items-center justify-center gap-2"
              size="lg"
            >
              {isLoading ? (
                <>
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  처리 중...
                </>
              ) : (
                <>
                  <Package className="w-4 h-4" />
                  주문하기
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* 안내 메시지 */}
      <Card>
        <CardContent className="p-4">
          <div className="bg-blue-50 p-3 rounded-lg">
            <h4 className="font-medium text-blue-900 text-sm mb-1">주문 안내</h4>
            <ul className="text-xs text-blue-800 space-y-1">
              <li>• 결제 완료 후 상품 준비에 1-2일 소요됩니다</li>
              <li>• 배송비는 결제 페이지에서 확인하실 수 있습니다</li>
              <li>• 주문 취소는 상품 준비 전까지 가능합니다</li>
            </ul>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}