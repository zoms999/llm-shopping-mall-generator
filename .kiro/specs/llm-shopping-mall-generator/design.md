# Design Document

## Overview

LLM 기반 쇼핑몰 자동 생성 시스템은 사용자의 간단한 입력을 받아 Google Gemini 2.0 Flash를 통해 완전한 쇼핑몰 웹사이트를 자동으로 생성하는 MVP 플랫폼입니다. Next.js App Router 기반으로 구축되며, PostgreSQL과 Prisma를 사용하여 데이터를 관리하고, NextAuth를 통해 사용자 인증을 처리합니다.

## Architecture

### System Architecture

```mermaid
graph TB
    User[사용자] --> NextJS[Next.js App Router]
    NextJS --> Auth[NextAuth]
    NextJS --> API[API Routes]
    API --> Gemini[Google Gemini 2.0 Flash]
    API --> DB[(PostgreSQL)]
    DB --> Prisma[Prisma ORM]
    NextJS --> Components[React Components]
    Components --> Renderer[Site Renderer]
```

### Technology Stack

- **Frontend**: Next.js 14+ (App Router), React, TypeScript, Tailwind CSS
- **Backend**: Next.js API Routes, NextAuth.js
- **Database**: PostgreSQL with Prisma ORM
- **AI Integration**: Google Gemini 2.0 Flash API
- **Authentication**: NextAuth.js with Credentials Provider
- **Validation**: Zod
- **Security**: bcryptjs for password hashing
- **State Management**: React useState/useReducer for conversation flow
- **UI Components**: shadcn/ui for modals and interactive elements
- **File Storage**: Next.js built-in file handling for images (favicon, OG images)
- **Payment Integration**: Toss Payments SDK, I'mport SDK
- **Email Service**: Nodemailer or similar for admin invitations and order notifications

### Conversational AI Architecture

```mermaid
graph TB
    User[사용자] --> ChatUI[대화형 UI]
    ChatUI --> ConversationState[대화 상태 관리]
    ConversationState --> AIQuestions[AI 질문 생성]
    ConversationState --> UserInput[사용자 입력 처리]
    UserInput --> KeywordChips[키워드 선택 칩]
    UserInput --> TextInput[텍스트 입력]
    ConversationState --> GenerationTrigger[생성 트리거]
    GenerationTrigger --> ProgressFeedback[진행 상황 피드백]
    ProgressFeedback --> GeminiAPI[Gemini API]
    GeminiAPI --> InChatPreview[대화창 내 미리보기]
    InChatPreview --> NextActions[다음 행동 선택]
```

#### Conversation Flow States

1. **ASKING_DESCRIPTION**: 사이트 설명 수집
2. **ASKING_BRAND**: 브랜드명 수집 (선택사항)
3. **SELECTING_KEYWORDS**: 스타일 키워드 선택
4. **GENERATING**: AI 생성 과정 (실시간 피드백)
5. **DONE**: 완료 및 다음 행동 선택

### Application Flow

1. **User Registration/Login**:

   - 사용자가 이메일/비밀번호(6자 이상)로 계정 생성
   - 중복 이메일 검증 및 적절한 오류 처리
   - 성공적인 로그인 시 대시보드로 자동 리디렉션

2. **Conversational Site Generation**:

   - 사용자가 '새 사이트 만들기' 선택 시 대화형 인터페이스 시작
   - q.shop AI가 단계별 질문 (사이트 설명, 브랜드명, 스타일 키워드)
   - 사용자는 텍스트 입력 또는 키워드 칩 선택으로 응답
   - 대화 상태 관리 (ASKING_DESCRIPTION → ASKING_BRAND → SELECTING_KEYWORDS → GENERATING → DONE)

3. **AI Processing with Real-time Feedback**:

   - 모든 정보 수집 완료 후 Gemini 2.0 Flash API 호출
   - 생성 과정을 시각적 피드백으로 표시 (로딩 바, 상태 메시지)
   - 스타일 가이드 생성, 대표 이미지 생성 등 단계별 진행 상황 표시
   - API 실패 시 오류 로깅 및 재시도 옵션 제공

4. **Data Storage**:

   - 생성된 설계를 데이터베이스에 저장 (Site, Page, Section, Product)
   - 고유한 slug 생성 및 초기 상태를 'draft'로 설정
   - 레이트 리밋 검증 (시간당 3회 제한) 및 GenerationJob 레코드 생성

5. **In-chat Preview and Navigation**:

   - 대화창 내에서 생성된 사이트 미리보기 표시
   - '다시 생성' 또는 '에디터로 이동' 등 다음 행동 선택 옵션 제공

6. **Site Rendering**:

   - 템플릿 컴포넌트를 통해 실제 쇼핑몰 페이지 렌더링
   - 섹션 순서에 따른 올바른 레이아웃 구성
   - 상품 정보 표시 (제목, 가격, 이미지 플레이스홀더)

7. **Site Management with Deletion**:

   - 사용자별 사이트 목록 표시 및 미리보기
   - 초안/게시 상태 토글 기능
   - 동일 입력으로 재생성 기능 제공
   - 확인 다이얼로그를 통한 안전한 사이트 삭제 기능

8. **Public Access Control**:
   - 게시된 사이트만 공개 URL로 접근 가능
   - 초안 상태 또는 존재하지 않는 사이트는 404 처리

## Components and Interfaces

### Core Components

#### 1. Authentication System

- **NextAuth Configuration**: JWT 기반 세션 관리
- **Credentials Provider**: 이메일/비밀번호 인증 (6자 이상 비밀번호 요구)
- **Password Security**: bcryptjs를 통한 해시 처리
- **Session Management**: 서버 사이드 세션 검증 및 대시보드 리디렉션
- **Duplicate Email Prevention**: 회원가입 시 중복 이메일 검증 및 적절한 오류 메시지

#### 2. Site Generation Engine

- **Input Validation**: Zod 스키마를 통한 사용자 입력 검증 (사이트 설명, 브랜드명, 스타일 키워드)
- **Gemini Integration**: Google Generative AI SDK 사용 (Gemini 2.0 Flash)
- **Prompt Engineering**: 구조화된 프롬프트 템플릿
- **Response Processing**: JSON 파싱 및 검증
- **Unique Slug Generation**: 각 사이트별 고유 식별자 생성
- **Generation Job Tracking**: 모든 생성 요청 추적 및 상태 관리

#### 3. Site Renderer System

- **Component Mapping**: 섹션 타입별 React 컴포넌트 매핑 (Hero, ProductGrid, CategoryGrid, Banner, Footer)
- **Dynamic Rendering**: 데이터베이스 구조를 기반으로 한 동적 페이지 생성
- **Responsive Design**: Tailwind CSS를 활용한 반응형 레이아웃
- **Section Ordering**: 섹션 순서에 따른 올바른 렌더링
- **Product Display**: 제목, 가격, 이미지 플레이스홀더 포함

#### 4. Management Dashboard

- **Site List**: 사용자별 생성된 사이트 목록 표시
- **Preview System**: 실시간 사이트 미리보기
- **Publishing Controls**: 초안/게시 상태 관리 및 토글
- **Regeneration**: 동일 입력으로 새 버전 생성 기능
- **Site Creation Form**: 사이트 설명, 브랜드명(선택), 스타일 키워드 입력
- **Site Deletion**: 확인 다이얼로그를 통한 안전한 사이트 삭제 기능
- **Confirmation Modal**: 삭제 작업에 대한 되돌릴 수 없음 경고 및 최종 확인

#### 5. Advanced Site Settings System

- **Site Information Manager**: 사이트 이름, 설명, 파비콘, OG 이미지 업로드 및 관리
- **Business Information Panel**: 사업자등록번호, 상호명, 주소, 통신판매업신고번호 입력 폼
- **Image Upload Handler**: 파비콘 및 OG 이미지 업로드, 리사이징, 최적화 처리
- **Meta Tag Generator**: 업로드된 이미지 기반 동적 메타 태그 생성
- **Footer Integration**: 사업자 정보의 푸터 섹션 자동 반영

#### 6. Admin Management System

- **User Role Management**: 사이트 소유자, 부관리자 역할 정의 및 권한 관리
- **Invitation System**: 이메일 기반 부관리자 초대 및 토큰 검증
- **Permission Control**: 기능별 세분화된 접근 권한 설정 (상품 관리, 주문 관리, 설정 변경 등)
- **Admin Dashboard**: 부관리자용 제한된 기능 대시보드
- **Audit Trail**: 관리자 활동 로그 및 변경 이력 추적

#### 7. Address Management System

- **Address CRUD**: 출고지/반품지 주소 등록, 수정, 삭제 기능
- **Address Validation**: 우편번호 API 연동을 통한 주소 검증
- **Default Address Setting**: 기본 출고지/반품지 설정 및 관리
- **Address Type Classification**: 주소 유형별 분류 및 용도 관리
- **Order Integration**: 주문 처리 시 설정된 주소 자동 적용

#### 8. Product Management System

- **Product CRUD Interface**: 상품 생성, 조회, 수정, 삭제 관리 인터페이스
- **Bulk Operations**: 다중 상품 선택 및 일괄 처리 기능
- **Category Management**: 상품 카테고리 생성 및 계층 구조 관리
- **Image Management**: 상품 이미지 업로드, 편집, 최적화 처리
- **Inventory Tracking**: 재고 수량 관리 및 알림 시스템
- **Product Search & Filter**: 관리자용 상품 검색 및 필터링 기능

#### 9. Payment Integration System

- **PG Gateway Integration**: Toss Payments, I'mport 등 국내 주요 PG사 연동
- **Payment Method Support**: 신용카드, 계좌이체, 간편결제 등 다양한 결제 수단
- **Payment Security**: PCI DSS 준수 및 결제 정보 암호화
- **Payment Webhook Handler**: 결제 완료/실패 콜백 처리
- **Refund Management**: 환불 처리 및 부분 환불 지원

#### 10. Order Management System

- **Order Dashboard**: 주문 현황 대시보드 및 통계 표시
- **Order Detail View**: 주문 상세 정보 조회 및 편집
- **Status Management**: 주문 상태 변경 및 고객 알림 발송
- **Shipping Integration**: 택배사 연동 및 송장 번호 관리
- **Order Search & Filter**: 주문 검색, 필터링, 정렬 기능
- **Export Functionality**: 주문 데이터 엑셀 내보내기

#### 11. Conversational AI Interface

- **Chat Container**: 대화 메시지 목록을 감싸는 전체 레이아웃 컴포넌트
- **Message Components**: AI 메시지와 사용자 메시지를 구분하여 렌더링 (아바타, 말풍선 스타일)
- **User Input System**: 텍스트 입력 필드와 키워드 선택 칩을 포함한 입력 컴포넌트
- **Keyword Selector**: 스타일 키워드(컬러, 화풍, 무드)를 선택할 수 있는 칩 그룹
- **Conversation State Management**: 대화 단계별 상태 관리 및 UI 분기 처리
- **Real-time Feedback**: 사이트 생성 과정의 시각적 피드백 (로딩 바, 상태 메시지)
- **In-chat Preview**: 대화창 내에서 생성된 사이트 미리보기 및 다음 행동 선택

#### 12. Rate Limiting & Monitoring System

- **Request Throttling**: 사용자별 시간당 3회 사이트 생성 제한
- **Generation Job Logging**: 모든 생성 요청 및 결과 추적
- **Error Recovery**: API 실패 시 재시도 옵션 제공
- **System Health Monitoring**: 데이터베이스 연결 및 API 상태 모니터링

###

API Interfaces

#### Authentication APIs

- `POST /api/auth/register`: 사용자 회원가입 (이메일 중복 검증, 비밀번호 6자 이상)
- `POST /api/auth/[...nextauth]`: NextAuth 인증 처리 (로그인/로그아웃)

#### Site Management APIs

- `POST /api/generate-site`: 새 사이트 생성 (레이트 리밋 적용, GenerationJob 생성)
- `POST /api/regenerate/[siteId]`: 기존 사이트 재생성 (동일 입력으로 새 버전)
- `PATCH /api/sites/[siteId]/publish`: 사이트 게시 상태 변경 (draft ↔ published)
- `DELETE /api/sites/[siteId]`: 사이트 및 연관 데이터 영구 삭제 (소유권 검증 포함)

#### Advanced Site Settings APIs

- `PATCH /api/sites/[siteId]/settings`: 사이트 기본 정보 업데이트 (이름, 설명)
- `POST /api/sites/[siteId]/upload/favicon`: 파비콘 이미지 업로드 및 처리
- `POST /api/sites/[siteId]/upload/og-image`: OG 태그용 대표 이미지 업로드
- `PATCH /api/sites/[siteId]/business-info`: 사업자 정보 업데이트

#### Admin Management APIs

- `POST /api/sites/[siteId]/admins/invite`: 부관리자 초대 이메일 발송
- `POST /api/admin-invitations/[token]/accept`: 초대 수락 및 부관리자 등록
- `PATCH /api/sites/[siteId]/admins/[adminId]/permissions`: 관리자 권한 변경
- `DELETE /api/sites/[siteId]/admins/[adminId]`: 부관리자 제거

#### Address Management APIs

- `GET /api/sites/[siteId]/addresses`: 등록된 주소 목록 조회
- `POST /api/sites/[siteId]/addresses`: 새 주소 등록
- `PATCH /api/sites/[siteId]/addresses/[addressId]`: 주소 정보 수정
- `DELETE /api/sites/[siteId]/addresses/[addressId]`: 주소 삭제
- `PATCH /api/sites/[siteId]/addresses/[addressId]/set-default`: 기본 주소 설정

#### Product Management APIs

- `GET /api/sites/[siteId]/products`: 상품 목록 조회 (페이징, 검색, 필터링)
- `POST /api/sites/[siteId]/products`: 새 상품 생성
- `PATCH /api/sites/[siteId]/products/[productId]`: 상품 정보 수정
- `DELETE /api/sites/[siteId]/products/[productId]`: 상품 삭제
- `POST /api/sites/[siteId]/products/bulk`: 상품 일괄 처리

#### Payment APIs

- `POST /api/sites/[siteId]/payments/initialize`: 결제 초기화 및 PG사 연동
- `POST /api/sites/[siteId]/payments/webhook`: 결제 완료/실패 콜백 처리
- `POST /api/sites/[siteId]/payments/[paymentId]/refund`: 환불 처리

#### Order Management APIs

- `GET /api/sites/[siteId]/orders`: 주문 목록 조회 (페이징, 검색, 필터링)
- `GET /api/sites/[siteId]/orders/[orderId]`: 주문 상세 정보 조회
- `PATCH /api/sites/[siteId]/orders/[orderId]/status`: 주문 상태 변경
- `POST /api/sites/[siteId]/orders/[orderId]/shipping`: 배송 정보 등록
- `GET /api/sites/[siteId]/orders/export`: 주문 데이터 엑셀 내보내기

#### Public Site APIs

- `GET /site/[slug]`: 공개된 사이트 렌더링 (404 처리 포함)

## Data Models

### Database Schema

#### User Model

```typescript
{
  id: string (cuid)
  email: string (unique)
  passwordHash: string
  createdAt: DateTime
  sites: Site[]
}
```

#### Site Model

```typescript
{
  id: string (cuid)
  ownerId: string
  name: string
  slug: string (unique)
  brief: string
  theme: Json // {colors, tone, mood}
  status: "draft" | "published"
  pages: Page[] // onDelete: Cascade
  products: Product[] // onDelete: Cascade
  jobs: GenerationJob[] // onDelete: Cascade
  createdAt: DateTime
}
```

#### Page Model

```typescript
{
  id: string (cuid)
  siteId: string
  path: string // "/" for MVP
  title: string
  sections: Section[] // onDelete: Cascade
  order: number
}
```

#### Section Model

```typescript
{
  id: string(cuid);
  pageId: string;
  type: "Hero" | "ProductGrid" | "CategoryGrid" | "Banner" | "Footer";
  order: number;
  data: Json; // 섹션별 속성 데이터
}
```

#### Product Model

```typescript
{
  id: string (cuid)
  siteId: string
  title: string
  price: number
  imageUrl?: string
  category?: string
  tags: string[]
  createdAt: DateTime
}
```

#### GenerationJob Model

```typescript
{
  id: string (cuid)
  siteId: string
  status: "pending" | "success" | "failed"
  prompt: string
  output?: Json
  createdAt: DateTime
}
```

#### SiteSettings Model

```typescript
{
  id: string (cuid)
  siteId: string
  faviconUrl?: string
  ogImageUrl?: string
  businessInfo?: Json // {businessNumber, companyName, address, ecommerceNumber}
  createdAt: DateTime
  updatedAt: DateTime
}
```

#### SiteAdmin Model

```typescript
{
  id: string (cuid)
  siteId: string
  userId: string
  role: "owner" | "admin"
  permissions: Json // {canManageProducts, canManageOrders, canManageSettings}
  invitedBy?: string
  createdAt: DateTime
}
```

#### Address Model

```typescript
{
  id: string(cuid);
  siteId: string;
  type: "shipping" | "return";
  name: string;
  address: string;
  detailAddress: string;
  postalCode: string;
  phone: string;
  isDefault: boolean;
  createdAt: DateTime;
}
```

#### Order Model

```typescript
{
  id: string (cuid)
  siteId: string
  orderNumber: string
  customerEmail: string
  customerName: string
  customerPhone: string
  shippingAddress: Json
  status: "pending" | "paid" | "preparing" | "shipped" | "delivered" | "cancelled"
  totalAmount: number
  paymentMethod: string
  paymentId?: string
  items: OrderItem[]
  createdAt: DateTime
  updatedAt: DateTime
}
```

#### OrderItem Model

```typescript
{
  id: string(cuid);
  orderId: string;
  productId: string;
  quantity: number;
  price: number;
  productSnapshot: Json; // 주문 시점의 상품 정보 스냅샷
}
```

#### Payment Model

```typescript
{
  id: string (cuid)
  orderId: string
  pgProvider: "toss" | "iamport"
  pgTransactionId: string
  amount: number
  status: "pending" | "completed" | "failed" | "cancelled" | "refunded"
  paidAt?: DateTime
  refundedAt?: DateTime
  createdAt: DateTime
}
```

#### AdminInvitation Model

```typescript
{
  id: string (cuid)
  siteId: string
  email: string
  token: string
  permissions: Json
  invitedBy: string
  expiresAt: DateTime
  acceptedAt?: DateTime
  createdAt: DateTime
}
```

### Gemini Response Schema

```typescript
interface GeminiResponse {
  site: {
    name: string;
    theme: {
      colors: string[];
      tone: string;
      mood: string[];
    };
  };
  page: {
    title: string;
    sections: Array<{
      type: "Hero" | "ProductGrid" | "CategoryGrid" | "Banner" | "Footer";
      data: Record<string, any>;
    }>;
  };
  seedProducts: Array<{
    title: string;
    price: number;
    category: string;
    imageUrl?: string;
  }>;
}
```

## Error Handling

### API Error Responses

- **400 Bad Request**: 잘못된 입력 데이터
- **401 Unauthorized**: 인증 실패
- **403 Forbidden**: 권한 없는 사이트 삭제 시도
- **404 Not Found**: 존재하지 않는 사이트 접근
- **409 Conflict**: 중복 이메일 등
- **429 Too Many Requests**: 레이트 리밋 초과
- **500 Internal Server Error**: 서버 오류

### Error Recovery Strategies

- **Gemini API Failures**: 재시도 로직 및 사용자 알림, GenerationJob 상태 업데이트
- **Database Connection Issues**: 연결 풀 관리 및 재연결, 적절한 오류 처리
- **JSON Parsing Errors**: 스키마 검증 및 기본값 제공
- **Rate Limiting**: 사용자별 시간당 3회 제한 및 제한 메시지 표시
- **Authentication Failures**: 명확한 "인증 실패" 메시지 및 재로그인 유도
- **Site Access Control**: 초안 상태 사이트 접근 시 404 처리
- **Site Deletion Failures**: 트랜잭션 롤백 및 사용자 알림, 소유권 검증 실패 시 403 오류
- **Conversation State Errors**: 대화 상태 복구 및 이전 단계로 되돌리기 옵션
- **File Upload Failures**: 이미지 업로드 실패 시 재시도 및 대체 이미지 제공
- **Payment Processing Errors**: PG사 오류 시 대체 결제 수단 제안 및 재시도 옵션
- **Permission Denied**: 부관리자 권한 부족 시 명확한 권한 오류 메시지
- **Email Delivery Failures**: 초대 이메일 발송 실패 시 재발송 옵션 제공
- **Address Validation Errors**: 잘못된 주소 입력 시 우편번호 API 기반 주소 검색 제안
- **Order Processing Failures**: 주문 처리 중 오류 발생 시 트랜잭션 롤백 및 고객 알림
- **Inventory Management Errors**: 재고 부족 시 자동 알림 및 상품 상태 업데이트

## Testing Strategy

### Unit Testing

- **API Routes**: 각 엔드포인트의 입력/출력 검증
- **Utility Functions**: 데이터 변환 및 검증 로직
- **Component Logic**: React 컴포넌트의 렌더링 로직
- **Permission Logic**: 사용자 권한 검증 로직
- **Payment Processing**: 결제 처리 및 검증 로직

### Integration Testing

- **Database Operations**: Prisma 쿼리 및 트랜잭션
- **Authentication Flow**: NextAuth 인증 프로세스
- **Gemini Integration**: AI API 호출 및 응답 처리
- **Payment Gateway Integration**: PG사 연동 및 콜백 처리
- **Email Service Integration**: 초대 이메일 발송 및 알림

### End-to-End Testing

- **User Journey**: 회원가입부터 사이트 생성까지 전체 플로우
- **Conversational Flow**: 대화형 사이트 생성 전체 과정 테스트
- **Site Deletion Flow**: 확인 다이얼로그부터 완전 삭제까지 전체 과정
- **Site Rendering**: 생성된 사이트의 정상 렌더링 확인
- **Error Scenarios**: 실패 케이스 및 오류 처리
- **Admin Management Flow**: 부관리자 초대부터 권한 관리까지 전체 과정
- **E-commerce Flow**: 상품 등록부터 주문 완료까지 전체 구매 과정
- **Order Management Flow**: 주문 접수부터 배송 완료까지 관리 과정

### Performance Testing

- **API Response Time**: 각 엔드포인트의 응답 시간 측정
- **Database Query Optimization**: 쿼리 성능 최적화
- **Concurrent User Load**: 동시 사용자 처리 능력
- **File Upload Performance**: 이미지 업로드 및 처리 성능
- **Payment Processing Load**: 동시 결제 처리 성능

## Security Considerations

### Authentication Security

- **Password Requirements**: 6자 이상 비밀번호 강제
- **Password Hashing**: bcryptjs를 통한 안전한 비밀번호 저장
- **Session Management**: JWT 토큰 기반 세션 관리
- **CSRF Protection**: NextAuth 내장 CSRF 보호
- **Duplicate Account Prevention**: 이메일 중복 검증
- **Role-based Access Control**: 사이트 소유자와 부관리자 권한 분리
- **Invitation Token Security**: 시간 제한 및 일회용 초대 토큰

### API Security

- **Input Validation**: Zod 스키마를 통한 엄격한 입력 검증
- **Rate Limiting**: 사용자별 시간당 3회 사이트 생성 제한
- **Authentication Middleware**: 보호된 API 엔드포인트 접근 제어
- **Environment Variables**: 민감한 정보의 환경 변수 관리 및 검증
- **Permission Validation**: API 호출 시 사용자 권한 검증
- **File Upload Security**: 이미지 파일 타입 및 크기 제한

### Data Protection

- **SQL Injection Prevention**: Prisma ORM을 통한 안전한 쿼리
- **XSS Protection**: React의 기본 XSS 보호 활용
- **Data Sanitization**: 사용자 입력 데이터 정제
- **Access Control**: 사용자별 사이트 소유권 검증
- **Payment Data Security**: PCI DSS 준수 및 결제 정보 암호화
- **Personal Information Protection**: 고객 개인정보 암호화 저장

### System Reliability

- **Environment Validation**: 필수 환경 변수 누락 시 시작 거부
- **Graceful Error Handling**: 시스템 오류 시 적절한 사용자 피드백
- **Database Migration Safety**: Prisma를 통한 안전한 스키마 변경
- **Transaction Integrity**: 주문 및 결제 처리 시 데이터 일관성 보장
- **Audit Logging**: 관리자 활동 및 중요 작업 로그 기록
