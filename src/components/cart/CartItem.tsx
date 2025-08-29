'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Minus, Plus, Trash2 } from 'lucide-react';
import Image from 'next/image';

export interface CartItemData {
  id: string;
  productId: string;
  title: string;
  price: number;
  quantity: number;
  imageUrl?: string;
  maxStock: number;
}

interface CartItemProps {
  item: CartItemData;
  onUpdateQuantity: (productId: string, quantity: number) => void;
  onRemove: (productId: string) => void;
  disabled?: boolean;
}

export function CartItem({ item, onUpdateQuantity, onRemove, disabled = false }: CartItemProps) {
  const [isUpdating, setIsUpdating] = useState(false);

  const handleQuantityChange = async (newQuantity: number) => {
    if (newQuantity < 1 || newQuantity > item.maxStock || isUpdating) return;
    
    setIsUpdating(true);
    try {
      await onUpdateQuantity(item.productId, newQuantity);
    } finally {
      setIsUpdating(false);
    }
  };

  const handleRemove = async () => {
    if (isUpdating) return;
    
    setIsUpdating(true);
    try {
      await onRemove(item.productId);
    } finally {
      setIsUpdating(false);
    }
  };

  const itemTotal = item.price * item.quantity;

  return (
    <Card className={`${disabled || isUpdating ? 'opacity-50' : ''}`}>
      <CardContent className="p-4">
        <div className="flex gap-4">
          {/* 상품 이미지 */}
          <div className="w-20 h-20 bg-gray-100 rounded-lg overflow-hidden flex-shrink-0">
            {item.imageUrl ? (
              <Image
                src={item.imageUrl}
                alt={item.title}
                width={80}
                height={80}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-gray-400">
                <span className="text-xs">이미지</span>
              </div>
            )}
          </div>

          {/* 상품 정보 */}
          <div className="flex-1 min-w-0">
            <h3 className="font-medium text-gray-900 truncate">{item.title}</h3>
            <p className="text-sm text-gray-600 mt-1">
              {item.price.toLocaleString()}원
            </p>
            
            {/* 수량 조절 */}
            <div className="flex items-center gap-2 mt-3">
              <Button
                variant="outline"
                size="sm"
                onClick={() => handleQuantityChange(item.quantity - 1)}
                disabled={disabled || isUpdating || item.quantity <= 1}
                className="w-8 h-8 p-0"
              >
                <Minus className="w-3 h-3" />
              </Button>
              
              <span className="w-8 text-center text-sm font-medium">
                {item.quantity}
              </span>
              
              <Button
                variant="outline"
                size="sm"
                onClick={() => handleQuantityChange(item.quantity + 1)}
                disabled={disabled || isUpdating || item.quantity >= item.maxStock}
                className="w-8 h-8 p-0"
              >
                <Plus className="w-3 h-3" />
              </Button>

              <Button
                variant="ghost"
                size="sm"
                onClick={handleRemove}
                disabled={disabled || isUpdating}
                className="ml-auto text-red-600 hover:text-red-700 hover:bg-red-50"
              >
                <Trash2 className="w-4 h-4" />
              </Button>
            </div>

            {/* 재고 안내 */}
            {item.quantity >= item.maxStock && (
              <p className="text-xs text-amber-600 mt-1">
                최대 주문 가능 수량입니다
              </p>
            )}
          </div>

          {/* 가격 */}
          <div className="text-right">
            <p className="font-semibold text-gray-900">
              {itemTotal.toLocaleString()}원
            </p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}