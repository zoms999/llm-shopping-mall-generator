import { describe, it, expect, vi, beforeEach } from 'vitest'
import { NextRequest } from 'next/server'
import { POST as registerHandler } from '@/app/api/auth/register/route'
import bcrypt from 'bcryptjs'

// Mock dependencies
vi.mock('@/lib/prisma', () => ({
  prisma: {
    user: {
      findUnique: vi.fn(),
      create: vi.fn(),
    },
  },
}))

vi.mock('@/lib/env-validation', () => ({
  validateEnv: vi.fn(),
}))

vi.mock('@/lib/rate-limit', () => ({
  checkAuthRateLimit: vi.fn(),
  createRateLimitHeaders: vi.fn(() => ({})),
}))

vi.mock('@/lib/security', () => ({
  validateRequest: vi.fn(),
  validationSchemas: {
    email: { safeParse: vi.fn() },
    password: { safeParse: vi.fn() },
  },
  sanitize: {
    email: vi.fn((email) => email.toLowerCase()),
  },
  createSecureResponse: vi.fn((data, status = 200, headers = {}) => 
    new Response(JSON.stringify(data), { status, headers })
  ),
}))

vi.mock('bcryptjs', () => ({
  default: {
    hash: vi.fn(),
  },
}))

import { prisma } from '@/lib/prisma'
import { checkAuthRateLimit } from '@/lib/rate-limit'
import { validateRequest, createSecureResponse } from '@/lib/security'

describe('Authentication API', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('POST /api/auth/register', () => {
    it('should successfully register a new user', async () => {
      // Arrange
      const mockUser = {
        id: 'user123',
        email: 'test@example.com',
        createdAt: '2025-08-27T23:15:22.089Z',
      }

      vi.mocked(validateRequest).mockResolvedValue({
        success: true,
        data: {
          email: 'test@example.com',
          password: 'password123',
        },
      })

      vi.mocked(checkAuthRateLimit).mockReturnValue({
        allowed: true,
        remaining: 4,
        resetTime: new Date(),
      })

      vi.mocked(prisma.user.findUnique).mockResolvedValue(null)
      vi.mocked(bcrypt.hash).mockResolvedValue('hashedPassword')
      vi.mocked(prisma.user.create).mockResolvedValue(mockUser)

      const request = new NextRequest('http://localhost:3000/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          email: 'test@example.com',
          password: 'password123',
        }),
      })

      // Act
      const response = await registerHandler(request)
      const data = await response.json()

      // Assert
      expect(response.status).toBe(201)
      expect(data.message).toBe('회원가입이 완료되었습니다')
      expect(data.user).toEqual(mockUser)
      expect(prisma.user.create).toHaveBeenCalledWith({
        data: {
          email: 'test@example.com',
          passwordHash: 'hashedPassword',
        },
        select: {
          id: true,
          email: true,
          createdAt: true,
        },
      })
    })

    it('should reject registration with existing email', async () => {
      // Arrange
      const existingUser = {
        id: 'user123',
        email: 'test@example.com',
        passwordHash: 'hashedPassword',
      }

      vi.mocked(validateRequest).mockResolvedValue({
        success: true,
        data: {
          email: 'test@example.com',
          password: 'password123',
        },
      })

      vi.mocked(checkAuthRateLimit).mockReturnValue({
        allowed: true,
        remaining: 4,
        resetTime: new Date(),
      })

      vi.mocked(prisma.user.findUnique).mockResolvedValue(existingUser)

      const request = new NextRequest('http://localhost:3000/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          email: 'test@example.com',
          password: 'password123',
        }),
      })

      // Act
      const response = await registerHandler(request)

      // Assert
      expect(createSecureResponse).toHaveBeenCalledWith(
        { error: '이미 존재하는 계정입니다' },
        409,
        expect.any(Object)
      )
    })

    it('should reject registration when rate limit exceeded', async () => {
      // Arrange
      vi.mocked(validateRequest).mockResolvedValue({
        success: true,
        data: {
          email: 'test@example.com',
          password: 'password123',
        },
      })

      vi.mocked(checkAuthRateLimit).mockReturnValue({
        allowed: false,
        remaining: 0,
        resetTime: new Date(),
        error: '요청 제한을 초과했습니다',
      })

      const request = new NextRequest('http://localhost:3000/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          email: 'test@example.com',
          password: 'password123',
        }),
      })

      // Act
      const response = await registerHandler(request)

      // Assert
      expect(createSecureResponse).toHaveBeenCalledWith(
        { error: '요청 제한을 초과했습니다' },
        429,
        expect.any(Object)
      )
    })

    it('should reject invalid input data', async () => {
      // Arrange
      vi.mocked(validateRequest).mockResolvedValue({
        success: false,
        error: '입력 데이터가 유효하지 않습니다',
        statusCode: 400,
      })

      const request = new NextRequest('http://localhost:3000/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          email: 'invalid-email',
          password: '123', // Too short
        }),
      })

      // Act
      const response = await registerHandler(request)

      // Assert
      expect(createSecureResponse).toHaveBeenCalledWith(
        { error: '입력 데이터가 유효하지 않습니다' },
        400
      )
    })

    it('should handle database errors gracefully', async () => {
      // Arrange
      vi.mocked(validateRequest).mockResolvedValue({
        success: true,
        data: {
          email: 'test@example.com',
          password: 'password123',
        },
      })

      vi.mocked(checkAuthRateLimit).mockReturnValue({
        allowed: true,
        remaining: 4,
        resetTime: new Date(),
      })

      vi.mocked(prisma.user.findUnique).mockRejectedValue(new Error('Database error'))

      const request = new NextRequest('http://localhost:3000/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          email: 'test@example.com',
          password: 'password123',
        }),
      })

      // Act
      const response = await registerHandler(request)

      // Assert
      expect(createSecureResponse).toHaveBeenCalledWith(
        { error: '서버 오류가 발생했습니다. 잠시 후 다시 시도해주세요' },
        500
      )
    })
  })
})