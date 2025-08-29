import '@testing-library/jest-dom'
import { vi } from 'vitest'

// Mock environment variables for tests
process.env.NEXTAUTH_SECRET = 'test-secret'
process.env.NEXTAUTH_URL = 'http://localhost:3000'
process.env.DATABASE_URL = 'postgresql://test:test@localhost:5432/test'
process.env.GEMINI_API_KEY = 'test-api-key'

// Mock NextAuth
vi.mock('next-auth', () => ({
  default: vi.fn(),
}))

vi.mock('next-auth/next', () => ({
  withAuth: vi.fn((handler) => handler),
}))

// Mock Prisma
vi.mock('@/lib/prisma', () => ({
  prisma: {
    user: {
      findUnique: vi.fn(),
      create: vi.fn(),
    },
    site: {
      findMany: vi.fn(),
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
    page: {
      create: vi.fn(),
    },
    section: {
      createMany: vi.fn(),
    },
    product: {
      createMany: vi.fn(),
    },
    generationJob: {
      create: vi.fn(),
      findMany: vi.fn(),
    },
    $transaction: vi.fn(),
  },
}))

// Mock Gemini API
vi.mock('@/lib/gemini', () => ({
  generateSiteWithGemini: vi.fn(),
}))