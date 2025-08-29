# Generate Site API Usage

## Endpoint
`POST /api/generate-site`

## Authentication
Requires valid NextAuth session (user must be logged in)

## Request Body
```json
{
  "brief": "사이트 설명 (최소 10자)",
  "brandName": "브랜드명 (선택사항)",
  "styleKeywords": "스타일 키워드 (선택사항)"
}
```

## Response
### Success (200)
```json
{
  "success": true,
  "site": {
    "id": "site_id",
    "name": "생성된 사이트명",
    "slug": "unique-slug",
    "status": "DRAFT"
  }
}
```

### Error Responses
- `401`: 인증 필요
- `400`: 입력 데이터 오류
- `429`: 레이트 리밋 초과 (시간당 3회)
- `500`: 서버 오류

## Rate Limiting
- 사용자당 시간당 3회 생성 제한
- GenerationJob 테이블에서 추적

## Generated Data
API 호출 시 다음 데이터가 생성됩니다:
1. **Site**: 기본 사이트 정보
2. **Page**: 홈페이지 (path: "/")
3. **Section**: 5개 기본 섹션 (Hero, ProductGrid, CategoryGrid, Banner, Footer)
4. **Product**: 6개 이상의 시드 상품
5. **GenerationJob**: 생성 작업 기록

## Example Usage
```javascript
const response = await fetch('/api/generate-site', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
  },
  body: JSON.stringify({
    brief: '고급 패션 브랜드를 위한 온라인 쇼핑몰입니다. 세련되고 모던한 디자인으로 프리미엄 의류와 액세서리를 판매합니다.',
    brandName: 'LUXE Fashion',
    styleKeywords: '미니멀, 세련된, 고급스러운'
  })
})

const result = await response.json()
```