# Task 25.1 상품 관리 API 구현 완료

## 구현된 API 엔드포인트

### 1. 상품 목록 조회 및 생성 API
- **파일**: `src/app/api/sites/[siteId]/products/route.ts`
- **엔드포인트**: 
  - `GET /api/sites/[siteId]/products` - 상품 목록 조회
  - `POST /api/sites/[siteId]/products` - 새 상품 생성

#### GET 기능 (상품 목록 조회)
- **페이징**: `page`, `limit` 파라미터로 페이지네이션 지원
- **검색**: `search` 파라미터로 상품명, 카테고리, 태그 검색
- **필터링**: 
  - `category` - 카테고리별 필터링
  - `isActive` - 활성/비활성 상태 필터링
- **정렬**: `sortBy`, `sortOrder` 파라미터로 정렬 (제목, 가격, 재고, 생성일 등)
- **응답 형식**:
```json
{
  "products": [...],
  "pagination": {
    "page": 1,
    "limit": 20,
    "totalCount": 100,
    "totalPages": 5,
    "hasNextPage": true,
    "hasPrevPage": false
  },
  "filters": {...}
}
```

#### POST 기능 (상품 생성)
- **검증**: Zod 스키마로 입력 데이터 검증
- **필수 필드**: `title`, `price`
- **선택 필드**: `imageUrl`, `category`, `tags`, `stock`, `lowStockAlert`, `isActive`
- **권한 확인**: 사이트 소유자 또는 상품 관리 권한이 있는 관리자만 생성 가능

### 2. 개별 상품 관리 API
- **파일**: `src/app/api/sites/[siteId]/products/[productId]/route.ts`
- **엔드포인트**:
  - `GET /api/sites/[siteId]/products/[productId]` - 개별 상품 조회
  - `PATCH /api/sites/[siteId]/products/[productId]` - 상품 수정
  - `DELETE /api/sites/[siteId]/products/[productId]` - 상품 삭제

#### 상품 삭제 로직
- **주문 이력 확인**: 주문에 포함된 상품은 완전 삭제 대신 비활성화
- **안전한 삭제**: 주문 이력이 없는 상품만 물리적 삭제
- **데이터 무결성**: 기존 주문 데이터 보호

### 3. 일괄 처리 API
- **파일**: `src/app/api/sites/[siteId]/products/bulk/route.ts`
- **엔드포인트**: `POST /api/sites/[siteId]/products/bulk`

#### 지원하는 일괄 작업
1. **일괄 생성**: 최대 100개 상품 동시 생성
2. **일괄 삭제**: 여러 상품 동시 삭제 (주문 이력 고려)
3. **일괄 활성화/비활성화**: 상품 상태 일괄 변경
4. **일괄 카테고리 변경**: 여러 상품의 카테고리 동시 변경
5. **일괄 재고 업데이트**: 여러 상품의 재고 동시 변경

#### 일괄 처리 요청 형식
```json
{
  "action": "activate|deactivate|delete|update_category|update_stock",
  "productIds": ["product-1", "product-2"],
  "data": {
    "category": "새 카테고리",
    "stock": 100
  }
}
```

## 데이터 검증 및 보안

### 입력 데이터 검증
- **Zod 스키마**: 모든 입력 데이터에 대한 타입 안전성 보장
- **필드 제한**: 
  - 상품명: 1-200자
  - 가격: 0 이상
  - 재고: 0 이상 정수
  - 태그: 최대 20개, 각 50자 이하
  - 이미지 URL: 유효한 URL 형식

### 권한 관리
- **사이트 소유권 확인**: 모든 API에서 사이트 접근 권한 검증
- **관리자 권한**: 부관리자의 경우 상품 관리 권한 확인
- **세션 검증**: NextAuth 세션을 통한 사용자 인증

### 데이터 무결성
- **트랜잭션 처리**: 일괄 작업에서 원자성 보장
- **외래키 제약**: 사이트와 상품 간의 관계 유지
- **주문 데이터 보호**: 주문에 포함된 상품 삭제 시 비활성화로 처리

## 성능 최적화

### 데이터베이스 쿼리 최적화
- **선택적 필드 조회**: `select`를 사용하여 필요한 필드만 조회
- **인덱스 활용**: 검색 및 정렬에 효율적인 쿼리 구성
- **페이징**: 대용량 데이터 처리를 위한 효율적인 페이징

### API 응답 최적화
- **병렬 처리**: `Promise.all`을 사용한 동시 쿼리 실행
- **적절한 HTTP 상태 코드**: RESTful API 표준 준수
- **에러 처리**: 명확한 에러 메시지와 상태 코드 제공

## 유틸리티 함수

### 상품 관리 유틸리티
- **파일**: `src/lib/product-utils.ts`
- **주요 기능**:
  - 검색 쿼리 생성 (`buildProductSearchQuery`)
  - 정렬 옵션 생성 (`buildProductSortOptions`)
  - 페이징 계산 (`calculatePagination`)
  - 데이터 정제 (`sanitizeProductData`)
  - 재고 상태 확인 (`getStockStatus`)
  - 가격 포맷팅 (`formatPrice`)
  - 태그 정규화 (`normalizeTags`)

### 검증 스키마
```typescript
export const productValidationSchema = z.object({
  title: z.string().min(1).max(200),
  price: z.number().min(0).max(999999999),
  imageUrl: z.string().url().optional().or(z.literal('')),
  category: z.string().max(100).optional(),
  tags: z.array(z.string().max(50)).max(20).optional().default([]),
  stock: z.number().int().min(0).max(999999).optional().default(0),
  lowStockAlert: z.number().int().min(0).optional(),
  isActive: z.boolean().optional().default(true),
});
```

## 테스트 커버리지

### API 테스트
- **파일**: `src/test/api/product-management.test.ts`
- **테스트 케이스**: 13개 테스트 모두 통과
- **커버리지**:
  - 상품 목록 조회 (페이징, 검색, 필터링)
  - 상품 생성 (유효성 검사, 권한 확인)
  - 상품 조회/수정/삭제
  - 일괄 처리 (생성, 활성화, 삭제)
  - 인증 및 권한 검증
  - 에러 처리

### 테스트 결과
```
✓ Product Management API (13 tests) 37ms
  ✓ GET /api/sites/[siteId]/products - 페이징된 상품 목록 반환
  ✓ GET /api/sites/[siteId]/products - 검색 쿼리로 상품 필터링
  ✓ GET /api/sites/[siteId]/products - 미인증 사용자 401 반환
  ✓ POST /api/sites/[siteId]/products - 새 상품 생성 성공
  ✓ POST /api/sites/[siteId]/products - 잘못된 데이터 400 반환
  ✓ GET /api/sites/[siteId]/products/[productId] - 개별 상품 반환
  ✓ GET /api/sites/[siteId]/products/[productId] - 존재하지 않는 상품 404
  ✓ PATCH /api/sites/[siteId]/products/[productId] - 상품 수정 성공
  ✓ DELETE /api/sites/[siteId]/products/[productId] - 주문 없는 상품 삭제
  ✓ DELETE /api/sites/[siteId]/products/[productId] - 주문 있는 상품 비활성화
  ✓ POST /api/sites/[siteId]/products/bulk - 여러 상품 생성
  ✓ POST /api/sites/[siteId]/products/bulk - 일괄 활성화
  ✓ POST /api/sites/[siteId]/products/bulk - 주문 고려한 일괄 삭제
```

## 사용 예시

### 상품 목록 조회
```bash
GET /api/sites/site-123/products?page=1&limit=20&search=티셔츠&category=의류&sortBy=price&sortOrder=asc
```

### 새 상품 생성
```bash
POST /api/sites/site-123/products
Content-Type: application/json

{
  "title": "면 티셔츠",
  "price": 25000,
  "category": "의류",
  "tags": ["면", "티셔츠", "캐주얼"],
  "stock": 100,
  "lowStockAlert": 10,
  "isActive": true
}
```

### 일괄 상품 활성화
```bash
POST /api/sites/site-123/products/bulk
Content-Type: application/json

{
  "action": "activate",
  "productIds": ["product-1", "product-2", "product-3"]
}
```

## 완료된 요구사항

✅ **13.1**: 상품 목록 조회 API (페이징, 검색, 필터링)  
✅ **13.2**: 새 상품 생성 API  
✅ **13.3**: 상품 수정/삭제 API  
✅ **13.4**: 일괄 처리 API  

모든 상품 관리 API가 성공적으로 구현되어 관리자가 효율적으로 상품을 관리할 수 있는 완전한 백엔드 시스템이 완성되었습니다.