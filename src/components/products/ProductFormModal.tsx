'use client';

import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Checkbox } from '@/components/ui/checkbox';
import { Badge } from '@/components/ui/badge';
import { 
  X, 
  Upload, 
  Image as ImageIcon, 
  Plus, 
  Package,
  DollarSign,
  Tag,
  AlertCircle,
  AlertTriangle,
  CheckCircle,
  Loader2
} from 'lucide-react';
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
}

interface ProductFormModalProps {
  siteId: string;
  product?: Product | null;
  onComplete: () => void;
  onCancel: () => void;
}

export function ProductFormModal({ siteId, product, onComplete, onCancel }: ProductFormModalProps) {
  const [formData, setFormData] = useState({
    title: '',
    price: 0,
    imageUrl: '',
    category: '',
    tags: [] as string[],
    stock: 0,
    lowStockAlert: 0,
    isActive: true,
  });
  
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [newTag, setNewTag] = useState('');
  const [imagePreview, setImagePreview] = useState<string>('');
  const [uploadingImage, setUploadingImage] = useState(false);
  
  const { showSuccess, showError } = useToast();

  // 편집 모드일 때 기존 데이터 로드
  useEffect(() => {
    if (product) {
      setFormData({
        title: product.title,
        price: product.price,
        imageUrl: product.imageUrl || '',
        category: product.category || '',
        tags: product.tags,
        stock: product.stock,
        lowStockAlert: product.lowStockAlert || 0,
        isActive: product.isActive,
      });
      setImagePreview(product.imageUrl || '');
    }
  }, [product]);

  // 입력값 변경 처리
  const handleChange = (field: string, value: any) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors(prev => ({ ...prev, [field]: '' }));
    }
  };

  // 이미지 URL 변경 처리
  const handleImageUrlChange = (url: string) => {
    handleChange('imageUrl', url);
    setImagePreview(url);
  };

  // 태그 추가
  const handleAddTag = () => {
    if (newTag.trim() && !formData.tags.includes(newTag.trim())) {
      handleChange('tags', [...formData.tags, newTag.trim()]);
      setNewTag('');
    }
  };

  // 태그 제거
  const handleRemoveTag = (tagToRemove: string) => {
    handleChange('tags', formData.tags.filter(tag => tag !== tagToRemove));
  };

  // 태그 입력 엔터키 처리
  const handleTagKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleAddTag();
    }
  };

  // 폼 검증
  const validateForm = () => {
    const newErrors: Record<string, string> = {};

    if (!formData.title.trim()) {
      newErrors.title = '상품명을 입력해주세요';
    } else if (formData.title.length > 200) {
      newErrors.title = '상품명은 200자 이하로 입력해주세요';
    }

    if (formData.price < 0) {
      newErrors.price = '가격은 0 이상이어야 합니다';
    }

    if (formData.imageUrl && !isValidUrl(formData.imageUrl)) {
      newErrors.imageUrl = '올바른 이미지 URL을 입력해주세요';
    }

    if (formData.stock < 0) {
      newErrors.stock = '재고는 0 이상이어야 합니다';
    }

    if (formData.lowStockAlert < 0) {
      newErrors.lowStockAlert = '재고 알림 기준은 0 이상이어야 합니다';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  // URL 유효성 검사
  const isValidUrl = (url: string) => {
    try {
      new URL(url);
      return true;
    } catch {
      return false;
    }
  };

  // 폼 제출
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateForm()) {
      return;
    }

    try {
      setLoading(true);

      const url = product
        ? `/api/sites/${siteId}/products/${product.id}`
        : `/api/sites/${siteId}/products`;

      const method = product ? 'PATCH' : 'POST';

      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          ...formData,
          imageUrl: formData.imageUrl || undefined,
          category: formData.category || undefined,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || '상품 저장에 실패했습니다');
      }

      showSuccess(
        product ? '상품이 수정되었습니다' : '상품이 추가되었습니다'
      );
      onComplete();
    } catch (error) {
      console.error('상품 저장 오류:', error);
      showError(
        error instanceof Error ? error.message : '상품 저장에 실패했습니다'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={true} onOpenChange={onCancel}>
      <DialogContent className="max-w-4xl max-h-[95vh] overflow-y-auto bg-white rounded-2xl shadow-2xl border-0">
        <DialogHeader className="bg-gradient-to-r from-blue-50 to-indigo-50 -m-6 mb-6 p-6 rounded-t-2xl border-b border-blue-100">
          <DialogTitle className="flex items-center gap-3 text-xl font-bold text-gray-900">
            <div className="p-2 bg-blue-100 rounded-lg">
              <Package className="w-6 h-6 text-blue-600" />
            </div>
            {product ? '상품 정보 수정' : '새로운 상품 등록'}
          </DialogTitle>
          <p className="text-gray-600 mt-2 ml-11">
            {product ? '상품 정보를 수정하고 저장하세요' : '새로운 상품을 등록하여 판매를 시작하세요'}
          </p>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-8">
          {/* 기본 정보 섹션 */}
          <div className="bg-gray-50 rounded-xl p-6 space-y-6">
            <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
              <Package className="w-5 h-5 text-blue-600" />
              기본 정보
            </h3>
            
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* 상품명 */}
              <div className="lg:col-span-2">
                <Label htmlFor="title" className="text-sm font-medium text-gray-700 flex items-center gap-2">
                  <Tag className="w-4 h-4" />
                  상품명 *
                </Label>
                <Input
                  id="title"
                  value={formData.title}
                  onChange={(e) => handleChange('title', e.target.value)}
                  placeholder="매력적인 상품명을 입력하세요"
                  className={`mt-2 h-12 ${errors.title ? 'border-red-500 focus:border-red-500' : 'border-gray-200 focus:border-blue-500'} rounded-lg shadow-sm`}
                />
                {errors.title && (
                  <p className="text-sm text-red-500 mt-2 flex items-center gap-1">
                    <AlertCircle className="w-4 h-4" />
                    {errors.title}
                  </p>
                )}
              </div>

              {/* 가격 */}
              <div>
                <Label htmlFor="price" className="text-sm font-medium text-gray-700 flex items-center gap-2">
                  <DollarSign className="w-4 h-4" />
                  판매 가격 *
                </Label>
                <div className="relative mt-2">
                  <Input
                    id="price"
                    type="number"
                    min="0"
                    step="100"
                    value={formData.price}
                    onChange={(e) => handleChange('price', Number(e.target.value))}
                    placeholder="0"
                    className={`h-12 pl-8 ${errors.price ? 'border-red-500 focus:border-red-500' : 'border-gray-200 focus:border-blue-500'} rounded-lg shadow-sm`}
                  />
                  <span className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-500">₩</span>
                </div>
                {errors.price && (
                  <p className="text-sm text-red-500 mt-2 flex items-center gap-1">
                    <AlertCircle className="w-4 h-4" />
                    {errors.price}
                  </p>
                )}
              </div>

              {/* 카테고리 */}
              <div>
                <Label htmlFor="category" className="text-sm font-medium text-gray-700 flex items-center gap-2">
                  <Package className="w-4 h-4" />
                  카테고리
                </Label>
                <Input
                  id="category"
                  value={formData.category}
                  onChange={(e) => handleChange('category', e.target.value)}
                  placeholder="예: 전자제품, 의류, 도서 등"
                  className="mt-2 h-12 border-gray-200 focus:border-blue-500 rounded-lg shadow-sm"
                />
              </div>
            </div>
          </div>

          {/* 상품 이미지 섹션 */}
          <div className="bg-gray-50 rounded-xl p-6 space-y-6">
            <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
              <ImageIcon className="w-5 h-5 text-green-600" />
              상품 이미지
            </h3>
            
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div>
                <Label htmlFor="imageUrl" className="text-sm font-medium text-gray-700">
                  이미지 URL
                </Label>
                <Input
                  id="imageUrl"
                  value={formData.imageUrl}
                  onChange={(e) => handleImageUrlChange(e.target.value)}
                  placeholder="https://example.com/image.jpg"
                  className={`mt-2 h-12 ${errors.imageUrl ? 'border-red-500 focus:border-red-500' : 'border-gray-200 focus:border-blue-500'} rounded-lg shadow-sm`}
                />
                {errors.imageUrl && (
                  <p className="text-sm text-red-500 mt-2 flex items-center gap-1">
                    <AlertCircle className="w-4 h-4" />
                    {errors.imageUrl}
                  </p>
                )}
                <p className="text-xs text-gray-500 mt-2">
                  고품질 이미지를 사용하면 더 많은 고객의 관심을 끌 수 있습니다
                </p>
              </div>
              
              <div>
                <Label className="text-sm font-medium text-gray-700">미리보기</Label>
                <div className="mt-2">
                  {imagePreview ? (
                    <div className="w-full h-48 border-2 border-gray-200 rounded-xl overflow-hidden bg-gray-50 shadow-sm">
                      <img
                        src={imagePreview}
                        alt="상품 이미지 미리보기"
                        className="w-full h-full object-cover"
                        onError={() => setImagePreview('')}
                      />
                    </div>
                  ) : (
                    <div className="w-full h-48 border-2 border-dashed border-gray-300 rounded-xl flex flex-col items-center justify-center bg-gray-50 text-gray-400">
                      <ImageIcon className="w-12 h-12 mb-2" />
                      <p className="text-sm">이미지 미리보기</p>
                      <p className="text-xs">URL을 입력하면 미리보기가 표시됩니다</p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* 태그 섹션 */}
          <div className="bg-gray-50 rounded-xl p-6 space-y-6">
            <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
              <Tag className="w-5 h-5 text-purple-600" />
              태그 관리
            </h3>
            
            <div className="space-y-4">
              <div className="flex gap-3">
                <Input
                  value={newTag}
                  onChange={(e) => setNewTag(e.target.value)}
                  onKeyPress={handleTagKeyPress}
                  placeholder="태그를 입력하고 Enter를 누르세요 (예: 인기상품, 신상품)"
                  className="flex-1 h-12 border-gray-200 focus:border-blue-500 rounded-lg shadow-sm"
                />
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleAddTag}
                  className="px-4 h-12 border-purple-200 text-purple-700 hover:bg-purple-50"
                >
                  <Plus className="w-4 h-4 mr-2" />
                  추가
                </Button>
              </div>
              
              {formData.tags.length > 0 ? (
                <div className="space-y-2">
                  <p className="text-sm text-gray-600">등록된 태그 ({formData.tags.length}개)</p>
                  <div className="flex flex-wrap gap-2">
                    {formData.tags.map((tag, index) => (
                      <Badge 
                        key={index} 
                        variant="secondary" 
                        className="flex items-center gap-2 px-3 py-1 bg-purple-100 text-purple-800 hover:bg-purple-200 transition-colors"
                      >
                        <span>{tag}</span>
                        <button
                          type="button"
                          onClick={() => handleRemoveTag(tag)}
                          className="hover:text-red-600 transition-colors"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </Badge>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="text-center py-8 text-gray-400">
                  <Tag className="w-8 h-8 mx-auto mb-2" />
                  <p className="text-sm">아직 등록된 태그가 없습니다</p>
                  <p className="text-xs">태그를 추가하여 상품을 더 쉽게 찾을 수 있게 하세요</p>
                </div>
              )}
            </div>
          </div>

          {/* 재고 관리 및 설정 섹션 */}
          <div className="bg-gray-50 rounded-xl p-6 space-y-6">
            <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
              <Package className="w-5 h-5 text-orange-600" />
              재고 관리 & 설정
            </h3>
            
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div>
                <Label htmlFor="stock" className="text-sm font-medium text-gray-700 flex items-center gap-2">
                  <Package className="w-4 h-4" />
                  현재 재고 수량
                </Label>
                <Input
                  id="stock"
                  type="number"
                  min="0"
                  value={formData.stock}
                  onChange={(e) => handleChange('stock', Number(e.target.value))}
                  placeholder="0"
                  className={`mt-2 h-12 ${errors.stock ? 'border-red-500 focus:border-red-500' : 'border-gray-200 focus:border-blue-500'} rounded-lg shadow-sm`}
                />
                {errors.stock && (
                  <p className="text-sm text-red-500 mt-2 flex items-center gap-1">
                    <AlertCircle className="w-4 h-4" />
                    {errors.stock}
                  </p>
                )}
              </div>

              <div>
                <Label htmlFor="lowStockAlert" className="text-sm font-medium text-gray-700 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4" />
                  재고 부족 알림 기준
                </Label>
                <Input
                  id="lowStockAlert"
                  type="number"
                  min="0"
                  value={formData.lowStockAlert}
                  onChange={(e) => handleChange('lowStockAlert', Number(e.target.value))}
                  placeholder="10"
                  className={`mt-2 h-12 ${errors.lowStockAlert ? 'border-red-500 focus:border-red-500' : 'border-gray-200 focus:border-blue-500'} rounded-lg shadow-sm`}
                />
                {errors.lowStockAlert && (
                  <p className="text-sm text-red-500 mt-2 flex items-center gap-1">
                    <AlertCircle className="w-4 h-4" />
                    {errors.lowStockAlert}
                  </p>
                )}
                <p className="text-xs text-gray-500 mt-2">
                  재고가 이 수량 이하로 떨어지면 알림을 받습니다
                </p>
              </div>
            </div>

            {/* 활성 상태 */}
            <div className="bg-white rounded-lg p-4 border border-gray-200">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-3">
                  <Checkbox
                    id="isActive"
                    checked={formData.isActive}
                    onCheckedChange={(checked) => handleChange('isActive', checked as boolean)}
                    className="w-5 h-5"
                  />
                  <div>
                    <Label htmlFor="isActive" className="text-sm font-medium text-gray-900 cursor-pointer">
                      상품 활성화
                    </Label>
                    <p className="text-xs text-gray-500">
                      활성화된 상품만 고객에게 표시됩니다
                    </p>
                  </div>
                </div>
                <div className={`px-3 py-1 rounded-full text-xs font-medium ${
                  formData.isActive 
                    ? 'bg-green-100 text-green-800' 
                    : 'bg-gray-100 text-gray-800'
                }`}>
                  {formData.isActive ? '활성' : '비활성'}
                </div>
              </div>
            </div>
          </div>

          {/* 액션 버튼 */}
          <div className="flex justify-end gap-4 pt-6 border-t border-gray-200">
            <Button 
              type="button" 
              variant="outline" 
              onClick={onCancel}
              className="px-6 py-3 h-12 border-gray-300 text-gray-700 hover:bg-gray-50"
            >
              취소
            </Button>
            <Button 
              type="submit" 
              disabled={loading}
              className="px-8 py-3 h-12 bg-blue-600 hover:bg-blue-700 text-white shadow-lg hover:shadow-xl transition-all duration-200 flex items-center gap-2"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  저장 중...
                </>
              ) : (
                <>
                  <CheckCircle className="w-4 h-4" />
                  {product ? '수정 완료' : '상품 등록'}
                </>
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}