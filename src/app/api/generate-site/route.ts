import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { generateSiteWithGemini } from '@/lib/gemini'
import { SectionType } from '@prisma/client'
import { validateEnv } from '@/lib/env-validation'
import { checkSiteGenerationRateLimit, createRateLimitHeaders } from '@/lib/rate-limit'
import { 
  validateAuthentication, 
  validateRequest, 
  validationSchemas,
  sanitize,
  createSecureResponse 
} from '@/lib/security'

// Validate environment variables on module load
validateEnv()

// Input validation schema
const GenerateSiteSchema = z.object({
  brief: validationSchemas.siteBrief,
  brandName: validationSchemas.brandName,
  styleKeywords: validationSchemas.styleKeywords
})

// Korean to English transliteration map
const koreanToEnglish: { [key: string]: string } = {
  '가': 'ga', '나': 'na', '다': 'da', '라': 'ra', '마': 'ma', '바': 'ba', '사': 'sa', '아': 'a', '자': 'ja', '차': 'cha', '카': 'ka', '타': 'ta', '파': 'pa', '하': 'ha',
  '개': 'gae', '내': 'nae', '대': 'dae', '래': 'rae', '매': 'mae', '배': 'bae', '새': 'sae', '애': 'ae', '재': 'jae', '채': 'chae', '캐': 'kae', '태': 'tae', '패': 'pae', '해': 'hae',
  '거': 'geo', '너': 'neo', '더': 'deo', '러': 'reo', '머': 'meo', '버': 'beo', '서': 'seo', '어': 'eo', '저': 'jeo', '처': 'cheo', '커': 'keo', '터': 'teo', '퍼': 'peo', '허': 'heo',
  '게': 'ge', '네': 'ne', '데': 'de', '레': 're', '메': 'me', '베': 'be', '세': 'se', '에': 'e', '제': 'je', '체': 'che', '케': 'ke', '테': 'te', '페': 'pe', '헤': 'he',
  '고': 'go', '노': 'no', '도': 'do', '로': 'ro', '모': 'mo', '보': 'bo', '소': 'so', '오': 'o', '조': 'jo', '초': 'cho', '코': 'ko', '토': 'to', '포': 'po', '호': 'ho',
  '구': 'gu', '누': 'nu', '두': 'du', '루': 'ru', '무': 'mu', '부': 'bu', '수': 'su', '우': 'u', '주': 'ju', '추': 'chu', '쿠': 'ku', '투': 'tu', '푸': 'pu', '후': 'hu',
  '그': 'geu', '느': 'neu', '드': 'deu', '르': 'reu', '므': 'meu', '브': 'beu', '스': 'seu', '으': 'eu', '즈': 'jeu', '츠': 'cheu', '크': 'keu', '트': 'teu', '프': 'peu', '흐': 'heu',
  '기': 'gi', '니': 'ni', '디': 'di', '리': 'ri', '미': 'mi', '비': 'bi', '시': 'si', '이': 'i', '지': 'ji', '치': 'chi', '키': 'ki', '티': 'ti', '피': 'pi', '히': 'hi',
  '펫': 'pet', '필': 'pil', '근': 'geun'
}

// Convert Korean text to English slug
function koreanToSlug(text: string): string {
  return text
    .split('')
    .map(char => koreanToEnglish[char] || char)
    .join('')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
}

// Generate unique slug
async function generateUniqueSlug(baseName: string): Promise<string> {
  // Convert Korean to English if present, otherwise use original
  const baseSlug = koreanToSlug(baseName) || baseName
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
  
  let slug = baseSlug
  let counter = 1
  
  while (await prisma.site.findUnique({ where: { slug } })) {
    slug = `${baseSlug}-${counter}`
    counter++
  }
  
  return slug
}

export async function POST(request: NextRequest) {
  try {
    // Enhanced authentication validation
    const authResult = await validateAuthentication()
    if (!authResult.success) {
      return createSecureResponse(
        { error: authResult.error },
        authResult.statusCode
      )
    }

    const user = authResult.user!

    // Enhanced input validation
    const inputResult = await validateRequest(request, GenerateSiteSchema)
    if (!inputResult.success) {
      return createSecureResponse(
        { error: inputResult.error },
        inputResult.statusCode
      )
    }

    // Sanitize input data
    const validatedInput = {
      brief: sanitize.string(inputResult.data.brief, 1000),
      brandName: inputResult.data.brandName ? sanitize.string(inputResult.data.brandName, 100) : undefined,
      styleKeywords: inputResult.data.styleKeywords ? sanitize.string(inputResult.data.styleKeywords, 200) : undefined
    }

    // Enhanced rate limiting
    const rateLimitResult = await checkSiteGenerationRateLimit(user.id)
    if (!rateLimitResult.allowed) {
      return createSecureResponse(
        { error: rateLimitResult.error },
        429,
        createRateLimitHeaders(rateLimitResult)
      )
    }

    // Generate site with Gemini
    const geminiResponse = await generateSiteWithGemini(validatedInput)
    
    // Generate unique slug
    const slug = await generateUniqueSlug(geminiResponse.site.name)
    
    // Create site and related data in transaction
    const result = await prisma.$transaction(async (tx) => {
      // Create site
      const site = await tx.site.create({
        data: {
          ownerId: user.id,
          name: sanitize.string(geminiResponse.site.name, 100),
          slug,
          brief: validatedInput.brief,
          theme: geminiResponse.site.theme,
          status: 'PUBLISHED'
        }
      })

      // Create generation job record
      const job = await tx.generationJob.create({
        data: {
          siteId: site.id,
          status: 'SUCCESS',
          prompt: JSON.stringify(validatedInput),
          output: geminiResponse as any
        }
      })

      // Create homepage
      const page = await tx.page.create({
        data: {
          siteId: site.id,
          path: '/',
          title: geminiResponse.page.title,
          order: 0
        }
      })

      // Create sections
      const sections = await Promise.all(
        geminiResponse.page.sections.map((section, index) =>
          tx.section.create({
            data: {
              pageId: page.id,
              type: section.type as SectionType,
              order: index,
              data: section.data as any
            }
          })
        )
      )

      // Create seed products
      const products = await Promise.all(
        geminiResponse.seedProducts.map(product =>
          tx.product.create({
            data: {
              siteId: site.id,
              title: product.title,
              price: product.price,
              category: product.category,
              imageUrl: product.imageUrl,
              tags: []
            }
          })
        )
      )

      return { site, job, page, sections, products }
    })

    return createSecureResponse(
      {
        success: true,
        site: {
          id: result.site.id,
          name: result.site.name,
          slug: result.site.slug,
          status: result.site.status
        }
      },
      200,
      createRateLimitHeaders(rateLimitResult)
    )

  } catch (error) {
    console.error('Site generation error:', error)
    
    // Log failed generation attempt
    try {
      await prisma.generationJob.create({
        data: {
          siteId: 'failed-before-creation',
          status: 'FAILED',
          prompt: JSON.stringify({ error: 'Generation failed before site creation' }),
          output: { error: error instanceof Error ? error.message : 'Unknown error' }
        }
      })
    } catch (jobError) {
      console.error('Failed to log generation error:', jobError)
    }

    if (error instanceof z.ZodError) {
      return createSecureResponse(
        { error: '입력 데이터가 올바르지 않습니다', details: error.issues },
        400
      )
    }

    return createSecureResponse(
      { error: '사이트 생성 중 오류가 발생했습니다' },
      500
    )
  }
}