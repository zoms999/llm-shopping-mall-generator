import { z } from 'zod';

// 상품 검색 및 필터링을 위한 타입 정의
export interface ProductFilters {
  search?: string;
  category?: string;
  isActive?: boolean;
  minPrice?: number;
  maxPrice?: number;
  inStock?: boolean;
  tags?: string[];
}

export interface ProductSortOptions {
  sortBy: 'title' | 'price' | 'stock' | 'createdAt' | 'updatedAt';
  sortOrder: 'asc' | 'desc';
}

export interface PaginationOptions {
  page: number;
  limit: number;
}

// 상품 데이터 검증 스키마
export const productValidationSchema = z.object({
  title: z.string()
    .min(1, '상품명을 입력해주세요')
    .max(200, '상품명은 200자 이하로 입력해주세요')
    .refine(val => val.trim().length > 0, '상품명은 공백만으로 구성될 수 없습니다'),
  
  price: z.number()
    .min(0, '가격은 0 이상이어야 합니다')
    .max(999999999, '가격이 너무 큽니다'),
  
  imageUrl: z.string()
    .url('올바른 이미지 URL을 입력해주세요')
    .optional()
    .or(z.literal('')),
  
  category: z.string()
    .max(100, '카테고리명은 100자 이하로 입력해주세요')
    .optional(),
  
  tags: z.array(z.string().max(50, '태그는 50자 이하로 입력해주세요'))
    .max(20, '태그는 최대 20개까지 입력 가능합니다')
    .optional()
    .default([]),
  
  stock: z.number()
    .int('재고는 정수여야 합니다')
    .min(0, '재고는 0 이상이어야 합니다')
    .max(999999, '재고가 너무 큽니다')
    .optional()
    .default(0),
  
  lowStockAlert: z.number()
    .int('재고 알림 기준은 정수여야 합니다')
    .min(0, '재고 알림 기준은 0 이상이어야 합니다')
    .optional(),
  
  isActive: z.boolean()
    .optional()
    .default(true),
});

// 상품 검색 쿼리 생성
export function buildProductSearchQuery(filters: ProductFilters) {
  const where: any = {};

  // 텍스트 검색
  if (filters.search && filters.search.trim()) {
    const searchTerm = filters.search.trim();
    where.OR = [
      { title: { contains: searchTerm, mode: 'insensitive' } },
      { category: { contains: searchTerm, mode: 'insensitive' } },
      { tags: { hasSome: [searchTerm] } },
    ];
  }

  // 카테고리 필터
  if (filters.category && filters.category.trim()) {
    where.category = { contains: filters.category.trim(), mode: 'insensitive' };
  }

  // 활성 상태 필터
  if (filters.isActive !== undefined) {
    where.isActive = filters.isActive;
  }

  // 가격 범위 필터
  if (filters.minPrice !== undefined || filters.maxPrice !== undefined) {
    where.price = {};
    if (filters.minPrice !== undefined) {
      where.price.gte = filters.minPrice;
    }
    if (filters.maxPrice !== undefined) {
      where.price.lte = filters.maxPrice;
    }
  }

  // 재고 필터
  if (filters.inStock === true) {
    where.stock = { gt: 0 };
  } else if (filters.inStock === false) {
    where.stock = { lte: 0 };
  }

  // 태그 필터
  if (filters.tags && filters.tags.length > 0) {
    where.tags = { hassome: filters.tags };
  }

  return where;
}

// 정렬 옵션 생성
export function buildProductSortOptions(sortOptions: ProductSortOptions) {
  const { sortBy, sortOrder } = sortOptions;
  
  // 허용된 정렬 필드 확인
  const allowedSortFields = ['title', 'price', 'stock', 'createdAt', 'updatedAt'];
  if (!allowedSortFields.includes(sortBy)) {
    return { createdAt: 'desc' };
  }

  return { [sortBy]: sortOrder === 'asc' ? 'asc' : 'desc' };
}

// 페이징 정보 계산
export function calculatePagination(
  page: number,
  limit: number,
  totalCount: number
) {
  const totalPages = Math.ceil(totalCount / limit);
  const hasNextPage = page < totalPages;
  const hasPrevPage = page > 1;
  const skip = (page - 1) * limit;

  return {
    page,
    limit,
    totalCount,
    totalPages,
    hasNextPage,
    hasPrevPage,
    skip,
  };
}

// 상품 데이터 정제
export function sanitizeProductData(data: any) {
  return {
    ...data,
    title: data.title?.trim(),
    category: data.category?.trim() || null,
    imageUrl: data.imageUrl?.trim() || null,
    tags: Array.isArray(data.tags) 
      ? data.tags.filter((tag: string) => tag && tag.trim()).map((tag: string) => tag.trim())
      : [],
  };
}

// 재고 상태 확인
export function getStockStatus(stock: number, lowStockAlert?: number) {
  if (stock <= 0) {
    return { status: 'out_of_stock', message: '품절' };
  }
  
  if (lowStockAlert && stock <= lowStockAlert) {
    return { status: 'low_stock', message: '재고 부족' };
  }
  
  return { status: 'in_stock', message: '재고 충분' };
}

// 상품 가격 포맷팅
export function formatPrice(price: number, currency: string = '원'): string {
  return `${price.toLocaleString()}${currency}`;
}

// 상품 태그 정규화
export function normalizeTags(tags: string[]): string[] {
  return tags
    .filter(tag => tag && tag.trim())
    .map(tag => tag.trim().toLowerCase())
    .filter((tag, index, arr) => arr.indexOf(tag) === index) // 중복 제거
    .slice(0, 20); // 최대 20개로 제한
}

// 상품 이미지 URL 검증
export function validateImageUrl(url: string): boolean {
  if (!url || url.trim() === '') return true; // 빈 URL은 허용
  
  try {
    const parsedUrl = new URL(url);
    return ['http:', 'https:'].includes(parsedUrl.protocol);
  } catch {
    return false;
  }
}

// 일괄 처리 결과 메시지 생성
export function generateBulkActionMessage(
  action: string,
  successCount: number,
  totalCount: number,
  additionalInfo?: any
): string {
  const baseMessage = `${successCount}/${totalCount}개의 상품이`;
  
  switch (action) {
    case 'delete':
      if (additionalInfo?.deactivated > 0) {
        return `${additionalInfo.deleted}개 상품이 삭제되고, ${additionalInfo.deactivated}개 상품이 비활성화되었습니다`;
      }
      return `${baseMessage} 삭제되었습니다`;
    
    case 'activate':
      return `${baseMessage} 활성화되었습니다`;
    
    case 'deactivate':
      return `${baseMessage} 비활성화되었습니다`;
    
    case 'update_category':
      return `${baseMessage} 카테고리가 변경되었습니다`;
    
    case 'update_stock':
      return `${baseMessage} 재고가 업데이트되었습니다`;
    
    default:
      return `${baseMessage} 처리되었습니다`;
  }
}

// 상품 데이터 내보내기용 변환
export function convertProductsForExport(products: any[]) {
  return products.map(product => ({
    '상품ID': product.id,
    '상품명': product.title,
    '가격': product.price,
    '카테고리': product.category || '',
    '태그': product.tags.join(', '),
    '재고': product.stock,
    '재고알림기준': product.lowStockAlert || '',
    '활성상태': product.isActive ? '활성' : '비활성',
    '생성일': product.createdAt.toISOString().split('T')[0],
    '수정일': product.updatedAt.toISOString().split('T')[0],
  }));
}