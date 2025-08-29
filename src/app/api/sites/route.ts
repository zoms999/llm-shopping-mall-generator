import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { validateAuthentication, createSecureResponse } from '@/lib/security'

export async function GET(request: NextRequest) {
  try {
    // Validate authentication
    const authResult = await validateAuthentication()
    if (!authResult.success) {
      return createSecureResponse(
        { error: authResult.error },
        authResult.statusCode
      )
    }

    const user = authResult.user!

    // Fetch user's sites with counts
    const sites = await prisma.site.findMany({
      where: {
        ownerId: user.id
      },
      include: {
        _count: {
          select: {
            pages: true,
            products: true
          }
        },
        settings: true
      },
      orderBy: {
        createdAt: 'desc'
      }
    })

    return createSecureResponse({
      sites
    })

  } catch (error) {
    console.error('Sites fetch error:', error)
    return createSecureResponse(
      { error: '사이트 목록을 가져오는 중 오류가 발생했습니다' },
      500
    )
  }
}