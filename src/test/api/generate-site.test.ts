import { describe, it, expect, vi, beforeEach } from 'vitest'
import { NextRequest } from 'next/server'
import { POST as generateSiteHandler } from '@/app/api/generate-site/route'

// Mock dependencies
vi.mock('@/lib/prisma', () => ({
  prisma: {
    site: {
      findUnique: vi.fn(),
      create: vi.fn(),
    },
    page: {
      create: vi.fn(),
    },
    section: {
      create: vi.fn(),
    },
    product: {
      create: vi.fn(),
    },
    generationJob: {
      create: vi.fn(),
    },
    $transaction: vi.fn(),
  },
}))

vi.mock('@/lib/gemini', () => ({
  generateSiteWithGemini: vi.fn(),
}))

vi.mock('@/lib/env-validation', () => ({
  validateEnv: vi.fn(),
}))

vi.mock('@/lib/rate-limit', () => ({
  checkSiteGenerationRateLimit: vi.fn(),
  createRateLimitHeaders: vi.fn(() => ({})),
}))

vi.mock('@/lib/security', () => ({
  validateAuthentication: vi.fn(),
  validateRequest: vi.fn(),
  validationSchemas: {
    siteBrief: { safeParse: vi.fn() },
    brandName: { safeParse: vi.fn() },
    styleKeywords: { safeParse: vi.fn() },
  },
  sanitize: {
    string: vi.fn((str) => str.trim()),
  },
  createSecureResponse: vi.fn((data, status = 200, headers = {}) => 
    new Response(JSON.stringify(data), { status, headers })
  ),
}))

import { prisma } from '@/lib/prisma'
import { generateSiteWithGemini } from '@/lib/gemini'
import { checkSiteGenerationRateLimit } from '@/lib/rate-limit'
import { validateAuthentication, validateRequest, createSecureResponse } from '@/lib/security'

describe('Site Generation API', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('POST /api/generate-site', () => {
    const mockUser = {
      id: 'user123',
      email: 'test@example.com',
    }

    const mockGeminiResponse = {
      site: {
        name: 'Test Shop',
        theme: {
          colors: ['#000000', '#ffffff'],
          tone: 'modern',
          mood: ['elegant', 'minimal'],
        },
      },
      page: {
        title: 'Welcome to Test Shop',
        sections: [
          {
            type: 'Hero',
            data: {
              headline: 'Welcome to our store',
              subtext: 'Find amazing products',
            },
          },
          {
            type: 'ProductGrid',
            data: {
              title: 'Featured Products',
            },
          },
        ],
      },
      seedProducts: [
        {
          title: 'Test Product',
          price: 29.99,
          category: 'Electronics',
          imageUrl: 'https://example.com/image.jpg',
        },
      ],
    }

    const mockSite = {
      id: 'site123',
      name: 'Test Shop',
      slug: 'test-shop',
      status: 'DRAFT',
    }

    it('should successfully generate a new site', async () => {
      // Arrange
      vi.mocked(validateAuthentication).mockResolvedValue({
        success: true,
        user: mockUser,
      })

      vi.mocked(validateRequest).mockResolvedValue({
        success: true,
        data: {
          brief: 'A test shopping site',
          brandName: 'Test Brand',
          styleKeywords: 'modern, elegant',
        },
      })

      vi.mocked(checkSiteGenerationRateLimit).mockResolvedValue({
        allowed: true,
        remaining: 2,
        resetTime: new Date(),
      })

      vi.mocked(generateSiteWithGemini).mockResolvedValue(mockGeminiResponse)
      vi.mocked(prisma.site.findUnique).mockResolvedValue(null) // No existing slug

      vi.mocked(prisma.$transaction).mockImplementation(async (callback) => {
        return callback({
          site: {
            create: vi.fn().mockResolvedValue(mockSite),
          },
          generationJob: {
            create: vi.fn().mockResolvedValue({ id: 'job123' }),
          },
          page: {
            create: vi.fn().mockResolvedValue({ id: 'page123' }),
          },
          section: {
            create: vi.fn().mockResolvedValue({ id: 'section123' }),
          },
          product: {
            create: vi.fn().mockResolvedValue({ id: 'product123' }),
          },
        })
      })

      const request = new NextRequest('http://localhost:3000/api/generate-site', {
        method: 'POST',
        body: JSON.stringify({
          brief: 'A test shopping site',
          brandName: 'Test Brand',
          styleKeywords: 'modern, elegant',
        }),
      })

      // Act
      const response = await generateSiteHandler(request)

      // Assert
      expect(createSecureResponse).toHaveBeenCalledWith(
        {
          success: true,
          site: {
            id: mockSite.id,
            name: mockSite.name,
            slug: mockSite.slug,
            status: mockSite.status,
          },
        },
        200,
        expect.any(Object)
      )
      expect(generateSiteWithGemini).toHaveBeenCalledWith({
        brief: 'A test shopping site',
        brandName: 'Test Brand',
        styleKeywords: 'modern, elegant',
      })
    })

    it('should reject unauthenticated requests', async () => {
      // Arrange
      vi.mocked(validateAuthentication).mockResolvedValue({
        success: false,
        error: '인증이 필요합니다',
        statusCode: 401,
      })

      const request = new NextRequest('http://localhost:3000/api/generate-site', {
        method: 'POST',
        body: JSON.stringify({
          brief: 'A test shopping site',
        }),
      })

      // Act
      const response = await generateSiteHandler(request)

      // Assert
      expect(createSecureResponse).toHaveBeenCalledWith(
        { error: '인증이 필요합니다' },
        401
      )
    })

    it('should reject requests when rate limit exceeded', async () => {
      // Arrange
      vi.mocked(validateAuthentication).mockResolvedValue({
        success: true,
        user: mockUser,
      })

      vi.mocked(validateRequest).mockResolvedValue({
        success: true,
        data: {
          brief: 'A test shopping site',
        },
      })

      vi.mocked(checkSiteGenerationRateLimit).mockResolvedValue({
        allowed: false,
        remaining: 0,
        resetTime: new Date(),
        error: '시간당 사이트 생성 제한을 초과했습니다',
      })

      const request = new NextRequest('http://localhost:3000/api/generate-site', {
        method: 'POST',
        body: JSON.stringify({
          brief: 'A test shopping site',
        }),
      })

      // Act
      const response = await generateSiteHandler(request)

      // Assert
      expect(createSecureResponse).toHaveBeenCalledWith(
        { error: '시간당 사이트 생성 제한을 초과했습니다' },
        429,
        expect.any(Object)
      )
    })

    it('should reject invalid input data', async () => {
      // Arrange
      vi.mocked(validateAuthentication).mockResolvedValue({
        success: true,
        user: mockUser,
      })

      vi.mocked(validateRequest).mockResolvedValue({
        success: false,
        error: '사이트 설명은 최소 10자 이상이어야 합니다',
        statusCode: 400,
      })

      const request = new NextRequest('http://localhost:3000/api/generate-site', {
        method: 'POST',
        body: JSON.stringify({
          brief: 'short', // Too short
        }),
      })

      // Act
      const response = await generateSiteHandler(request)

      // Assert
      expect(createSecureResponse).toHaveBeenCalledWith(
        { error: '사이트 설명은 최소 10자 이상이어야 합니다' },
        400
      )
    })

    it('should handle Gemini API failures', async () => {
      // Arrange
      vi.mocked(validateAuthentication).mockResolvedValue({
        success: true,
        user: mockUser,
      })

      vi.mocked(validateRequest).mockResolvedValue({
        success: true,
        data: {
          brief: 'A test shopping site',
        },
      })

      vi.mocked(checkSiteGenerationRateLimit).mockResolvedValue({
        allowed: true,
        remaining: 2,
        resetTime: new Date(),
      })

      vi.mocked(generateSiteWithGemini).mockRejectedValue(new Error('Gemini API error'))

      const request = new NextRequest('http://localhost:3000/api/generate-site', {
        method: 'POST',
        body: JSON.stringify({
          brief: 'A test shopping site',
        }),
      })

      // Act
      const response = await generateSiteHandler(request)

      // Assert
      expect(createSecureResponse).toHaveBeenCalledWith(
        { error: '사이트 생성 중 오류가 발생했습니다' },
        500
      )
    })

    it('should generate unique slug when duplicate exists', async () => {
      // Arrange
      vi.mocked(validateAuthentication).mockResolvedValue({
        success: true,
        user: mockUser,
      })

      vi.mocked(validateRequest).mockResolvedValue({
        success: true,
        data: {
          brief: 'A test shopping site',
          brandName: 'Test Shop',
        },
      })

      vi.mocked(checkSiteGenerationRateLimit).mockResolvedValue({
        allowed: true,
        remaining: 2,
        resetTime: new Date(),
      })

      vi.mocked(generateSiteWithGemini).mockResolvedValue(mockGeminiResponse)
      
      // Mock existing slug
      vi.mocked(prisma.site.findUnique)
        .mockResolvedValueOnce({ id: 'existing' }) // First call finds existing
        .mockResolvedValueOnce(null) // Second call finds no conflict

      vi.mocked(prisma.$transaction).mockImplementation(async (callback) => {
        return callback({
          site: {
            create: vi.fn().mockResolvedValue({
              ...mockSite,
              slug: 'test-shop-1', // Should have incremented suffix
            }),
          },
          generationJob: {
            create: vi.fn().mockResolvedValue({ id: 'job123' }),
          },
          page: {
            create: vi.fn().mockResolvedValue({ id: 'page123' }),
          },
          section: {
            create: vi.fn().mockResolvedValue({ id: 'section123' }),
          },
          product: {
            create: vi.fn().mockResolvedValue({ id: 'product123' }),
          },
        })
      })

      const request = new NextRequest('http://localhost:3000/api/generate-site', {
        method: 'POST',
        body: JSON.stringify({
          brief: 'A test shopping site',
          brandName: 'Test Shop',
        }),
      })

      // Act
      const response = await generateSiteHandler(request)

      // Assert
      expect(prisma.site.findUnique).toHaveBeenCalledTimes(2)
      expect(createSecureResponse).toHaveBeenCalledWith(
        expect.objectContaining({
          success: true,
          site: expect.objectContaining({
            slug: 'test-shop-1',
          }),
        }),
        200,
        expect.any(Object)
      )
    })
  })
})