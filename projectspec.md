“LLM 기반 쇼핑몰 자동 생성(MVP)”을 바로 만들 수 있어요.
스택: Next.js(App Router) + PostgreSQL + Prisma + NextAuth(Credentials) + Google Gemini 2.0 Flash.

1) MVP 목표 & 사용자 흐름

사용자가 ① 사이트 한줄 설명, ② 브랜드명(선택), ③ 스타일 키워드 입력 →

Gemini가 JSON 설계(섹션/콘텐츠/더미상품) 생성 →

서버가 이를 DB에 저장하고 템플릿 컴포넌트로 렌더 →

생성 직후 에디터 없이도 게시 가능한 1페이지(홈) 완성

로그인은 이메일+비밀번호 최소구현

핵심 기능(스코프)

이메일 회원가입/로그인

사이트 생성 폼(3개 입력)

/api/generate-site가 Gemini 호출 → JSON 설계 저장

홈 1페이지 렌더링(히어로/카테고리 카드/상품그리드/배너/푸터 중 일부)

관리자 마이페이지에서 “다시 생성(리롤)” / “게시하기” 토글

2) 시스템 아키텍처

Next.js (App Router)

Public: /, /site/[slug]

Auth: /login, /register

Owner: /dashboard(내 사이트 리스트), /site/[id]/regenerate

API Routes

POST /api/auth/register

POST /api/generate-site (Gemini)

POST /api/regenerate/:siteId (재생성)

DB(PostgreSQL) + Prisma

User, Session(NextAuth), Site, Page, Section, Product, Media, GenerationJob

간단 ERD

User (id, email, passwordHash, createdAt)
Site (id, ownerId->User, name, slug, brief, theme, status)
Page (id, siteId->Site, path, title)
Section (id, pageId->Page, type, order, data JSONB)
Product (id, siteId->Site, title, price, imageUrl, category, tags)
Media (id, siteId->Site, kind, url, meta JSONB)
GenerationJob (id, siteId->Site, status, prompt, output JSONB, createdAt)

3) Prisma 스키마 (핵심만)
// prisma/schema.prisma
datasource db { provider = "postgresql"; url = env("DATABASE_URL") }
generator client { provider = "prisma-client-js" }

model User {
  id           String   @id @default(cuid())
  email        String   @unique
  passwordHash String
  createdAt    DateTime @default(now())
  sites        Site[]
}

model Site {
  id        String   @id @default(cuid())
  ownerId   String
  owner     User     @relation(fields: [ownerId], references: [id])
  name      String
  slug      String   @unique
  brief     String
  theme     Json     // {colors:[], tone:"", mood:""}
  status    String   @default("draft") // draft|published
  pages     Page[]
  products  Product[]
  jobs      GenerationJob[]
  createdAt DateTime @default(now())
}

model Page {
  id        String  @id @default(cuid())
  siteId    String
  site      Site    @relation(fields: [siteId], references: [id])
  path      String  // "/" only for MVP
  title     String
  sections  Section[] 
  order     Int      @default(0)
}

model Section {
  id       String  @id @default(cuid())
  pageId   String
  page     Page    @relation(fields: [pageId], references: [id])
  type     String  // Hero | ProductGrid | CategoryGrid | Banner | Newsletter | Footer
  order    Int
  data     Json    // 섹션별 속성(텍스트, 이미지, 버튼 등)
}

model Product {
  id       String  @id @default(cuid())
  siteId   String
  site     Site    @relation(fields: [siteId], references: [id])
  title    String
  price    Int
  imageUrl String?
  category String?
  tags     String[]
  createdAt DateTime @default(now())
}

model GenerationJob {
  id        String   @id @default(cuid())
  siteId    String
  site      Site     @relation(fields: [siteId], references: [id])
  status    String   // pending|success|failed
  prompt    String
  output    Json?
  createdAt DateTime @default(now())
}

4) 간단 회원가입/로그인 (NextAuth + Credentials)

next-auth로 최소 구현. 비밀번호는 bcrypt로 해시.

// app/api/auth/register/route.ts
import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const schema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
});

export async function POST(req: Request) {
  const body = await req.json();
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({error:"invalid"}, {status:400});
  const { email, password } = parsed.data;

  const exists = await prisma.user.findUnique({ where: { email } });
  if (exists) return NextResponse.json({ error: "exists" }, { status: 409 });

  const passwordHash = await bcrypt.hash(password, 10);
  const user = await prisma.user.create({ data: { email, passwordHash } });
  return NextResponse.json({ ok: true, userId: user.id });
}

// app/api/auth/[...nextauth]/route.ts
import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { prisma } from "@/lib/prisma";
import bcrypt from "bcryptjs";

const handler = NextAuth({
  session: { strategy: "jwt" },
  providers: [
    Credentials({
      name: "credentials",
      credentials: { email: {}, password: {} },
      async authorize(creds) {
        const user = await prisma.user.findUnique({ where: { email: String(creds?.email) }});
        if (!user) return null;
        const ok = await bcrypt.compare(String(creds?.password), user.passwordHash);
        if (!ok) return null;
        return { id: user.id, email: user.email };
      },
    }),
  ],
});
export { handler as GET, handler as POST };

5) Gemini 2.0 Flash 통합

출력은 고정 JSON 스키마로 받아 DB에 바로 저장합니다.

JSON 스키마(요약)
{
  "site": { "name": "키즈드림샵", "theme": { "colors": ["#F9E4C8","#FFB86B"], "tone": "warm", "mood": ["cute","premium"] } },
  "page": { "title": "홈", "sections": [
    {"type":"Hero","data":{"headline":"우리 아이의 첫 선택","sub":"부드럽고 안전한 유아의류","cta":{"label":"지금보기","href":"#"}}},
    {"type":"ProductGrid","data":{"title":"아기 의류 컬렉션","items":[
      {"title":"동물 프린트 롬퍼","price":30000,"imageUrl":""}
    ]}},
    {"type":"Banner","data":{"text":"부모와 아이를 위한 편안한 쇼핑","sub":"신뢰할 수 있는 제품만"}}
  ]},
  "seedProducts":[{"title":"유기농 코튼 바디수트","price":20000,"category":"의류"}]
}

프롬프트 템플릿(요약)
시스템: 당신은 전자상거래 UX 기획자입니다. 반환은 반드시 JSON(아래 스키마)만.
사용자 입력: {brief} / 브랜드명: {brand} / 스타일 키워드: {style[]}
제약:
- 한글 문구. 30자 이내 헤드라인.
- 4개 이하 섹션만 사용: Hero, ProductGrid, CategoryGrid, Banner, Footer
- seedProducts 3~6개, 가격은 정수(원)
- imageUrl은 빈 문자열 허용
스키마: {...위 스키마...}

서버 라우트
// app/api/generate-site/route.ts
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { getServerSession } from "next-auth";

export async function POST(req: Request) {
  const session = await getServerSession();
  if (!session?.user) return NextResponse.json({ error: "unauth" }, { status: 401 });

  const { brief, brand, style } = await req.json();

  const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);
  const model = genAI.getGenerativeModel({ model: "gemini-2.0-flash" });

  const prompt = `...위 템플릿에 brief=${brief}, brand=${brand}, style=${style} 삽입...`;

  const result = await model.generateContent(prompt);
  const outputText = result.response.text(); // JSON string 기대
  const plan = JSON.parse(outputText);

  const site = await prisma.site.create({
    data: {
      ownerId: session.user.id,
      name: plan.site.name ?? brand ?? "내 쇼핑몰",
      slug: crypto.randomUUID().slice(0,8),
      brief,
      theme: plan.site.theme,
      pages: {
        create: {
          path: "/",
          title: plan.page.title ?? "홈",
          sections: { create: plan.page.sections.map((s: any, i: number) => ({ type: s.type, order: i, data: s.data })) },
        },
      },
      products: { create: plan.seedProducts?.map((p: any) => ({ title: p.title, price: p.price, category: p.category, imageUrl: p.imageUrl || null })) ?? [] },
      jobs: { create: { status: "success", prompt, output: plan } },
    },
    include: { pages: { include: { sections: true } }, products: true },
  });

  return NextResponse.json({ ok: true, siteId: site.id, slug: site.slug });
}

6) 렌더러(템플릿 컴포넌트)
// components/SiteRenderer.tsx
import Hero from "./sections/Hero";
import ProductGrid from "./sections/ProductGrid";
import Banner from "./sections/Banner";
import CategoryGrid from "./sections/CategoryGrid";
import Footer from "./sections/Footer";

const map = { Hero, ProductGrid, Banner, CategoryGrid, Footer };

export function SiteRenderer({ sections }: { sections: Array<{type:string; data:any}> }) {
  return (
    <>
      {sections.sort((a,b)=>0).map((s, idx) => {
        const Cmp = (map as any)[s.type] ?? (() => null);
        return <Cmp key={idx} {...s.data} />;
      })}
    </>
  );
}


예시 섹션(2개만)

// components/sections/Hero.tsx
export default function Hero({ headline, sub, cta }: any) {
  return (
    <section className="w-full bg-orange-100">
      <div className="mx-auto max-w-6xl py-16 px-6">
        <h1 className="text-4xl font-bold">{headline}</h1>
        <p className="mt-3 text-lg">{sub}</p>
        {cta?.label && <a href={cta.href || "#"} className="mt-6 inline-block rounded bg-black px-5 py-3 text-white">{cta.label}</a>}
      </div>
    </section>
  );
}

// components/sections/ProductGrid.tsx
export default function ProductGrid({ title, items=[] }: any) {
  return (
    <section className="mx-auto max-w-6xl px-6 py-12">
      <h2 className="text-2xl font-semibold">{title}</h2>
      <div className="mt-6 grid grid-cols-2 md:grid-cols-3 gap-6">
        {items.map((p:any, i:number)=>(
          <div key={i} className="border rounded-lg p-4">
            <div className="aspect-square bg-neutral-100 mb-3" />
            <div className="font-medium">{p.title}</div>
            <div className="text-sm">{(p.price||0).toLocaleString()}원</div>
          </div>
        ))}
      </div>
    </section>
  );
}


페이지

// app/site/[slug]/page.tsx
import { prisma } from "@/lib/prisma";
import { SiteRenderer } from "@/components/SiteRenderer";

export default async function Page({ params }: { params: { slug: string } }) {
  const site = await prisma.site.findUnique({
    where: { slug: params.slug },
    include: { pages: { where: { path:"/" }, include: { sections: { orderBy:{order:"asc"} } } } },
  });
  if (!site) return <div>Not found</div>;
  const sections = site.pages[0]?.sections?.map(s=>({type:s.type, data:s.data})) ?? [];
  return <SiteRenderer sections={sections} />;
}

7) 화면 & 플로우

/dashboard: “새 사이트 만들기” 버튼 → 간단 폼(한줄설명, 브랜드명, 스타일 키워드) → POST /api/generate-site

성공 시 /site/[slug]로 이동(임시 미공개 상태)

대시보드에서 “게시하기” 토글 → status=published 변경 → /s/[slug] 등 공개 URL 사용 가능(라우팅은 취향대로)

8) 환경변수 & 운영 팁
DATABASE_URL=postgresql://postgres:1111@localhost:5433/pos_link_mall
GEMINI_API_KEY=...
NEXTAUTH_SECRET=...
NEXTAUTH_URL=https://your-domain


레이트리밋: /api/generate-site는 사용자당 시간당 3회 등

이미지: MVP는 placeholder(빈칸). 후속으로 이미지 생성(Imagen) or 스톡 이미지 API 연결

보안: 비밀번호 해시(bcrypt), Prisma Zod 유효성검사, JSON parse try/catch

9) 마일스톤(2주 가정)

Day 1–2: Auth + Prisma 마이그레이션

Day 3–4: 생성 폼/라우트 + Gemini 출력 스키마 고정

Day 5–6: 섹션 컴포넌트 4종, 렌더러

Day 7–8: 대시보드/게시 토글/재생성

Day 9–10: QA(빈값 방어, 레이트리밋), 배포(Vercel + Supabase PG 등)

9) postgresql db 접속정보
DATABASE_URL=postgresql://postgres:1111@localhost:5433/pos_link_mall