'use client';

import { useState, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Plus,
  Search,
  Filter,
  Download,
  Trash2,
  Edit,
  Eye,
  EyeOff,
  Package,
  TrendingUp,
  AlertTriangle,
  XCircle,
  RefreshCw,
  Settings,
  MoreHorizontal
} from 'lucide-react';
import { ProductTable } from './ProductTable';
import { ProductFormModal } from './ProductFormModal';
import { BulkActionModal } from './BulkActionModal';
import { useToast } from '@/hooks/useToast';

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

interface ProductFilters {
  search: string;
  category: string;
  isActive: string;
  sortBy: string;
  sortOrder: string;
}

interface ProductManagementProps {
  siteId: string;
}

export function ProductManagement({ siteId }: ProductManagementProps) {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedProducts, setSelectedProducts] = useState<string[]>([]);
  const [showProductForm, setShowProductForm] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [showBulkActions, setShowBulkActions] = useState(false);
  const [categories, setCategories] = useState<string[]>([]);

  // 필터 및 페이징 상태
  const [filters, setFilters] = useState<ProductFilters>({
    search: '',
    category: 'all',
    isActive: 'all',
    sortBy: 'createdAt',
    sortOrder: 'desc',
  });

  const [pagination, setPagination] = useState({
    page: 1,
    limit: 20,
    totalCount: 0,
    totalPages: 0,
    hasNextPage: false,
    hasPrevPage: false,
  });

  const { showSuccess, showError } = useToast();

  // 상품 목록 조회
  const fetchProducts = useCallback(async () => {
    try {
      setLoading(true);
      const queryParams = new URLSearchParams({
        page: pagination.page.toString(),
        limit: pagination.limit.toString(),
        ...(filters.search && { search: filters.search }),
        ...(filters.category && filters.category !== 'all' && { category: filters.category }),
        ...(filters.isActive && filters.isActive !== 'all' && { isActive: filters.isActive }),
        sortBy: filters.sortBy,
        sortOrder: filters.sortOrder,
      });

      const response = await fetch(`/api/sites/${siteId}/products?${queryParams}`);

      if (!response.ok) {
        throw new Error('상품 목록을 불러오는데 실패했습니다');
      }

      const data = await response.json();
      setProducts(data.products);
      setPagination(data.pagination);

      // 카테고리 목록 추출
      const uniqueCategories = [...new Set(
        data.products
          .map((p: Product) => p.category)
          .filter((c: string) => c && c.trim())
      )] as string[];
      setCategories(uniqueCategories);

    } catch (error) {
      console.error('상품 목록 조회 오류:', error);
      showError('상품 목록을 불러오는데 실패했습니다');
    } finally {
      setLoading(false);
    }
  }, [siteId, pagination.page, pagination.limit, filters, showError]);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  // 필터 변경 처리
  const handleFilterChange = (key: keyof ProductFilters, value: string) => {
    setFilters(prev => ({ ...prev, [key]: value }));
    setPagination(prev => ({ ...prev, page: 1 })); // 첫 페이지로 리셋
  };

  // 검색 처리
  const handleSearch = (searchTerm: string) => {
    handleFilterChange('search', searchTerm);
  };

  // 페이지 변경
  const handlePageChange = (newPage: number) => {
    setPagination(prev => ({ ...prev, page: newPage }));
  };

  // 상품 선택 처리
  const handleProductSelect = (productId: string, selected: boolean) => {
    if (selected) {
      setSelectedProducts(prev => [...prev, productId]);
    } else {
      setSelectedProducts(prev => prev.filter(id => id !== productId));
    }
  };

  // 전체 선택/해제
  const handleSelectAll = (selected: boolean) => {
    if (selected) {
      setSelectedProducts(products.map(p => p.id));
    } else {
      setSelectedProducts([]);
    }
  };

  // 상품 편집
  const handleEditProduct = (product: Product) => {
    setEditingProduct(product);
    setShowProductForm(true);
  };

  // 상품 삭제
  const handleDeleteProduct = async (productId: string) => {
    if (!confirm('이 상품을 삭제하시겠습니까?')) return;

    try {
      const response = await fetch(`/api/sites/${siteId}/products/${productId}`, {
        method: 'DELETE',
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || `상품 삭제에 실패했습니다 (${response.status})`);
      }

      const data = await response.json();
      showSuccess(data.message);
      fetchProducts();
    } catch (error) {
      console.error('상품 삭제 오류:', error);
      showError(
        error instanceof Error ? error.message : '상품 삭제에 실패했습니다'
      );
    }
  };

  // 상품 폼 완료 처리
  const handleProductFormComplete = () => {
    setShowProductForm(false);
    setEditingProduct(null);
    fetchProducts();
  };

  // 일괄 처리 완료
  const handleBulkActionComplete = () => {
    setShowBulkActions(false);
    setSelectedProducts([]);
    fetchProducts();
  };

  // CSV 내보내기
  const handleExportCSV = () => {
    const csvContent = [
      ['상품ID', '상품명', '가격', '카테고리', '재고', '상태', '생성일'].join(','),
      ...products.map(product => [
        product.id,
        `"${product.title}"`,
        product.price,
        `"${product.category || ''}"`,
        product.stock,
        product.isActive ? '활성' : '비활성',
        new Date(product.createdAt).toLocaleDateString(),
      ].join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `products_${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
  };

  return (
    <div className="space-y-8">
      {/* 개선된 헤더 섹션 */}
      <div className="bg-gradient-to-r from-blue-50 to-indigo-50 rounded-xl p-6 border border-blue-100">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-blue-100 rounded-lg">
              <Package className="w-6 h-6 text-blue-600" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-gray-900">상품 관리</h1>
              <p className="text-gray-600 mt-1">상품을 효율적으로 관리하고 분석하세요</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Button
              onClick={() => setShowProductForm(true)}
              className="bg-blue-600 hover:bg-blue-700 text-white shadow-lg hover:shadow-xl transition-all duration-200 flex items-center gap-2"
            >
              <Plus className="w-4 h-4" />
              새 상품 추가
            </Button>

            {selectedProducts.length > 0 && (
              <Button
                variant="outline"
                onClick={() => setShowBulkActions(true)}
                className="border-orange-200 text-orange-700 hover:bg-orange-50 flex items-center gap-2 shadow-sm"
              >
                <Edit className="w-4 h-4" />
                일괄 처리 ({selectedProducts.length}개)
              </Button>
            )}

            <Button
              variant="outline"
              onClick={handleExportCSV}
              className="border-green-200 text-green-700 hover:bg-green-50 flex items-center gap-2 shadow-sm"
            >
              <Download className="w-4 h-4" />
              CSV 내보내기
            </Button>

            <Button
              variant="outline"
              onClick={fetchProducts}
              disabled={loading}
              className="border-gray-200 text-gray-700 hover:bg-gray-50 flex items-center gap-2 shadow-sm"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              새로고침
            </Button>
          </div>
        </div>
      </div>

      {/* 개선된 필터 및 검색 섹션 */}
      <Card className="shadow-lg border-0 bg-white">
        <CardHeader className="bg-gradient-to-r from-gray-50 to-gray-100 rounded-t-lg">
          <CardTitle className="flex items-center gap-3 text-lg">
            <div className="p-2 bg-white rounded-lg shadow-sm">
              <Filter className="w-5 h-5 text-gray-600" />
            </div>
            <span>스마트 필터 & 검색</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="p-6">
          <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
            {/* 개선된 검색 */}
            <div className="lg:col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                상품 검색
              </label>
              <div className="relative">
                <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
                <Input
                  placeholder="상품명, 카테고리, 태그로 검색하세요..."
                  value={filters.search}
                  onChange={(e) => handleSearch(e.target.value)}
                  className="pl-12 h-12 border-gray-200 focus:border-blue-500 focus:ring-blue-500 rounded-lg shadow-sm"
                />
              </div>
            </div>

            {/* 개선된 카테고리 필터 */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                카테고리
              </label>
              <Select value={filters.category} onValueChange={(value) => handleFilterChange('category', value)}>
                <SelectTrigger className="h-12 border-gray-200 focus:border-blue-500 rounded-lg shadow-sm">
                  <SelectValue placeholder="카테고리 선택" />
                </SelectTrigger>
                <SelectContent className="rounded-lg shadow-xl border-gray-200">
                  <SelectItem value="all" className="py-3">
                    <div className="flex items-center gap-2">
                      <Package className="w-4 h-4 text-gray-500" />
                      전체 카테고리
                    </div>
                  </SelectItem>
                  {categories.map(category => (
                    <SelectItem key={category} value={category} className="py-3">
                      <div className="flex items-center gap-2">
                        <div className="w-2 h-2 bg-blue-500 rounded-full"></div>
                        {category}
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* 개선된 상태 필터 */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                상품 상태
              </label>
              <Select value={filters.isActive} onValueChange={(value) => handleFilterChange('isActive', value)}>
                <SelectTrigger className="h-12 border-gray-200 focus:border-blue-500 rounded-lg shadow-sm">
                  <SelectValue placeholder="상태 선택" />
                </SelectTrigger>
                <SelectContent className="rounded-lg shadow-xl border-gray-200">
                  <SelectItem value="all" className="py-3">
                    <div className="flex items-center gap-2">
                      <Settings className="w-4 h-4 text-gray-500" />
                      전체 상태
                    </div>
                  </SelectItem>
                  <SelectItem value="true" className="py-3">
                    <div className="flex items-center gap-2">
                      <Eye className="w-4 h-4 text-green-500" />
                      활성 상품
                    </div>
                  </SelectItem>
                  <SelectItem value="false" className="py-3">
                    <div className="flex items-center gap-2">
                      <EyeOff className="w-4 h-4 text-red-500" />
                      비활성 상품
                    </div>
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* 정렬 옵션을 별도 행으로 */}
          <div className="mt-6 pt-6 border-t border-gray-100">
            <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center">
              <label className="text-sm font-medium text-gray-700 whitespace-nowrap">
                정렬 기준:
              </label>
              <Select value={`${filters.sortBy}-${filters.sortOrder}`} onValueChange={(value) => {
                const [sortBy, sortOrder] = value.split('-');
                setFilters(prev => ({ ...prev, sortBy, sortOrder }));
              }}>
                <SelectTrigger className="w-full sm:w-64 h-10 border-gray-200 focus:border-blue-500 rounded-lg shadow-sm">
                  <SelectValue placeholder="정렬 기준 선택" />
                </SelectTrigger>
                <SelectContent className="rounded-lg shadow-xl border-gray-200">
                  <SelectItem value="createdAt-desc" className="py-2">📅 최신 등록순</SelectItem>
                  <SelectItem value="createdAt-asc" className="py-2">📅 오래된 등록순</SelectItem>
                  <SelectItem value="title-asc" className="py-2">🔤 이름순 (가나다)</SelectItem>
                  <SelectItem value="title-desc" className="py-2">🔤 이름순 (다가나)</SelectItem>
                  <SelectItem value="price-asc" className="py-2">💰 가격 낮은순</SelectItem>
                  <SelectItem value="price-desc" className="py-2">💰 가격 높은순</SelectItem>
                  <SelectItem value="stock-asc" className="py-2">📦 재고 적은순</SelectItem>
                  <SelectItem value="stock-desc" className="py-2">📦 재고 많은순</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 개선된 상품 통계 대시보드 */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <Card className="bg-gradient-to-br from-blue-50 to-blue-100 border-blue-200 shadow-lg hover:shadow-xl transition-all duration-300">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-3xl font-bold text-blue-700">{pagination.totalCount}</div>
                <div className="text-sm font-medium text-blue-600 mt-1">전체 상품</div>
              </div>
              <div className="p-3 bg-blue-200 rounded-full">
                <Package className="w-6 h-6 text-blue-700" />
              </div>
            </div>
            <div className="mt-4 text-xs text-blue-600">
              총 {pagination.totalCount}개의 상품이 등록되어 있습니다
            </div>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-green-50 to-green-100 border-green-200 shadow-lg hover:shadow-xl transition-all duration-300">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-3xl font-bold text-green-700">
                  {products.filter(p => p.isActive).length}
                </div>
                <div className="text-sm font-medium text-green-600 mt-1">활성 상품</div>
              </div>
              <div className="p-3 bg-green-200 rounded-full">
                <TrendingUp className="w-6 h-6 text-green-700" />
              </div>
            </div>
            <div className="mt-4 text-xs text-green-600">
              {pagination.totalCount > 0 ? Math.round((products.filter(p => p.isActive).length / pagination.totalCount) * 100) : 0}% 활성화 비율
            </div>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-orange-50 to-orange-100 border-orange-200 shadow-lg hover:shadow-xl transition-all duration-300">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-3xl font-bold text-orange-700">
                  {products.filter(p => p.stock <= (p.lowStockAlert || 0) && p.stock > 0).length}
                </div>
                <div className="text-sm font-medium text-orange-600 mt-1">재고 부족</div>
              </div>
              <div className="p-3 bg-orange-200 rounded-full">
                <AlertTriangle className="w-6 h-6 text-orange-700" />
              </div>
            </div>
            <div className="mt-4 text-xs text-orange-600">
              재고 보충이 필요한 상품들입니다
            </div>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-red-50 to-red-100 border-red-200 shadow-lg hover:shadow-xl transition-all duration-300">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-3xl font-bold text-red-700">
                  {products.filter(p => p.stock === 0).length}
                </div>
                <div className="text-sm font-medium text-red-600 mt-1">품절</div>
              </div>
              <div className="p-3 bg-red-200 rounded-full">
                <XCircle className="w-6 h-6 text-red-700" />
              </div>
            </div>
            <div className="mt-4 text-xs text-red-600">
              즉시 재고 보충이 필요합니다
            </div>
          </CardContent>
        </Card>
      </div>

      {/* 상품 테이블 */}
      <ProductTable
        products={products}
        loading={loading}
        selectedProducts={selectedProducts}
        onProductSelect={handleProductSelect}
        onSelectAll={handleSelectAll}
        onEditProduct={handleEditProduct}
        onDeleteProduct={handleDeleteProduct}
        pagination={pagination}
        onPageChange={handlePageChange}
      />

      {/* 상품 추가/편집 모달 */}
      {showProductForm && (
        <ProductFormModal
          siteId={siteId}
          product={editingProduct}
          onComplete={handleProductFormComplete}
          onCancel={() => {
            setShowProductForm(false);
            setEditingProduct(null);
          }}
        />
      )}

      {/* 일괄 처리 모달 */}
      {showBulkActions && (
        <BulkActionModal
          siteId={siteId}
          selectedProductIds={selectedProducts}
          onComplete={handleBulkActionComplete}
          onCancel={() => setShowBulkActions(false)}
        />
      )}
    </div>
  );
}