# Implementation Plan

- [x] 1. 프로젝트 초기 설정 및 의존성 설치

  - Next.js 14+ 프로젝트 생성 (App Router 사용)
  - 필요한 패키지 설치: prisma, @prisma/client, next-auth, bcryptjs, zod, @google/generative-ai, tailwindcss
  - TypeScript 설정 및 기본 폴더 구조 생성
  - _Requirements: 6.3, 6.4_

- [x] 2. 데이터베이스 스키마 및 Prisma 설정

  - Prisma 스키마 파일 생성 (User, Site, Page, Section, Product, GenerationJob 모델)
  - PostgreSQL 데이터베이스 연결 설정
  - Prisma 클라이언트 초기화 및 마이그레이션 실행
  - _Requirements: 1.1, 2.2, 3.1, 6.2_

- [x] 3. NextAuth 인증 시스템 구현

  - NextAuth 설정 파일 생성 (/api/auth/[...nextauth]/route.ts)
  - Credentials Provider 구성 및 사용자 인증 로직 구현
  - 비밀번호 해시 처리 (bcryptjs) 및 세션 관리
  - _Requirements: 1.1, 1.3, 1.4_

- [x] 4. 사용자 회원가입 API 구현

  - 회원가입 API 엔드포인트 생성 (/api/auth/register/route.ts)
  - Zod 스키마를 통한 입력 검증 (이메일, 비밀번호)
  - 중복 이메일 체크 및 오류 처리
  - _Requirements: 1.1, 1.2_

- [x] 5. 로그인/회원가입 UI 컴포넌트 구현

  - 로그인 페이지 (/login) 및 회원가입 페이지 (/register) 생성
  - 폼 검증 및 사용자 피드백 UI 구현
  - NextAuth 세션 상태 관리 및 리디렉션 로직
  - _Requirements: 1.3, 1.4_

- [x] 6. Gemini AI 통합 및 사이트 생성 API 구현

  - Google Generative AI SDK 설정 및 Gemini 2.0 Flash 모델 연결
  - 구조화된 프롬프트 템플릿 작성 (사이트 설명, 브랜드명, 스타일 키워드 기반)
  - JSON 응답 스키마 검증 및 파싱 로직 구현
  - _Requirements: 2.1, 2.2_

- [x] 7. 사이트 생성 API 엔드포인트 구현

  - /api/generate-site 라우트 생성
  - 사용자 인증 확인 및 입력 데이터 검증
  - Gemini API 호출 및 응답 처리
  - 생성된 데이터를 데이터베이스에 저장 (Site, Page, Section, Product 생성)
  - _Requirements: 2.1, 2.2, 2.3, 2.4_

- [x] 8. 사이트 렌더링 컴포넌트 시스템 구현

- [x] 8.1 기본 섹션 컴포넌트 생성

  - Hero 섹션 컴포넌트 (헤드라인, 서브텍스트, CTA 버튼)
  - ProductGrid 섹션 컴포넌트 (상품 목록 그리드)
  - Banner 섹션 컴포넌트 (프로모션 배너)
  - Footer 섹션 컴포넌트 (기본 푸터)
  - _Requirements: 4.3_

- [x] 8.2 SiteRenderer 컴포넌트 구현

  - 섹션 타입별 컴포넌트 매핑 시스템
  - 동적 섹션 렌더링 로직
  - 섹션 순서 정렬 및 props 전달
  - _Requirements: 4.3_

- [x] 9. 공개 사이트 페이지 구현

  - /site/[slug]/page.tsx 동적 라우트 생성
  - 데이터베이스에서 사이트 데이터 조회 (Prisma 쿼리)
  - SiteRenderer를 통한 사이트 렌더링
  - 404 처리 (존재하지 않는 사이트)
  - _Requirements: 4.1, 4.2, 4.3, 4.4_

- [ ] 10. 대시보드 UI 구현
- [x] 10.1 대시보드 메인 페이지 생성

  - /dashboard 페이지 생성 및 사용자 인증 확인
  - 사용자별 사이트 목록 조회 및 표시
  - "새 사이트 만들기" 버튼 및 사이트 카드 UI
  - _Requirements: 3.1, 3.2_

- [x] 10.2 사이트 생성 폼 구현

  - 사이트 생성 폼 컴포넌트 (사이트 설명, 브랜드명, 스타일 키워드)
  - 폼 검증 및 제출 처리
  - 로딩 상태 및 성공/실패 피드백
  - _Requirements: 2.1, 2.3_

- [-] 11. 사이트 관리 기능 구현

- [x] 11.1 사이트 게시 기능 구현

  - 사이트 상태 변경 API (/api/sites/[siteId]/publish)
  - 게시/비공개 토글 UI 컴포넌트
  - 상태 변경 후 UI 업데이트
  - _Requirements: 3.3_

- [x] 11.2 사이트 재생성 기능 구현

  - 재생성 API 엔드포인트 (/api/regenerate/[siteId])
  - 기존 입력 데이터로 새 버전 생성
  - 재생성 버튼 UI 및 확인 다이얼로그
  - _Requirements: 3.4_

- [x] 12. 레이트 리밋 및 보안 강화

  - 사용자별 시간당 사이트 생성 제한 (3회) 구현
  - API 엔드포인트 보안 검증 강화
  - 환경 변수 검증 및 오류 처리
  - _Requirements: 5.1, 5.3, 6.3_

- [x] 13. 오류 처리 및 사용자 경험 개선

  - 전역 오류 처리 컴포넌트 구현
  - API 오류에 대한 사용자 친화적 메시지
  - 로딩 상태 및 스켈레톤 UI 추가
  - _Requirements: 2.4, 5.2, 5.4_

- [x] 14. 테스트 코드 작성

- [x] 14.1 API 엔드포인트 단위 테스트

  - 회원가입/로그인 API 테스트
  - 사이트 생성 API 테스트
  - 사이트 관리 API 테스트
  - _Requirements: 1.1, 1.2, 1.3, 1.4, 2.1, 2.2, 2.3, 2.4_

- [x] 14.2 컴포넌트 렌더링 테스트

  - 섹션 컴포넌트 렌더링 테스트
  - SiteRenderer 동작 테스트
  - 폼 컴포넌트 상호작용 테스트
  - _Requirements: 4.3, 4.4_

- [x] 15. 환경 설정 및 배포 준비

  - 환경 변수 설정 (.env.local, .env.example)
  - 프로덕션 빌드 최적화
  - 데이터베이스 마이그레이션 스크립트 정리
  - _Requirements: 6.3, 6.4_

- [x] 16. 사이트 삭제 기능 구현

- [x] 16.1 사이트 삭제 API 엔드포인트 생성

  - /api/sites/[siteId] DELETE 메소드 핸들러 구현
  - 사용자 인증 및 사이트 소유권 확인 로직 추가
  - Prisma transaction을 사용하여 Site 및 연관된 데이터 일괄 삭제 처리
  - onDelete: Cascade 설정으로 연관 데이터 자동 삭제 검토
  - _Requirements: 7.2, 7.4_

- [x] 16.2 대시보드 UI에 삭제 기능 연동

  - 각 사이트 카드에 '삭제' 아이콘 버튼 추가
  - shadcn/ui AlertDialog를 활용한 확인 모달 컴포넌트 구현
  - 모달에서 '확인' 시 삭제 API 호출 및 로딩 상태 관리
  - 삭제 성공 시 사이트 목록에서 즉시 제거 (캐시 업데이트)
  - _Requirements: 7.1, 7.3_

- [x] 17. 대화형 AI 사이트 생성 UI/UX 구현

- [x] 17.1 대화형 UI 컴포넌트 설계 및 구현

  - ChatContainer: 대화 메시지 목록을 감싸는 전체 레이아웃 컴포넌트
  - ChatMessage: AI 메시지와 사용자 메시지를 구분하여 렌더링하는 컴포넌트 (아바타, 말풍선 스타일)
  - UserInput: 사용자 입력을 받는 컴포넌트 (텍스트 필드, 전송 버튼)
  - KeywordSelector: 스타일 키워드 선택 칩 그룹 컴포넌트
  - _Requirements: 8.1, 8.2_

- [x] 17.2 대화 흐름 상태 관리 로직 구현

  - useState/useReducer를 사용하여 대화 상태 관리
  - 대화 단계 정의 (ASKING_DESCRIPTION, ASKING_BRAND, SELECTING_KEYWORDS, GENERATING, DONE)
  - 상태에 따른 UI 분기 처리 및 대화 히스토리 관리
  - 사용자 입력과 AI 응답을 포함한 전체 대화 상태 관리
  - _Requirements: 8.2_

- [x] 17.3 사이트 생성 프로세스 실시간 피드백 구현

  - 기존 /api/generate-site API와 연동하여 생성 과정 시뮬레이션
  - 로딩 상태, 진행률, 성공/실패 여부를 대화창에 실시간 피드백
  - 스타일 가이드 생성, 대표 이미지 생성 등 단계별 상태 메시지 표시
  - 생성 완료 후 대화창 내 미리보기 표시
  - _Requirements: 8.3, 8.4_

- [x] 17.4 기존 사이트 생성 페이지 교체

  - /dashboard/create 페이지의 기존 폼을 대화형 UI로 교체
  - 대화 완료 후 결과 데이터를 받아 대시보드로 이동 또는 상세 페이지 안내
  - '다시 생성' 또는 '에디터로 이동' 등 다음 행동 선택 옵션 구현
  - _Requirements: 8.1, 8.4_

- [x] 18. 기존 기능 개선 및 리팩토링

- [x] 18.1 데이터베이스 스키마 업데이트

  - Prisma 스키마의 relation에 onDelete: Cascade 옵션 추가
  - 사이트 삭제 시 연관 데이터 자동 삭제를 위한 마이그레이션 실행
  - 스키마 변경 사항 검증 및 테스트
  - _Requirements: 7.2_

- [x] 18.2 테스트 코드 업데이트

  - 사이트 삭제 API에 대한 단위/통합 테스트 코드 작성
  - 대화형 UI의 상태 변화 및 상호작용에 대한 컴포넌트 테스트 추가
  - 권한 검증 및 오류 처리 시나리오 테스트
  - _Requirements: 7.4, 8.2_

## Phase 2: Advanced Admin Dashboard Features

- [x] 19. 데이터베이스 스키마 확장

- [x] 19.1 새로운 모델 추가

  - SiteSettings 모델 생성 (파비콘, OG 이미지, 사업자 정보)
  - SiteAdmin 모델 생성 (관리자 권한 관리)
  - Address 모델 생성 (출고지/반품지 주소)
  - AdminInvitation 모델 생성 (관리자 초대 토큰)
  - _Requirements: 9.2, 10.2, 11.2, 12.2_

- [x] 19.2 이커머스 관련 모델 추가

  - Order 모델 생성 (주문 정보)
  - OrderItem 모델 생성 (주문 상품 정보)
  - Payment 모델 생성 (결제 정보)
  - Product 모델 확장 (재고 관리 필드 추가)
  - _Requirements: 13.3, 14.2, 15.2_

- [x] 20. 사이트 설정 관리 기능 구현






- [x] 20.1 사이트 기본 정보 관리 API

  - /api/sites/[siteId]/settings PATCH 엔드포인트 구현
  - 사이트 이름, 설명 수정 기능
  - Zod 스키마를 통한 입력 검증
  - 소유권 검증 및 권한 확인
  - _Requirements: 9.1, 9.2_

- [x] 20.2 이미지 업로드 처리 시스템

  - /api/sites/[siteId]/upload/favicon POST 엔드포인트 구현
  - /api/sites/[siteId]/upload/og-image POST 엔드포인트 구현
  - 이미지 파일 검증 (타입, 크기 제한)
  - 이미지 리사이징 및 최적화 처리
  - 파일 저장 및 URL 생성
  - _Requirements: 9.3, 9.4_

- [x] 20.3 사업자 정보 관리 API

  - /api/sites/[siteId]/business-info PATCH 엔드포인트 구현
  - 사업자등록번호, 상호명, 주소, 통신판매업신고번호 입력 처리
  - 사업자 정보 검증 로직 구현
  - 푸터 섹션 자동 업데이트 로직
  - _Requirements: 10.1, 10.2, 10.3_

- [x] 21. 사이트 설정 UI 컴포넌트 구현

- [x] 21.1 설정 페이지 레이아웃 구성

  - /dashboard/sites/[siteId]/settings 페이지 생성
  - 탭 기반 설정 인터페이스 (기본 정보, 사업자 정보, 관리자, 주소)
  - 설정 변경 시 실시간 미리보기 기능
  - _Requirements: 9.1, 10.1_

- [x] 21.2 이미지 업로드 컴포넌트

  - 드래그앤드롭 이미지 업로드 컴포넌트
  - 이미지 미리보기 및 크롭 기능
  - 업로드 진행률 표시
  - 오류 처리 및 재시도 기능
  - _Requirements: 9.3, 9.4_

- [x] 21.3 사업자 정보 입력 폼

  - 사업자 정보 입력 폼 컴포넌트
  - 실시간 입력 검증 및 오류 표시
  - 푸터 미리보기 업데이트
  - _Requirements: 10.1, 10.2, 10.4_

- [x] 22. 관리자 권한 시스템 구현

- [x] 22.1 권한 관리 API 구현

  - /api/sites/[siteId]/admins/invite POST 엔드포인트 구현
  - /api/admin-invitations/[token]/accept POST 엔드포인트 구현
  - /api/sites/[siteId]/admins/[adminId]/permissions PATCH 엔드포인트 구현
  - /api/sites/[siteId]/admins/[adminId] DELETE 엔드포인트 구현
  - _Requirements: 11.1, 11.2, 11.4_

- [x] 22.2 초대 이메일 시스템

  - 이메일 템플릿 생성 (초대 링크 포함)
  - Nodemailer 설정 및 이메일 발송 로직
  - 초대 토큰 생성 및 만료 시간 관리
  - 초대 수락 페이지 구현
  - _Requirements: 11.1, 11.2_

- [x] 22.3 권한 검증 미들웨어

  - API 엔드포인트별 권한 검증 미들웨어 구현
  - 사용자 역할 및 권한 확인 로직
  - 권한 부족 시 403 오류 처리
  - _Requirements: 11.3, 11.4_

- [x] 23. 관리자 관리 UI 구현






- [x] 23.1 관리자 목록 및 초대 인터페이스



  - 현재 관리자 목록 표시 컴포넌트
  - 새 관리자 초대 폼 (이메일 입력, 권한 설정)
  - 초대 상태 표시 (대기중, 수락됨)
  - _Requirements: 11.1, 11.2_



- [ ] 23.2 권한 설정 인터페이스

  - 관리자별 권한 설정 체크박스 그룹
  - 권한 변경 시 즉시 적용 및 확인
  - 관리자 제거 확인 다이얼로그
  - _Requirements: 11.3, 11.4_

- [ ] 24. 주소 관리 시스템 구현

- [ ] 24.1 주소 관리 API 구현

  - /api/sites/[siteId]/addresses GET/POST 엔드포인트 구현
  - /api/sites/[siteId]/addresses/[addressId] PATCH/DELETE 엔드포인트 구현
  - /api/sites/[siteId]/addresses/[addressId]/set-default PATCH 엔드포인트 구현
  - 주소 검증 및 우편번호 API 연동
  - _Requirements: 12.1, 12.2, 12.3, 12.4_

- [ ] 24.2 주소 관리 UI 컴포넌트

  - 주소 목록 표시 컴포넌트 (출고지/반품지 구분)
  - 새 주소 추가 폼 (주소 검색 API 연동)
  - 기본 주소 설정 토글
  - 주소 수정/삭제 기능
  - _Requirements: 12.1, 12.2, 12.3, 12.4_

- [ ] 25. 상품 관리 시스템 구현

- [ ] 25.1 상품 관리 API 구현

  - /api/sites/[siteId]/products GET 엔드포인트 구현 (페이징, 검색, 필터링)
  - /api/sites/[siteId]/products POST 엔드포인트 구현 (새 상품 생성)
  - /api/sites/[siteId]/products/[productId] PATCH/DELETE 엔드포인트 구현
  - /api/sites/[siteId]/products/bulk POST 엔드포인트 구현 (일괄 처리)
  - _Requirements: 13.1, 13.2, 13.3, 13.4_

- [ ] 25.2 상품 관리 UI 구현

  - 상품 목록 테이블 컴포넌트 (정렬, 필터링, 검색)
  - 상품 추가/편집 모달 폼
  - 상품 이미지 업로드 및 관리
  - 일괄 선택 및 처리 기능
  - 재고 관리 인터페이스
  - _Requirements: 13.1, 13.2, 13.3, 13.4_

- [ ] 26. 결제 시스템 통합

- [ ] 26.1 PG사 연동 API 구현

  - Toss Payments SDK 설정 및 초기화
  - I'mport SDK 설정 및 초기화
  - /api/sites/[siteId]/payments/initialize POST 엔드포인트 구현
  - /api/sites/[siteId]/payments/webhook POST 엔드포인트 구현
  - _Requirements: 14.1, 14.2_

- [ ] 26.2 결제 처리 로직 구현

  - 결제 요청 생성 및 검증
  - 결제 완료/실패 콜백 처리
  - 주문 상태 업데이트 및 이메일 알림
  - 환불 처리 API 구현
  - _Requirements: 14.2, 14.3, 14.4_

- [ ] 26.3 결제 UI 컴포넌트

  - 장바구니 컴포넌트 구현
  - 결제 페이지 및 결제창 연동
  - 결제 완료 페이지 구현
  - 결제 오류 처리 및 재시도 UI
  - _Requirements: 14.1, 14.3, 14.4_

- [ ] 27. 주문 관리 시스템 구현

- [ ] 27.1 주문 관리 API 구현

  - /api/sites/[siteId]/orders GET 엔드포인트 구현 (페이징, 검색, 필터링)
  - /api/sites/[siteId]/orders/[orderId] GET 엔드포인트 구현 (주문 상세)
  - /api/sites/[siteId]/orders/[orderId]/status PATCH 엔드포인트 구현
  - /api/sites/[siteId]/orders/[orderId]/shipping POST 엔드포인트 구현
  - /api/sites/[siteId]/orders/export GET 엔드포인트 구현
  - _Requirements: 15.1, 15.2, 15.3, 15.4_

- [ ] 27.2 주문 관리 UI 구현

  - 주문 대시보드 및 통계 표시
  - 주문 목록 테이블 (상태별 필터링, 검색)
  - 주문 상세 정보 모달
  - 배송 상태 변경 인터페이스
  - 주문 데이터 엑셀 내보내기 기능
  - _Requirements: 15.1, 15.2, 15.3, 15.4_

- [ ] 28. 고급 기능 통합 및 최적화

- [ ] 28.1 메타 태그 동적 생성

  - 업로드된 OG 이미지 기반 메타 태그 자동 생성
  - 사이트별 SEO 최적화 메타 데이터
  - 소셜 미디어 공유 최적화
  - _Requirements: 9.4_

- [ ] 28.2 푸터 섹션 자동 업데이트

  - 사업자 정보 변경 시 푸터 섹션 자동 반영
  - 푸터 템플릿 동적 생성
  - 법적 고지사항 자동 포함
  - _Requirements: 10.3_

- [ ] 28.3 알림 시스템 구현

  - 주문 완료 시 고객 이메일 알림
  - 배송 상태 변경 시 고객 알림
  - 관리자 초대 및 권한 변경 알림
  - 재고 부족 시 관리자 알림
  - _Requirements: 14.2, 15.3_

- [ ] 29. 보안 강화 및 테스트

- [ ] 29.1 보안 검증 강화

  - 파일 업로드 보안 검증 (파일 타입, 크기, 악성 코드)
  - 결제 데이터 암호화 및 PCI DSS 준수
  - 관리자 권한 검증 강화
  - API 레이트 리밋 확장
  - _Requirements: 9.3, 11.3, 14.1_

- [ ] 29.2 종합 테스트 코드 작성

  - 새로운 API 엔드포인트 단위 테스트
  - 권한 시스템 통합 테스트
  - 결제 시스템 통합 테스트
  - 주문 처리 플로우 E2E 테스트
  - 관리자 관리 플로우 E2E 테스트
  - _Requirements: 모든 새로운 요구사항_

- [ ] 30. 성능 최적화 및 배포 준비

- [ ] 30.1 성능 최적화

  - 데이터베이스 쿼리 최적화 (인덱스 추가)
  - 이미지 업로드 및 처리 최적화
  - API 응답 캐싱 구현
  - 대용량 주문 데이터 처리 최적화
  - _Requirements: 성능 요구사항_

- [ ] 30.2 배포 환경 설정

  - 새로운 환경 변수 설정 (PG사 키, 이메일 설정)
  - 프로덕션 데이터베이스 마이그레이션
  - 파일 저장소 설정 (이미지 업로드용)
  - 모니터링 및 로깅 설정
  - _Requirements: 시스템 안정성_
