'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { 
  Edit, 
  Trash2, 
  Eye, 
  EyeOff, 
  Package, 
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Image as ImageIcon
} from 'lucide-react';

interface Product {
  id: string;
  title: string;
  price: number;
  imageUrl?: string;
  category?: string;
  tags: string[];
  stock: number;
  lowStockAlert?: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

interface Pagination {
  page: number;
  limit: number;
  totalCount: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
}

interface ProductTableProps {
  products: Product[];
  loading: boolean;
  selectedProducts: string[];
  onProductSelect: (productId: string, selected: boolean) => void;
  onSelectAll: (selected: boolean) => void;
  onEditProduct: (product: Product) => void;
  onDeleteProduct: (productId: string) => void;
  pagination: Pagination;
  onPageChange: (page: number) => void;
}

export function ProductTable({
  products,
  loading,
  selectedProducts,
  onProductSelect,
  onSelectAll,
  onEditProduct,
  onDeleteProduct,
  pagination,
  onPageChange,
}: ProductTableProps) {
  const [imageErrors, setImageErrors] = useState<Set<string>>(new Set());

  // 이미지 로드 에러 처리
  const handleImageError = (productId: string) => {
    setImageErrors(prev => new Set([...prev, productId]));
  };

  // 재고 상태 뱃지
  const getStockBadge = (product: Product) => {
    if (product.stock === 0) {
      return <Badge variant="destructive">품절</Badge>;
    }
    if (product.lowStockAlert && product.stock <= product.lowStockAlert) {
      return <Badge variant="secondary" className="bg-orange-100 text-orange-800">재고 부족</Badge>;
    }
    return <Badge variant="secondary" className="bg-green-100 text-green-800">재고 충분</Badge>;
  };

  // 가격 포맷팅
  const formatPrice = (price: number) => {
    return `${price.toLocaleString()}원`;
  };

  // 전체 선택 상태 확인
  const isAllSelected = products.length > 0 && selectedProducts.length === products.length;
  const isPartiallySelected = selectedProducts.length > 0 && selectedProducts.length < products.length;

  if (loading) {
    return (
      <Card>
        <CardContent className="p-6">
          <div className="space-y-4">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="flex items-center space-x-4">
                <div className="w-4 h-4 bg-gray-200 rounded animate-pulse" />
                <div className="w-16 h-16 bg-gray-200 rounded animate-pulse" />
                <div className="flex-1 space-y-2">
                  <div className="h-4 bg-gray-200 rounded animate-pulse" />
                  <div className="h-3 bg-gray-200 rounded animate-pulse w-1/2" />
                </div>
                <div className="w-20 h-4 bg-gray-200 rounded animate-pulse" />
                <div className="w-16 h-4 bg-gray-200 rounded animate-pulse" />
                <div className="w-20 h-8 bg-gray-200 rounded animate-pulse" />
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  if (products.length === 0) {
    return (
      <Card>
        <CardContent className="p-12 text-center">
          <Package className="w-12 h-12 text-gray-400 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900 mb-2">상품이 없습니다</h3>
          <p className="text-gray-600">첫 번째 상품을 추가해보세요.</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardContent className="p-0">
        {/* 테이블 헤더 */}
        <div className="border-b bg-gray-50 px-6 py-3">
          <div className="flex items-center">
            <Checkbox
              checked={isAllSelected}
              onCheckedChange={onSelectAll}
              className="mr-4"
              {...(isPartiallySelected && { 'data-state': 'indeterminate' })}
            />
            <div className="grid grid-cols-12 gap-4 flex-1 text-sm font-medium text-gray-700">
              <div className="col-span-4">상품 정보</div>
              <div className="col-span-2">카테고리</div>
              <div className="col-span-2">가격</div>
              <div className="col-span-1">재고</div>
              <div className="col-span-1">상태</div>
              <div className="col-span-2">액션</div>
            </div>
          </div>
        </div>

        {/* 테이블 바디 */}
        <div className="divide-y">
          {products.map((product) => (
            <div key={product.id} className="px-6 py-4 hover:bg-gray-50">
              <div className="flex items-center">
                <Checkbox
                  checked={selectedProducts.includes(product.id)}
                  onCheckedChange={(checked) => onProductSelect(product.id, checked as boolean)}
                  className="mr-4"
                />
                
                <div className="grid grid-cols-12 gap-4 flex-1">
                  {/* 상품 정보 */}
                  <div className="col-span-4 flex items-center space-x-3">
                    <div className="w-16 h-16 bg-gray-100 rounded-lg flex items-center justify-center overflow-hidden">
                      {product.imageUrl && !imageErrors.has(product.id) ? (
                        <img
                          src={product.imageUrl}
                          alt={product.title}
                          className="w-full h-full object-cover"
                          onError={() => handleImageError(product.id)}
                        />
                      ) : (
                        <ImageIcon className="w-6 h-6 text-gray-400" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <h4 className="text-sm font-medium text-gray-900 truncate">
                        {product.title}
                      </h4>
                      <div className="flex flex-wrap gap-1 mt-1">
                        {product.tags.slice(0, 3).map((tag, index) => (
                          <Badge key={index} variant="outline" className="text-xs">
                            {tag}
                          </Badge>
                        ))}
                        {product.tags.length > 3 && (
                          <Badge variant="outline" className="text-xs">
                            +{product.tags.length - 3}
                          </Badge>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* 카테고리 */}
                  <div className="col-span-2 flex items-center">
                    <span className="text-sm text-gray-600">
                      {product.category || '미분류'}
                    </span>
                  </div>

                  {/* 가격 */}
                  <div className="col-span-2 flex items-center">
                    <span className="text-sm font-medium">
                      {formatPrice(product.price)}
                    </span>
                  </div>

                  {/* 재고 */}
                  <div className="col-span-1 flex items-center">
                    <div className="flex items-center space-x-2">
                      <span className="text-sm">{product.stock}</span>
                      {product.stock <= (product.lowStockAlert || 0) && product.stock > 0 && (
                        <AlertTriangle className="w-4 h-4 text-orange-500" />
                      )}
                    </div>
                  </div>

                  {/* 상태 */}
                  <div className="col-span-1 flex items-center">
                    <div className="flex flex-col space-y-1">
                      <Badge variant={product.isActive ? "default" : "secondary"}>
                        {product.isActive ? '활성' : '비활성'}
                      </Badge>
                      {getStockBadge(product)}
                    </div>
                  </div>

                  {/* 액션 */}
                  <div className="col-span-2 flex items-center space-x-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => onEditProduct(product)}
                      className="p-2"
                    >
                      <Edit className="w-4 h-4" />
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => onDeleteProduct(product.id)}
                      className="p-2 text-red-600 hover:text-red-700"
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* 페이징 */}
        {pagination.totalPages > 1 && (
          <div className="border-t px-6 py-4">
            <div className="flex items-center justify-between">
              <div className="text-sm text-gray-600">
                전체 {pagination.totalCount}개 중 {((pagination.page - 1) * pagination.limit) + 1}-
                {Math.min(pagination.page * pagination.limit, pagination.totalCount)}개 표시
              </div>
              
              <div className="flex items-center space-x-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onPageChange(pagination.page - 1)}
                  disabled={!pagination.hasPrevPage}
                  className="flex items-center gap-1"
                >
                  <ChevronLeft className="w-4 h-4" />
                  이전
                </Button>
                
                <div className="flex items-center space-x-1">
                  {[...Array(Math.min(5, pagination.totalPages))].map((_, i) => {
                    const pageNum = Math.max(1, pagination.page - 2) + i;
                    if (pageNum > pagination.totalPages) return null;
                    
                    return (
                      <Button
                        key={pageNum}
                        variant={pageNum === pagination.page ? "default" : "outline"}
                        size="sm"
                        onClick={() => onPageChange(pageNum)}
                        className="w-8 h-8 p-0"
                      >
                        {pageNum}
                      </Button>
                    );
                  })}
                </div>
                
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onPageChange(pagination.page + 1)}
                  disabled={!pagination.hasNextPage}
                  className="flex items-center gap-1"
                >
                  다음
                  <ChevronRight className="w-4 h-4" />
                </Button>
              </div>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}