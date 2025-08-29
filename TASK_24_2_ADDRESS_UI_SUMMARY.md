# Task 24.2 주소 관리 UI 컴포넌트 구현 완료

## 구현된 기능

### 1. 주소 목록 표시 컴포넌트 (출고지/반품지 구분)
- **파일**: `src/components/settings/AddressTab.tsx`
- **기능**:
  - 출고지와 반품지 주소를 구분하여 표시
  - 각 주소 카드에 주소명, 전체 주소, 전화번호 표시
  - 기본 주소 배지 표시
  - 빈 상태 메시지 (주소가 없을 때)
  - 로딩 상태 스켈레톤 UI

### 2. 새 주소 추가 폼 (주소 검색 API 연동)
- **파일**: `src/components/settings/AddressForm.tsx`
- **기능**:
  - 주소 타입 선택 (출고지/반품지)
  - 주소명, 상세주소, 우편번호, 전화번호 입력
  - 주소 검색 다이얼로그 연동
  - 폼 유효성 검사 (필수 필드, 형식 검증)
  - 기본 주소 설정 체크박스

### 3. 주소 검색 API 연동
- **파일**: `src/components/settings/AddressSearchDialog.tsx`
- **API**: `src/app/api/address/search/route.ts`
- **기능**:
  - 키워드 기반 주소 검색
  - 도로명 주소 우선 표시
  - 검색 결과 목록 표시
  - 주소 선택 시 폼에 자동 입력
  - 빈 검색 결과 안내

### 4. 기본 주소 설정 토글
- **API**: `src/app/api/sites/[siteId]/addresses/[addressId]/set-default/route.ts`
- **기능**:
  - 주소 카드에서 "기본 설정" 버튼
  - 기본 주소 변경 시 기존 기본 주소 해제
  - 트랜잭션으로 안전한 기본 주소 변경

### 5. 주소 수정/삭제 기능
- **수정**: `src/app/api/sites/[siteId]/addresses/[addressId]/route.ts` (PATCH)
- **삭제**: `src/app/api/sites/[siteId]/addresses/[addressId]/route.ts` (DELETE)
- **삭제 확인**: `src/components/settings/DeleteAddressDialog.tsx`
- **기능**:
  - 주소 카드에서 편집/삭제 버튼
  - 삭제 전 확인 다이얼로그
  - 기본 주소 삭제 시 경고 메시지

## API 엔드포인트

### 주소 관리 API
- `GET /api/sites/[siteId]/addresses` - 주소 목록 조회
- `POST /api/sites/[siteId]/addresses` - 새 주소 추가
- `PATCH /api/sites/[siteId]/addresses/[addressId]` - 주소 수정
- `DELETE /api/sites/[siteId]/addresses/[addressId]` - 주소 삭제
- `PATCH /api/sites/[siteId]/addresses/[addressId]/set-default` - 기본 주소 설정

### 주소 검색 API
- `GET /api/address/search?q={query}` - 주소 검색
  - 현재는 모의 데이터 제공
  - 실제 환경에서는 카카오/네이버 지도 API 연동 가능

## 데이터 검증

### 주소 폼 검증 규칙
- **주소명**: 필수 입력
- **주소**: 필수 입력 (검색을 통해 선택)
- **상세주소**: 필수 입력
- **우편번호**: 필수, 5자리 숫자 형식
- **전화번호**: 필수, `010-1234-5678` 형식

### 비즈니스 로직
- 같은 타입(출고지/반품지)에서는 하나의 기본 주소만 허용
- 기본 주소 변경 시 기존 기본 주소 자동 해제
- 주소 삭제 시 연관된 주문 데이터는 유지

## 사용자 경험 (UX)

### 직관적인 인터페이스
- 출고지/반품지 구분으로 명확한 분류
- 기본 주소 배지로 시각적 구분
- 아이콘을 활용한 직관적인 버튼

### 편리한 주소 입력
- 주소 검색 기능으로 정확한 주소 입력
- 자동 완성으로 입력 편의성 향상
- 실시간 폼 검증으로 오류 방지

### 안전한 삭제 프로세스
- 삭제 전 확인 다이얼로그
- 기본 주소 삭제 시 추가 경고
- 삭제 불가능한 상황 안내

## 테스트 커버리지

### API 테스트
- **파일**: `src/test/api/address-management.test.ts`
- **커버리지**: 주소 CRUD 작업, 권한 검증, 기본 주소 설정
- **파일**: `src/test/api/address-search.test.ts`
- **커버리지**: 주소 검색, 쿼리 검증, 결과 필터링

### 컴포넌트 테스트
- **파일**: `src/test/components/AddressManagement.test.tsx`
- **커버리지**: UI 렌더링, 사용자 상호작용, 폼 검증

## 설치된 의존성

```bash
npm install lucide-react @radix-ui/react-slot @radix-ui/react-label @radix-ui/react-select @radix-ui/react-checkbox @radix-ui/react-dialog @radix-ui/react-alert-dialog class-variance-authority clsx tailwind-merge
```

## 향후 개선 사항

### 실제 주소 검색 API 연동
```typescript
// 카카오 주소 검색 API 예시
const KAKAO_API_KEY = process.env.KAKAO_REST_API_KEY;
const response = await fetch(
  `https://dapi.kakao.com/v2/local/search/address.json?query=${query}`,
  {
    headers: { 'Authorization': `KakaoAK ${KAKAO_API_KEY}` }
  }
);
```

### 주소 유효성 검증 강화
- 실제 우편번호 검증
- 주소 형식 표준화
- 중복 주소 방지

### 배송비 계산 연동
- 주소별 배송비 설정
- 지역별 배송 가능 여부 확인
- 배송 소요 시간 안내

## 완료된 요구사항

✅ **12.1**: 주소 목록 표시 컴포넌트 (출고지/반품지 구분)  
✅ **12.2**: 새 주소 추가 폼 (주소 검색 API 연동)  
✅ **12.3**: 기본 주소 설정 토글  
✅ **12.4**: 주소 수정/삭제 기능  

모든 주소 관리 UI 컴포넌트가 성공적으로 구현되었습니다.