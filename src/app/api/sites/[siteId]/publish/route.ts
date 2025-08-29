import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { SiteStatus } from '@prisma/client'
import { validateEnv } from '@/lib/env-validation'
import { checkApiRateLimit, createRateLimitHeaders } from '@/lib/rate-limit'
import { 
  validateAuthentication, 
  validateSiteOwnership,
  validateRequest,
  validationSchemas,
  createSecureResponse 
} from '@/lib/security'

// Validate environment variables on module load
validateEnv()

// Input validation schema
const PublishSiteSchema = z.object({
  status: z.nativeEnum(SiteStatus).refine(
    (val) => Object.values(SiteStatus).includes(val),
    { message: '유효하지 않은 사이트 상태입니다' }
  )
})

export async function PATCH(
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

    // Validate site ID format
    const siteIdValidation = validationSchemas.siteId.safeParse(siteId)
    if (!siteIdValidation.success) {
      return createSecureResponse(
        { error: '유효하지 않은 사이트 ID입니다' },
        400
      )
    }

    // Check API rate limit
    const rateLimitResult = checkApiRateLimit(user.id)
    if (!rateLimitResult.allowed) {
      return createSecureResponse(
        { error: rateLimitResult.error },
        429,
        createRateLimitHeaders(rateLimitResult)
      )
    }

    // Enhanced input validation
    const inputResult = await validateRequest(request, PublishSiteSchema)
    if (!inputResult.success) {
      return createSecureResponse(
        { error: inputResult.error },
        inputResult.statusCode
      )
    }

    const { status } = inputResult.data

    // Enhanced site ownership validation
    const ownershipResult = await validateSiteOwnership(siteId, user.id)
    if (!ownershipResult.success) {
      return createSecureResponse(
        { error: ownershipResult.error },
        ownershipResult.statusCode
      )
    }

    // Update site status
    const updatedSite = await prisma.site.update({
      where: { id: siteId },
      data: { status },
      include: {
        _count: {
          select: {
            products: true,
            pages: true
          }
        }
      }
    })

    return createSecureResponse(
      { 
        site: updatedSite,
        message: status === SiteStatus.PUBLISHED ? '사이트가 게시되었습니다' : '사이트가 비공개로 변경되었습니다'
      },
      200,
      createRateLimitHeaders(rateLimitResult)
    )
  } catch (error) {
    console.error('Error updating site status:', error)
    return createSecureResponse(
      { error: '사이트 상태 변경에 실패했습니다' },
      500
    )
  }
}