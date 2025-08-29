import { GoogleGenerativeAI } from '@google/generative-ai'
import { z } from 'zod'

// Initialize Gemini AI
const genAI = new GoogleGenerativeAI(process.env.GOOGLE_API_KEY!)

// Response schema validation
const GeminiResponseSchema = z.object({
  site: z.object({
    name: z.string(),
    theme: z.object({
      colors: z.array(z.string()),
      tone: z.string(),
      mood: z.array(z.string())
    })
  }),
  page: z.object({
    title: z.string(),
    sections: z.array(z.object({
      type: z.enum(['HERO', 'PRODUCT_GRID', 'CATEGORY_GRID', 'BANNER', 'FOOTER']),
      data: z.record(z.string(), z.any())
    }))
  }),
  seedProducts: z.array(z.object({
    title: z.string(),
    price: z.number(),
    category: z.string(),
    imageUrl: z.string().optional()
  }))
})

export type GeminiResponse = z.infer<typeof GeminiResponseSchema>

interface GenerateSiteInput {
  brief: string
  brandName?: string
  styleKeywords?: string
}

export async function generateSiteWithGemini(input: GenerateSiteInput): Promise<GeminiResponse> {
  const model = genAI.getGenerativeModel({ model: 'gemini-2.0-flash-exp' })

  const prompt = createSiteGenerationPrompt(input)
  
  try {
    const result = await model.generateContent(prompt)
    const response = await result.response
    const text = response.text()
    
    // Parse JSON response
    const jsonMatch = text.match(/```json\n([\s\S]*?)\n```/) || text.match(/\{[\s\S]*\}/)
    if (!jsonMatch) {
      throw new Error('No valid JSON found in Gemini response')
    }
    
    const jsonText = jsonMatch[1] || jsonMatch[0]
    const parsedResponse = JSON.parse(jsonText)
    
    // Validate response structure
    return GeminiResponseSchema.parse(parsedResponse)
  } catch (error) {
    console.error('Gemini API error:', error)
    throw new Error('Failed to generate site with Gemini AI')
  }
}

function createSiteGenerationPrompt(input: GenerateSiteInput): string {
  const { brief, brandName, styleKeywords } = input
  
  return `
당신은 전문적인 쇼핑몰 웹사이트 디자이너입니다. 다음 정보를 바탕으로 완전한 쇼핑몰 홈페이지를 설계해주세요.

입력 정보:
- 사이트 설명: ${brief}
- 브랜드명: ${brandName || '미지정'}
- 스타일 키워드: ${styleKeywords || '미지정'}

다음 JSON 형식으로 응답해주세요:

\`\`\`json
{
  "site": {
    "name": "브랜드명 또는 생성된 사이트명",
    "theme": {
      "colors": ["#primary", "#secondary", "#accent"],
      "tone": "professional|casual|luxury|modern|vintage",
      "mood": ["elegant", "trustworthy", "innovative"]
    }
  },
  "page": {
    "title": "홈페이지 제목",
    "sections": [
      {
        "type": "HERO",
        "data": {
          "headline": "메인 헤드라인",
          "subtext": "서브텍스트",
          "ctaText": "버튼 텍스트",
          "ctaLink": "#products"
        }
      },
      {
        "type": "PRODUCT_GRID",
        "data": {
          "title": "상품 섹션 제목",
          "subtitle": "상품 섹션 부제목",
          "columns": 3
        }
      },
      {
        "type": "CATEGORY_GRID",
        "data": {
          "title": "카테고리 제목",
          "categories": [
            {"name": "카테고리1", "productCount": 12},
            {"name": "카테고리2", "productCount": 8}
          ]
        }
      },
      {
        "type": "BANNER",
        "data": {
          "title": "프로모션 제목",
          "subtitle": "프로모션 설명",
          "ctaText": "지금 쇼핑하기"
        }
      },
      {
        "type": "FOOTER",
        "data": {
          "companyName": "회사명",
          "description": "회사 설명",
          "links": [
            {"title": "고객센터", "url": "/support"},
            {"title": "배송정보", "url": "/shipping"}
          ]
        }
      }
    ]
  },
  "seedProducts": [
    {
      "title": "상품명1",
      "price": 29900,
      "category": "카테고리1"
    },
    {
      "title": "상품명2", 
      "price": 49900,
      "category": "카테고리2"
    }
  ]
}
\`\`\`

요구사항:
1. 브랜드와 설명에 맞는 일관된 테마 생성
2. 최소 5개 섹션 (HERO, PRODUCT_GRID, CATEGORY_GRID, BANNER, FOOTER) 포함
3. 실제 쇼핑몰처럼 보이는 현실적인 상품 데이터 생성 (최소 6개)
4. 한국어로 자연스러운 콘텐츠 작성
5. 색상은 HEX 코드로 제공
`
}