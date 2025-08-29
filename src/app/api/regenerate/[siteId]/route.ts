import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { generateSiteWithGemini } from '@/lib/gemini'
import { SectionType } from '@prisma/client'
import { validateEnv } from '@/lib/env-validation'
import { checkSiteGenerationRateLimit, createRateLimitHeaders } from '@/lib/rate-limit'
import { 
  validateAuthentication, 
  validateSiteOwnership,
  validationSchemas,
  sanitize,
  createSecureResponse 
} from '@/lib/security'

// Validate environment variables on module load
validateEnv()

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ siteId: string }> }
) {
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
    const { siteId } = await params

    // Validate siteId format
    const siteIdValidation = validationSchemas.siteId.safeParse(siteId)
    if (!siteIdValidation.success) {
      return createSecureResponse(
        { error: '유효하지 않은 사이트 ID입니다' },
        400
      )
    }

    // Enhanced site ownership validation
    const ownershipResult = await validateSiteOwnership(siteId, user.id)
    if (!ownershipResult.success) {
      return createSecureResponse(
        { error: ownershipResult.error },
        ownershipResult.statusCode
      )
    }

    // Get site with generation history
    const existingSite = await prisma.site.findFirst({
      where: {
        id: siteId,
        ownerId: user.id
      },
      include: {
        jobs: {
          where: { status: 'SUCCESS' },
          orderBy: { createdAt: 'desc' },
          take: 1
        }
      }
    })

    if (!existingSite) {
      return createSecureResponse(
        { error: '사이트를 찾을 수 없습니다' },
        404
      )
    }

    // Get the original generation prompt from the most recent successful job
    const lastSuccessfulJob = existingSite.jobs[0]
    if (!lastSuccessfulJob || !lastSuccessfulJob.prompt) {
      return NextResponse.json(
        { error: '재생성할 원본 데이터를 찾을 수 없습니다' },
        { status: 400 }
      )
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

    // Parse the original prompt
    const originalInput = JSON.parse(lastSuccessfulJob.prompt)

    // Generate new site content with Gemini using original input
    const geminiResponse = await generateSiteWithGemini(originalInput)
    
    // Update site and related data in transaction
    const result = await prisma.$transaction(async (tx) => {
      // Create new generation job record
      const job = await tx.generationJob.create({
        data: {
          siteId: existingSite.id,
          status: 'SUCCESS',
          prompt: lastSuccessfulJob.prompt,
          output: geminiResponse as any
        }
      })

      // Delete existing pages and their sections (cascade will handle sections)
      await tx.page.deleteMany({
        where: { siteId: existingSite.id }
      })

      // Delete existing products
      await tx.product.deleteMany({
        where: { siteId: existingSite.id }
      })

      // Update site with new theme and name (sanitized)
      const updatedSite = await tx.site.update({
        where: { id: existingSite.id },
        data: {
          name: sanitize.string(geminiResponse.site.name, 100),
          theme: geminiResponse.site.theme,
          // Keep the same brief and slug
        }
      })

      // Create new homepage
      const page = await tx.page.create({
        data: {
          siteId: existingSite.id,
          path: '/',
          title: geminiResponse.page.title,
          order: 0
        }
      })

      // Create new sections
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

      // Create new seed products
      const products = await Promise.all(
        geminiResponse.seedProducts.map(product =>
          tx.product.create({
            data: {
              siteId: existingSite.id,
              title: product.title,
              price: product.price,
              category: product.category,
              imageUrl: product.imageUrl,
              tags: []
            }
          })
        )
      )

      return { site: updatedSite, job, page, sections, products }
    })

    return createSecureResponse(
      {
        success: true,
        message: '사이트가 성공적으로 재생성되었습니다',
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
    console.error('Site regeneration error:', error)
    
    // Create failed generation job record if we have the site ID
    try {
      const { siteId } = await params
      await prisma.generationJob.create({
        data: {
          siteId,
          status: 'FAILED',
          prompt: 'regeneration_attempt',
          output: { error: error instanceof Error ? error.message : 'Unknown error' }
        }
      })
    } catch (jobError) {
      console.error('Failed to create error job record:', jobError)
    }

    return createSecureResponse(
      { error: '사이트 재생성 중 오류가 발생했습니다' },
      500
    )
  }
}