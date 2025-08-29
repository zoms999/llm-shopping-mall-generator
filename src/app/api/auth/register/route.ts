import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import bcrypt from 'bcryptjs'
import { prisma } from '@/lib/prisma'
import { validateEnv } from '@/lib/env-validation'
import { checkAuthRateLimit, createRateLimitHeaders } from '@/lib/rate-limit'
import { 
  validateRequest,
  validationSchemas,
  sanitize,
  createSecureResponse 
} from '@/lib/security'

// Validate environment variables on module load
validateEnv()

// Enhanced registration schema
const registerSchema = z.object({
  email: validationSchemas.email,
  password: validationSchemas.password
})

export async function POST(request: NextRequest) {
  try {
    // Enhanced input validation
    const inputResult = await validateRequest(request, registerSchema)
    if (!inputResult.success) {
      return createSecureResponse(
        { error: inputResult.error },
        inputResult.statusCode
      )
    }
    
    // Sanitize input data
    const email = sanitize.email(inputResult.data.email)
    const password = inputResult.data.password

    // Check registration rate limit by email
    const rateLimitResult = checkAuthRateLimit(email)
    if (!rateLimitResult.allowed) {
      return createSecureResponse(
        { error: rateLimitResult.error },
        429,
        createRateLimitHeaders(rateLimitResult)
      )
    }
    
    // Check if user already exists
    const existingUser = await prisma.user.findUnique({
      where: { email }
    })
    
    if (existingUser) {
      return createSecureResponse(
        { error: '이미 존재하는 계정입니다' },
        409,
        createRateLimitHeaders(rateLimitResult)
      )
    }
    
    // Hash password
    const passwordHash = await bcrypt.hash(password, 12)
    
    // Create new user
    const user = await prisma.user.create({
      data: {
        email,
        passwordHash
      },
      select: {
        id: true,
        email: true,
        createdAt: true
      }
    })
    
    return createSecureResponse(
      { 
        message: '회원가입이 완료되었습니다',
        user 
      },
      201,
      createRateLimitHeaders(rateLimitResult)
    )
    
  } catch (error) {
    console.error('Registration error:', error)
    
    return createSecureResponse(
      { error: '서버 오류가 발생했습니다. 잠시 후 다시 시도해주세요' },
      500
    )
  }
}