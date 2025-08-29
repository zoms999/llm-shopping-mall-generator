import { describe, it, expect, vi, beforeEach } from 'vitest'
import { NextRequest } from 'next/server'
import { PATCH as publishHandler } from '@/app/api/sites/[siteId]/publish/route'

// Mock dependencies
vi.mock('@/lib/prisma', () => ({
  prisma: {
    site: {
      update: vi.fn(),
    },
  },
}))

vi.mock('@/lib/env-validation', () => ({
  validateEnv: vi.fn(),
}))

vi.mock('@/lib/rate-limit', () => ({
  checkApiRateLimit: vi.fn(),
  createRateLimitHeaders: vi.fn(() => ({})),
}))

vi.mock('@/lib/security', () => ({
  validateAuthentication: vi.fn(),
  validateSiteOwnership: vi.fn(),
  validateRequest: vi.fn(),
  validationSchemas: {
    siteId: {
      safeParse: vi.fn(),
    },
  },
  createSecureResponse: vi.fn((data, status = 200, headers = {}) => 
    new Response(JSON.stringify(data), { status, headers })
  ),
}))

import { prisma } from '@/lib/prisma'
import { checkApiRateLimit } from '@/lib/rate-limit'
import { 
  validateAuthentication, 
  validateSiteOwnership, 
  validateRequest, 
  validationSchemas,
  createSecureResponse 
} from '@/lib/security'

describe('Site Management API', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('PATCH /api/sites/[siteId]/publish', () => {
    const mockUser = {
      id: 'user123',
      email: 'test@example.com',
    }

    const mockSite = {
      id: 'site123',
      name: 'Test Shop',
      slug: 'test-shop',
      status: 'PUBLISHED',
      _count: {
        products: 5,
        pages: 1,
      },
    }

    it('should successfully publish a site', async () => {
      // Arrange
      vi.mocked(validateAuthentication).mockResolvedValue({
        success: true,
        user: mockUser,
      })

      vi.mocked(validationSchemas.siteId.safeParse).mockReturnValue({
        success: true,
        data: 'site123',
      })

      vi.mocked(checkApiRateLimit).mockReturnValue({
        allowed: true,
        remaining: 99,
        resetTime: new Date(),
      })

      vi.mocked(validateRequest).mockResolvedValue({
        success: true,
        data: {
          status: 'PUBLISHED',
        },
      })

      vi.mocked(validateSiteOwnership).mockResolvedValue({
        success: true,
      })

      vi.mocked(prisma.site.update).mockResolvedValue(mockSite)

      const request = new NextRequest('http://localhost:3000/api/sites/site123/publish', {
        method: 'PATCH',
        body: JSON.stringify({
          status: 'PUBLISHED',
        }),
      })

      // Act
      const response = await publishHandler(request, { params: Promise.resolve({ siteId: 'site123' }) })

      // Assert
      expect(createSecureResponse).toHaveBeenCalledWith(
        {
          site: mockSite,
          message: '사이트가 게시되었습니다',
        },
        200,
        expect.any(Object)
      )
      expect(prisma.site.update).toHaveBeenCalledWith({
        where: { id: 'site123' },
        data: { status: 'PUBLISHED' },
        include: {
          _count: {
            select: {
              products: true,
              pages: true,
            },
          },
        },
      })
    })

    it('should successfully unpublish a site', async () => {
      // Arrange
      const unpublishedSite = { ...mockSite, status: 'DRAFT' }

      vi.mocked(validateAuthentication).mockResolvedValue({
        success: true,
        user: mockUser,
      })

      vi.mocked(validationSchemas.siteId.safeParse).mockReturnValue({
        success: true,
        data: 'site123',
      })

      vi.mocked(checkApiRateLimit).mockReturnValue({
        allowed: true,
        remaining: 99,
        resetTime: new Date(),
      })

      vi.mocked(validateRequest).mockResolvedValue({
        success: true,
        data: {
          status: 'DRAFT',
        },
      })

      vi.mocked(validateSiteOwnership).mockResolvedValue({
        success: true,
      })

      vi.mocked(prisma.site.update).mockResolvedValue(unpublishedSite)

      const request = new NextRequest('http://localhost:3000/api/sites/site123/publish', {
        method: 'PATCH',
        body: JSON.stringify({
          status: 'DRAFT',
        }),
      })

      // Act
      const response = await publishHandler(request, { params: Promise.resolve({ siteId: 'site123' }) })

      // Assert
      expect(createSecureResponse).toHaveBeenCalledWith(
        {
          site: unpublishedSite,
          message: '사이트가 비공개로 변경되었습니다',
        },
        200,
        expect.any(Object)
      )
    })

    it('should reject unauthenticated requests', async () => {
      // Arrange
      vi.mocked(validateAuthentication).mockResolvedValue({
        success: false,
        error: '인증이 필요합니다',
        statusCode: 401,
      })

      const request = new NextRequest('http://localhost:3000/api/sites/site123/publish', {
        method: 'PATCH',
        body: JSON.stringify({
          status: 'PUBLISHED',
        }),
      })

      // Act
      const response = await publishHandler(request, { params: Promise.resolve({ siteId: 'site123' }) })

      // Assert
      expect(createSecureResponse).toHaveBeenCalledWith(
        { error: '인증이 필요합니다' },
        401
      )
    })

    it('should reject invalid site ID', async () => {
      // Arrange
      vi.mocked(validateAuthentication).mockResolvedValue({
        success: true,
        user: mockUser,
      })

      vi.mocked(validationSchemas.siteId.safeParse).mockReturnValue({
        success: false,
        error: { issues: [] },
      })

      const request = new NextRequest('http://localhost:3000/api/sites/invalid-id/publish', {
        method: 'PATCH',
        body: JSON.stringify({
          status: 'PUBLISHED',
        }),
      })

      // Act
      const response = await publishHandler(request, { params: Promise.resolve({ siteId: 'invalid-id' }) })

      // Assert
      expect(createSecureResponse).toHaveBeenCalledWith(
        { error: '유효하지 않은 사이트 ID입니다' },
        400
      )
    })

    it('should reject requests when rate limit exceeded', async () => {
      // Arrange
      vi.mocked(validateAuthentication).mockResolvedValue({
        success: true,
        user: mockUser,
      })

      vi.mocked(validationSchemas.siteId.safeParse).mockReturnValue({
        success: true,
        data: 'site123',
      })

      vi.mocked(checkApiRateLimit).mockReturnValue({
        allowed: false,
        remaining: 0,
        resetTime: new Date(),
        error: '요청 제한을 초과했습니다',
      })

      const request = new NextRequest('http://localhost:3000/api/sites/site123/publish', {
        method: 'PATCH',
        body: JSON.stringify({
          status: 'PUBLISHED',
        }),
      })

      // Act
      const response = await publishHandler(request, { params: Promise.resolve({ siteId: 'site123' }) })

      // Assert
      expect(createSecureResponse).toHaveBeenCalledWith(
        { error: '요청 제한을 초과했습니다' },
        429,
        expect.any(Object)
      )
    })

    it('should reject requests for sites not owned by user', async () => {
      // Arrange
      vi.mocked(validateAuthentication).mockResolvedValue({
        success: true,
        user: mockUser,
      })

      vi.mocked(validationSchemas.siteId.safeParse).mockReturnValue({
        success: true,
        data: 'site123',
      })

      vi.mocked(checkApiRateLimit).mockReturnValue({
        allowed: true,
        remaining: 99,
        resetTime: new Date(),
      })

      vi.mocked(validateRequest).mockResolvedValue({
        success: true,
        data: {
          status: 'PUBLISHED',
        },
      })

      vi.mocked(validateSiteOwnership).mockResolvedValue({
        success: false,
        error: '사이트를 찾을 수 없거나 권한이 없습니다',
        statusCode: 404,
      })

      const request = new NextRequest('http://localhost:3000/api/sites/site123/publish', {
        method: 'PATCH',
        body: JSON.stringify({
          status: 'PUBLISHED',
        }),
      })

      // Act
      const response = await publishHandler(request, { params: Promise.resolve({ siteId: 'site123' }) })

      // Assert
      expect(createSecureResponse).toHaveBeenCalledWith(
        { error: '사이트를 찾을 수 없거나 권한이 없습니다' },
        404
      )
    })

    it('should reject invalid status values', async () => {
      // Arrange
      vi.mocked(validateAuthentication).mockResolvedValue({
        success: true,
        user: mockUser,
      })

      vi.mocked(validationSchemas.siteId.safeParse).mockReturnValue({
        success: true,
        data: 'site123',
      })

      vi.mocked(checkApiRateLimit).mockReturnValue({
        allowed: true,
        remaining: 99,
        resetTime: new Date(),
      })

      vi.mocked(validateRequest).mockResolvedValue({
        success: false,
        error: '유효하지 않은 사이트 상태입니다',
        statusCode: 400,
      })

      const request = new NextRequest('http://localhost:3000/api/sites/site123/publish', {
        method: 'PATCH',
        body: JSON.stringify({
          status: 'INVALID_STATUS',
        }),
      })

      // Act
      const response = await publishHandler(request, { params: Promise.resolve({ siteId: 'site123' }) })

      // Assert
      expect(createSecureResponse).toHaveBeenCalledWith(
        { error: '유효하지 않은 사이트 상태입니다' },
        400
      )
    })

    it('should handle database errors gracefully', async () => {
      // Arrange
      vi.mocked(validateAuthentication).mockResolvedValue({
        success: true,
        user: mockUser,
      })

      vi.mocked(validationSchemas.siteId.safeParse).mockReturnValue({
        success: true,
        data: 'site123',
      })

      vi.mocked(checkApiRateLimit).mockReturnValue({
        allowed: true,
        remaining: 99,
        resetTime: new Date(),
      })

      vi.mocked(validateRequest).mockResolvedValue({
        success: true,
        data: {
          status: 'PUBLISHED',
        },
      })

      vi.mocked(validateSiteOwnership).mockResolvedValue({
        success: true,
      })

      vi.mocked(prisma.site.update).mockRejectedValue(new Error('Database error'))

      const request = new NextRequest('http://localhost:3000/api/sites/site123/publish', {
        method: 'PATCH',
        body: JSON.stringify({
          status: 'PUBLISHED',
        }),
      })

      // Act
      const response = await publishHandler(request, { params: Promise.resolve({ siteId: 'site123' }) })

      // Assert
      expect(createSecureResponse).toHaveBeenCalledWith(
        { error: '사이트 상태 변경에 실패했습니다' },
        500
      )
    })
  })
})