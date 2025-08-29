import React from 'react'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { NextRequest } from 'next/server'
import { DELETE } from '@/app/api/sites/[siteId]/route'
import { getServerSession } from 'next-auth'

// Mock NextAuth
vi.mock('next-auth', () => ({
  getServerSession: vi.fn(),
}))

// Mock auth options
vi.mock('@/app/api/auth/[...nextauth]/route', () => ({
  authOptions: {},
}))

// Mock Prisma
vi.mock('@/lib/prisma', () => ({
  prisma: {
    site: {
      findUnique: vi.fn(),
      delete: vi.fn(),
    },
    $transaction: vi.fn(),
  },
}))

import { prisma } from '@/lib/prisma'

describe('Enhanced Permission Verification and Error Handling', () => {
  const mockGetServerSession = getServerSession as any
  const mockPrisma = prisma as any

  beforeEach(() => {
    vi.clearAllMocks()
    mockGetServerSession.mockClear()
    mockPrisma.site.findUnique.mockClear()
    mockPrisma.$transaction.mockClear()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  describe('Site Deletion API Permission Tests', () => {
    it('should handle unauthorized deletion attempts', async () => {
      // Mock no session
      mockGetServerSession.mockResolvedValue(null)

      const request = new NextRequest('http://localhost:3000/api/sites/test-site', {
        method: 'DELETE',
      })

      const response = await DELETE(request, { params: Promise.resolve({ siteId: 'test-site' }) })
      const data = await response.json()

      expect(response.status).toBe(401)
      expect(data.error).toBe('인증이 필요합니다.')
    })

    it('should handle site not found scenarios', async () => {
      // Mock authenticated session
      mockGetServerSession.mockResolvedValue({
        user: { email: 'test@example.com' }
      })

      // Mock site not found
      mockPrisma.site.findUnique.mockResolvedValue(null)

      const request = new NextRequest('http://localhost:3000/api/sites/nonexistent-site', {
        method: 'DELETE',
      })

      const response = await DELETE(request, { params: Promise.resolve({ siteId: 'nonexistent-site' }) })
      const data = await response.json()

      expect(response.status).toBe(404)
      expect(data.error).toBe('사이트를 찾을 수 없습니다.')
    })

    it('should handle cross-user site access attempts', async () => {
      // Mock authenticated session
      mockGetServerSession.mockResolvedValue({
        user: { email: 'user1@example.com' }
      })

      // Mock site owned by different user
      mockPrisma.site.findUnique.mockResolvedValue({
        id: 'test-site',
        ownerId: 'user2-id',
        name: 'Test Site',
        owner: { email: 'user2@example.com' }
      })

      const request = new NextRequest('http://localhost:3000/api/sites/test-site', {
        method: 'DELETE',
      })

      const response = await DELETE(request, { params: Promise.resolve({ siteId: 'test-site' }) })
      const data = await response.json()

      expect(response.status).toBe(403)
      expect(data.error).toBe('이 사이트를 삭제할 권한이 없습니다.')
    })

    it('should handle successful deletion with proper ownership', async () => {
      // Mock authenticated session
      mockGetServerSession.mockResolvedValue({
        user: { email: 'owner@example.com' }
      })

      // Mock site owned by the user
      const mockSite = {
        id: 'test-site',
        ownerId: 'owner-id',
        name: 'Test Site',
        owner: { email: 'owner@example.com' }
      }

      mockPrisma.site.findUnique.mockResolvedValue(mockSite)
      mockPrisma.$transaction.mockImplementation(async (callback) => {
        return await callback({
          site: {
            delete: vi.fn().mockResolvedValue(mockSite)
          }
        })
      })

      const request = new NextRequest('http://localhost:3000/api/sites/test-site', {
        method: 'DELETE',
      })

      const response = await DELETE(request, { params: Promise.resolve({ siteId: 'test-site' }) })
      const data = await response.json()

      expect(response.status).toBe(200)
      expect(data.message).toBe('사이트가 성공적으로 삭제되었습니다.')
      expect(data.deletedSite.id).toBe('test-site')
      expect(data.deletedSite.name).toBe('Test Site')
    })

    it('should handle database transaction failures', async () => {
      // Mock authenticated session
      mockGetServerSession.mockResolvedValue({
        user: { email: 'owner@example.com' }
      })

      // Mock site owned by the user
      mockPrisma.site.findUnique.mockResolvedValue({
        id: 'test-site',
        ownerId: 'owner-id',
        name: 'Test Site',
        owner: { email: 'owner@example.com' }
      })

      // Mock transaction failure
      mockPrisma.$transaction.mockRejectedValue(new Error('Database connection failed'))

      const request = new NextRequest('http://localhost:3000/api/sites/test-site', {
        method: 'DELETE',
      })

      const response = await DELETE(request, { params: Promise.resolve({ siteId: 'test-site' }) })
      const data = await response.json()

      expect(response.status).toBe(500)
      expect(data.error).toBe('사이트 삭제에 실패했습니다.')
    })

    it('should handle malformed session data', async () => {
      // Mock session with missing email
      mockGetServerSession.mockResolvedValue({
        user: { name: 'Test User' } // No email
      })

      const request = new NextRequest('http://localhost:3000/api/sites/test-site', {
        method: 'DELETE',
      })

      const response = await DELETE(request, { params: Promise.resolve({ siteId: 'test-site' }) })
      const data = await response.json()

      expect(response.status).toBe(401)
      expect(data.error).toBe('인증이 필요합니다.')
    })

    it('should handle empty or invalid site IDs', async () => {
      // Mock authenticated session
      mockGetServerSession.mockResolvedValue({
        user: { email: 'test@example.com' }
      })

      // Mock site not found for empty ID
      mockPrisma.site.findUnique.mockResolvedValue(null)

      const request = new NextRequest('http://localhost:3000/api/sites/', {
        method: 'DELETE',
      })

      const response = await DELETE(request, { params: Promise.resolve({ siteId: '' }) })
      const data = await response.json()

      expect(response.status).toBe(404)
      expect(data.error).toBe('사이트를 찾을 수 없습니다.')
    })

    it('should handle concurrent deletion attempts', async () => {
      // Mock authenticated session
      mockGetServerSession.mockResolvedValue({
        user: { email: 'owner@example.com' }
      })

      // Mock site owned by the user
      const mockSite = {
        id: 'test-site',
        ownerId: 'owner-id',
        name: 'Test Site',
        owner: { email: 'owner@example.com' }
      }

      mockPrisma.site.findUnique.mockResolvedValue(mockSite)

      // First call succeeds
      mockPrisma.$transaction.mockResolvedValueOnce(mockSite)
      
      // Second call fails (already deleted)
      mockPrisma.$transaction.mockRejectedValueOnce(new Error('Record not found'))

      const request1 = new NextRequest('http://localhost:3000/api/sites/test-site', {
        method: 'DELETE',
      })
      const request2 = new NextRequest('http://localhost:3000/api/sites/test-site', {
        method: 'DELETE',
      })

      const [response1, response2] = await Promise.all([
        DELETE(request1, { params: Promise.resolve({ siteId: 'test-site' }) }),
        DELETE(request2, { params: Promise.resolve({ siteId: 'test-site' }) })
      ])

      expect(response1.status).toBe(200)
      expect(response2.status).toBe(500) // Transaction failure
    })

    it('should handle session expiration during operation', async () => {
      // Mock session that expires during the operation
      mockGetServerSession.mockRejectedValue(new Error('Session expired'))

      const request = new NextRequest('http://localhost:3000/api/sites/test-site', {
        method: 'DELETE',
      })

      const response = await DELETE(request, { params: Promise.resolve({ siteId: 'test-site' }) })
      const data = await response.json()

      expect(response.status).toBe(500)
      expect(data.error).toBe('사이트 삭제에 실패했습니다.')
    })

    it('should handle database connection timeout', async () => {
      // Mock authenticated session
      mockGetServerSession.mockResolvedValue({
        user: { email: 'owner@example.com' }
      })

      // Mock database timeout
      mockPrisma.site.findUnique.mockRejectedValue(new Error('Connection timeout'))

      const request = new NextRequest('http://localhost:3000/api/sites/test-site', {
        method: 'DELETE',
      })

      const response = await DELETE(request, { params: Promise.resolve({ siteId: 'test-site' }) })
      const data = await response.json()

      expect(response.status).toBe(500)
      expect(data.error).toBe('사이트 삭제에 실패했습니다.')
    })

    it('should validate site ownership with exact email match', async () => {
      // Mock authenticated session
      mockGetServerSession.mockResolvedValue({
        user: { email: 'Test@Example.com' } // Different case
      })

      // Mock site with different case email
      mockPrisma.site.findUnique.mockResolvedValue({
        id: 'test-site',
        ownerId: 'owner-id',
        name: 'Test Site',
        owner: { email: 'test@example.com' } // Different case
      })

      const request = new NextRequest('http://localhost:3000/api/sites/test-site', {
        method: 'DELETE',
      })

      const response = await DELETE(request, { params: Promise.resolve({ siteId: 'test-site' }) })
      const data = await response.json()

      // Should fail due to case-sensitive email comparison
      expect(response.status).toBe(403)
      expect(data.error).toBe('이 사이트를 삭제할 권한이 없습니다.')
    })

    it('should handle null owner relationship', async () => {
      // Mock authenticated session
      mockGetServerSession.mockResolvedValue({
        user: { email: 'test@example.com' }
      })

      // Mock site with null owner
      mockPrisma.site.findUnique.mockResolvedValue({
        id: 'test-site',
        ownerId: 'owner-id',
        name: 'Test Site',
        owner: null // Null owner relationship
      })

      const request = new NextRequest('http://localhost:3000/api/sites/test-site', {
        method: 'DELETE',
      })

      const response = await DELETE(request, { params: Promise.resolve({ siteId: 'test-site' }) })

      // Should handle gracefully - either 403 or 500 is acceptable
      expect([403, 500]).toContain(response.status)
    })

    it('should handle params promise rejection', async () => {
      // Mock authenticated session
      mockGetServerSession.mockResolvedValue({
        user: { email: 'test@example.com' }
      })

      const request = new NextRequest('http://localhost:3000/api/sites/test-site', {
        method: 'DELETE',
      })

      // Test with rejected params promise
      const response = await DELETE(request, { params: Promise.reject(new Error('Params error')) })
      const data = await response.json()

      expect(response.status).toBe(500)
      expect(data.error).toBe('사이트 삭제에 실패했습니다.')
    })

    it('should handle very long site IDs', async () => {
      // Mock authenticated session
      mockGetServerSession.mockResolvedValue({
        user: { email: 'test@example.com' }
      })

      const longSiteId = 'a'.repeat(1000)
      mockPrisma.site.findUnique.mockResolvedValue(null)

      const request = new NextRequest(`http://localhost:3000/api/sites/${longSiteId}`, {
        method: 'DELETE',
      })

      const response = await DELETE(request, { params: Promise.resolve({ siteId: longSiteId }) })
      const data = await response.json()

      expect(response.status).toBe(404)
      expect(data.error).toBe('사이트를 찾을 수 없습니다.')
      expect(mockPrisma.site.findUnique).toHaveBeenCalledWith({
        where: { id: longSiteId },
        select: { 
          id: true, 
          ownerId: true, 
          name: true,
          owner: {
            select: { email: true }
          }
        }
      })
    })

    it('should handle special characters in site ID', async () => {
      // Mock authenticated session
      mockGetServerSession.mockResolvedValue({
        user: { email: 'test@example.com' }
      })

      const specialSiteId = 'site-123!@#$%^&*()'
      mockPrisma.site.findUnique.mockResolvedValue(null)

      const request = new NextRequest(`http://localhost:3000/api/sites/${encodeURIComponent(specialSiteId)}`, {
        method: 'DELETE',
      })

      const response = await DELETE(request, { params: Promise.resolve({ siteId: specialSiteId }) })
      const data = await response.json()

      expect(response.status).toBe(404)
      expect(data.error).toBe('사이트를 찾을 수 없습니다.')
    })
  })

  describe('Error Handling Edge Cases', () => {
    it('should handle prisma client initialization errors', async () => {
      // Mock authenticated session
      mockGetServerSession.mockResolvedValue({
        user: { email: 'test@example.com' }
      })

      // Mock prisma initialization error
      mockPrisma.site.findUnique.mockRejectedValue(new Error('Prisma client not initialized'))

      const request = new NextRequest('http://localhost:3000/api/sites/test-site', {
        method: 'DELETE',
      })

      const response = await DELETE(request, { params: Promise.resolve({ siteId: 'test-site' }) })
      const data = await response.json()

      expect(response.status).toBe(500)
      expect(data.error).toBe('사이트 삭제에 실패했습니다.')
    })

    it('should handle database deadlock scenarios', async () => {
      // Mock authenticated session
      mockGetServerSession.mockResolvedValue({
        user: { email: 'owner@example.com' }
      })

      // Mock site owned by the user
      mockPrisma.site.findUnique.mockResolvedValue({
        id: 'test-site',
        ownerId: 'owner-id',
        name: 'Test Site',
        owner: { email: 'owner@example.com' }
      })

      // Mock deadlock error
      mockPrisma.$transaction.mockRejectedValue(new Error('Deadlock detected'))

      const request = new NextRequest('http://localhost:3000/api/sites/test-site', {
        method: 'DELETE',
      })

      const response = await DELETE(request, { params: Promise.resolve({ siteId: 'test-site' }) })
      const data = await response.json()

      expect(response.status).toBe(500)
      expect(data.error).toBe('사이트 삭제에 실패했습니다.')
    })

    it('should handle foreign key constraint violations', async () => {
      // Mock authenticated session
      mockGetServerSession.mockResolvedValue({
        user: { email: 'owner@example.com' }
      })

      // Mock site owned by the user
      mockPrisma.site.findUnique.mockResolvedValue({
        id: 'test-site',
        ownerId: 'owner-id',
        name: 'Test Site',
        owner: { email: 'owner@example.com' }
      })

      // Mock foreign key constraint error
      mockPrisma.$transaction.mockRejectedValue(new Error('Foreign key constraint violation'))

      const request = new NextRequest('http://localhost:3000/api/sites/test-site', {
        method: 'DELETE',
      })

      const response = await DELETE(request, { params: Promise.resolve({ siteId: 'test-site' }) })
      const data = await response.json()

      expect(response.status).toBe(500)
      expect(data.error).toBe('사이트 삭제에 실패했습니다.')
    })

    it('should handle transaction timeout', async () => {
      // Mock authenticated session
      mockGetServerSession.mockResolvedValue({
        user: { email: 'owner@example.com' }
      })

      // Mock site owned by the user
      mockPrisma.site.findUnique.mockResolvedValue({
        id: 'test-site',
        ownerId: 'owner-id',
        name: 'Test Site',
        owner: { email: 'owner@example.com' }
      })

      // Mock transaction timeout
      mockPrisma.$transaction.mockRejectedValue(new Error('Transaction timeout'))

      const request = new NextRequest('http://localhost:3000/api/sites/test-site', {
        method: 'DELETE',
      })

      const response = await DELETE(request, { params: Promise.resolve({ siteId: 'test-site' }) })
      const data = await response.json()

      expect(response.status).toBe(500)
      expect(data.error).toBe('사이트 삭제에 실패했습니다.')
    })

    it('should handle connection pool exhaustion', async () => {
      // Mock authenticated session
      mockGetServerSession.mockResolvedValue({
        user: { email: 'test@example.com' }
      })

      // Mock connection pool exhaustion
      mockPrisma.site.findUnique.mockRejectedValue(new Error('Connection pool exhausted'))

      const request = new NextRequest('http://localhost:3000/api/sites/test-site', {
        method: 'DELETE',
      })

      const response = await DELETE(request, { params: Promise.resolve({ siteId: 'test-site' }) })
      const data = await response.json()

      expect(response.status).toBe(500)
      expect(data.error).toBe('사이트 삭제에 실패했습니다.')
    })
  })

  describe('Security and Validation', () => {
    it('should handle whitespace-only site IDs', async () => {
      // Mock authenticated session
      mockGetServerSession.mockResolvedValue({
        user: { email: 'test@example.com' }
      })

      mockPrisma.site.findUnique.mockResolvedValue(null)

      const request = new NextRequest('http://localhost:3000/api/sites/   ', {
        method: 'DELETE',
      })

      const response = await DELETE(request, { params: Promise.resolve({ siteId: '   ' }) })
      const data = await response.json()

      expect(response.status).toBe(404)
      expect(data.error).toBe('사이트를 찾을 수 없습니다.')
    })

    it('should handle undefined session user', async () => {
      // Mock session with undefined user
      mockGetServerSession.mockResolvedValue({
        user: undefined
      })

      const request = new NextRequest('http://localhost:3000/api/sites/test-site', {
        method: 'DELETE',
      })

      const response = await DELETE(request, { params: Promise.resolve({ siteId: 'test-site' }) })
      const data = await response.json()

      expect(response.status).toBe(401)
      expect(data.error).toBe('인증이 필요합니다.')
    })

    it('should handle session with null user email', async () => {
      // Mock session with null email
      mockGetServerSession.mockResolvedValue({
        user: { email: null }
      })

      const request = new NextRequest('http://localhost:3000/api/sites/test-site', {
        method: 'DELETE',
      })

      const response = await DELETE(request, { params: Promise.resolve({ siteId: 'test-site' }) })
      const data = await response.json()

      expect(response.status).toBe(401)
      expect(data.error).toBe('인증이 필요합니다.')
    })

    it('should handle session with undefined email', async () => {
      // Mock session with undefined email
      mockGetServerSession.mockResolvedValue({
        user: { email: undefined }
      })

      const request = new NextRequest('http://localhost:3000/api/sites/test-site', {
        method: 'DELETE',
      })

      const response = await DELETE(request, { params: Promise.resolve({ siteId: 'test-site' }) })
      const data = await response.json()

      expect(response.status).toBe(401)
      expect(data.error).toBe('인증이 필요합니다.')
    })

    it('should handle site with missing owner email', async () => {
      // Mock authenticated session
      mockGetServerSession.mockResolvedValue({
        user: { email: 'test@example.com' }
      })

      // Mock site with owner but no email
      mockPrisma.site.findUnique.mockResolvedValue({
        id: 'test-site',
        ownerId: 'owner-id',
        name: 'Test Site',
        owner: { email: null }
      })

      const request = new NextRequest('http://localhost:3000/api/sites/test-site', {
        method: 'DELETE',
      })

      const response = await DELETE(request, { params: Promise.resolve({ siteId: 'test-site' }) })
      const data = await response.json()

      expect(response.status).toBe(403)
      expect(data.error).toBe('이 사이트를 삭제할 권한이 없습니다.')
    })
  })
})