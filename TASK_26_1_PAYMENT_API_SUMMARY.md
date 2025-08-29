# Task 26.1 PG사 연동 API 구현 완료

## 구현된 결제 시스템

### 1. 결제 서비스 아키텍처
- **파일**: `src/lib/payment/payment-service.ts`
- **기능**: 
  - 멀티 PG사 지원 (Toss Payments, 아임포트)
  - 싱글톤 패턴으로 서비스 관리
  - 동적 제공자 선택 및 설정

### 2. Toss Payments 연동
- **파일**: `src/lib/payment/toss-payments.ts`
- **기능**:
  - 결제 생성, 승인, 취소
  - 웹훅 서명 검증
  - API 키 기반 인증
  - 결제 상태 실시간 조회

### 3. 아임포트 연동
- **파일**: `src/lib/payment/iamport.ts`
- **기능**:
  - 토큰 기반 인증 (자동 갱신)
  - 결제 검증 및 취소
  - 상태 매핑 (아임포트 → 표준)
  - REST API 통신

## API 엔드포인트

### 결제 초기화 API
- **엔드포인트**: `POST /api/sites/[siteId]/payments/initialize`
- **파일**: `src/app/api/sites/[siteId]/payments/initialize/route.ts`
- **기능**:
  - 주문 생성 및 검증
  - 상품 재고 확인
  - 결제 요청 생성
  - 클라이언트 설정 반환

#### 요청 형식
```typescript
{
  items: [
    { productId: string, quantity: number, price: number }
  ],
  customerInfo: {
    name: string,
    email: string,
    phone?: string
  },
  shippingAddress: {
    name: string,
    address: string,
    detailAddress: string,
    postalCode: string,
    phone: string
  },
  paymentMethod?: 'CARD' | 'TRANSFER' | 'VIRTUAL_ACCOUNT' | 'MOBILE_PHONE',
  provider?: 'toss' | 'iamport'
}
```

#### 응답 형식
```typescript
{
  success: true,
  orderId: string,
  amount: number,
  paymentKey?: string,
  clientConfig: {
    provider: string,
    clientKey: string,
    orderId: string,
    amount: number,
    orderName: string,
    customerName: string,
    customerEmail: string,
    successUrl: string,
    failUrl: string
  }
}
```

### 웹훅 처리 API
- **엔드포인트**: `POST /api/sites/[siteId]/payments/webhook`
- **파일**: `src/app/api/sites/[siteId]/payments/webhook/route.ts`
- **기능**:
  - 결제 완료/실패 알림 처리
  - 웹훅 서명 검증 (Toss Payments)
  - 주문 상태 업데이트
  - 재고 차감 처리

### 결제 확인 API
- **엔드포인트**: `GET /api/sites/[siteId]/payments/webhook`
- **기능**:
  - 클라이언트에서 결제 완료 확인
  - 결제 정보 검증
  - 최종 결제 상태 반환

### 결제 취소 API
- **엔드포인트**: `POST /api/sites/[siteId]/payments/[paymentId]/cancel`
- **파일**: `src/app/api/sites/[siteId]/payments/[paymentId]/cancel/route.ts`
- **기능**:
  - 전체/부분 결제 취소
  - 재고 복원 처리
  - 취소 내역 기록
  - 권한 검증

## 데이터베이스 스키마 업데이트

### Order 모델 개선
```prisma
model Order {
  id                     String      @id @default(cuid())
  siteId                 String
  customerEmail          String
  customerName           String
  customerPhone          String?
  shippingName           String
  shippingAddress        String
  shippingDetailAddress  String
  shippingPostalCode     String
  shippingPhone          String
  status                 OrderStatus @default(PENDING)
  totalAmount            Float
  paymentMethod          String
  paymentProvider        String      @default("toss")
  completedAt            DateTime?
  canceledAt             DateTime?
  createdAt              DateTime    @default(now())
  updatedAt              DateTime    @updatedAt
  site                   Site        @relation(fields: [siteId], references: [id], onDelete: Cascade)
  items                  OrderItem[]
  payment                Payment?
}
```

### Payment 모델 개선
```prisma
model Payment {
  id           String        @id @default(cuid())
  orderId      String        @unique
  paymentKey   String
  provider     String
  method       String
  amount       Float
  status       PaymentStatus @default(PENDING)
  requestedAt  DateTime
  approvedAt   DateTime?
  canceledAt   DateTime?
  cancelReason String?
  receiptUrl   String?
  createdAt    DateTime      @default(now())
  order        Order         @relation(fields: [orderId], references: [id], onDelete: Cascade)
  cancels      PaymentCancel[]
}
```

### PaymentCancel 모델 추가
```prisma
model PaymentCancel {
  id         String   @id @default(cuid())
  paymentId  String
  amount     Float
  reason     String
  canceledBy String
  canceledAt DateTime
  payment    Payment  @relation(fields: [paymentId], references: [id], onDelete: Cascade)
}
```

## 보안 및 검증

### 웹훅 보안
- **서명 검증**: HMAC-SHA256으로 웹훅 무결성 확인
- **IP 화이트리스트**: PG사 서버 IP만 허용 (설정 가능)
- **중복 처리 방지**: 동일 웹훅 중복 실행 방지

### 결제 검증
- **금액 검증**: 클라이언트-서버 간 금액 일치 확인
- **주문 ID 검증**: 주문 ID 위변조 방지
- **재고 검증**: 결제 시점 재고 재확인
- **사이트 권한**: 사이트 소유자/관리자만 접근

### 데이터 보호
- **민감 정보 암호화**: 결제 키 등 민감 정보 보호
- **로깅**: 결제 관련 모든 활동 로그 기록
- **에러 처리**: 상세 에러 정보 노출 방지

## 환경 변수 설정

### Toss Payments
```env
TOSS_CLIENT_KEY="test_ck_..."
TOSS_SECRET_KEY="test_sk_..."
TOSS_WEBHOOK_SECRET="your-webhook-secret"
```

### 아임포트
```env
IAMPORT_KEY="your-iamport-key"
IAMPORT_SECRET="your-iamport-secret"
IAMPORT_MERCHANT_ID="your-merchant-id"
```

## 결제 플로우

### 1. 결제 초기화
```mermaid
sequenceDiagram
    Client->>Server: POST /payments/initialize
    Server->>DB: 상품/재고 확인
    Server->>DB: 주문 생성
    Server->>PG: 결제 요청 생성
    Server->>Client: 클라이언트 설정 반환
```

### 2. 결제 진행
```mermaid
sequenceDiagram
    Client->>PG: 결제창 호출
    PG->>Client: 결제 진행
    PG->>Server: 웹훅 알림
    Server->>PG: 결제 검증
    Server->>DB: 주문/결제 상태 업데이트
    Server->>DB: 재고 차감
```

### 3. 결제 완료 확인
```mermaid
sequenceDiagram
    Client->>Server: GET /payments/webhook?paymentKey=...
    Server->>PG: 결제 상태 조회
    Server->>DB: 최종 상태 업데이트
    Server->>Client: 결제 결과 반환
```

## 에러 처리

### 결제 실패 시나리오
1. **재고 부족**: 결제 전 재고 재확인
2. **금액 불일치**: 서버-클라이언트 금액 검증
3. **네트워크 오류**: 재시도 로직 및 타임아웃 처리
4. **PG사 오류**: 대체 PG사 자동 전환 (설정 시)

### 복구 메커니즘
- **결제 상태 동기화**: 주기적 상태 확인 및 동기화
- **수동 확인**: 관리자 대시보드에서 수동 확인 기능
- **로그 추적**: 상세 로그로 문제 추적 가능

## 테스트 커버리지

### API 테스트
- **파일**: `src/test/api/payment-integration.test.ts`
- **커버리지**: 
  - 결제 초기화 (성공/실패 시나리오)
  - 웹훅 처리 (Toss/아임포트)
  - 결제 확인 및 검증
  - 결제 취소 (전체/부분)
  - 권한 및 보안 검증

### 테스트 시나리오
1. **정상 결제 플로우**: 초기화 → 결제 → 웹훅 → 완료
2. **재고 부족**: 결제 시 재고 부족 처리
3. **금액 불일치**: 위변조된 금액 검증
4. **권한 오류**: 비인증 사용자 접근 차단
5. **PG사 오류**: 외부 API 오류 처리

## 성능 최적화

### 비동기 처리
- **웹훅 처리**: 비동기로 빠른 응답
- **재고 업데이트**: 트랜잭션으로 원자성 보장
- **이메일 알림**: 백그라운드 처리

### 캐싱 전략
- **PG사 토큰**: 메모리 캐싱으로 API 호출 최소화
- **상품 정보**: 결제 시 상품 정보 캐싱
- **설정 정보**: 환경 설정 캐싱

## 모니터링 및 알림

### 결제 모니터링
- **실시간 알림**: 결제 실패 시 즉시 알림
- **대시보드**: 결제 현황 실시간 모니터링
- **리포트**: 일/월별 결제 통계

### 로그 관리
- **구조화된 로그**: JSON 형태로 구조화
- **민감 정보 마스킹**: 개인정보 보호
- **로그 레벨**: 환경별 로그 레벨 설정

## 향후 확장 계획

### 추가 PG사 지원
- **페이팔**: 해외 결제 지원
- **카카오페이**: 간편 결제 지원
- **네이버페이**: 추가 간편 결제

### 고급 기능
- **정기 결제**: 구독 서비스 지원
- **분할 결제**: 여러 결제 수단 조합
- **에스크로**: 안전 거래 서비스
- **포인트 결제**: 적립금 사용

## 완료된 요구사항

✅ **14.1**: Toss Payments SDK 설정 및 초기화  
✅ **14.1**: I'mport SDK 설정 및 초기화  
✅ **14.2**: /api/sites/[siteId]/payments/initialize POST 엔드포인트 구현  
✅ **14.2**: /api/sites/[siteId]/payments/webhook POST 엔드포인트 구현  
✅ **추가**: 결제 취소 API 구현  
✅ **추가**: 결제 확인 API 구현  

모든 PG사 연동 API가 성공적으로 구현되어 안전하고 확장 가능한 결제 시스템이 완성되었습니다.