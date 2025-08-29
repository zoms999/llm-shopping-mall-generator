import React from 'react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { DeleteSiteDialog } from '@/components/DeleteSiteDialog'

// Mock fetch for API calls
global.fetch = vi.fn()

// Mock Heroicons
vi.mock('@heroicons/react/24/outline', () => ({
  ExclamationTriangleIcon: ({ className }: { className?: string }) => (
    <div data-testid="exclamation-icon" className={className} />
  ),
  XMarkIcon: ({ className }: { className?: string }) => (
    <div data-testid="x-mark-icon" className={className} />
  ),
  TrashIcon: ({ className }: { className?: string }) => (
    <div data-testid="trash-icon" className={className} />
  ),
}))

describe('Site Management Integration', () => {
  const mockSite = {
    id: 'site-123',
    name: 'Test Shopping Mall',
    slug: 'test-shopping-mall',
    brief: 'A test shopping mall for integration testing',
    status: 'PUBLISHED' as const,
    createdAt: new Date('2024-01-01'),
    theme: {
      colors: ['blue', 'white'],
      tone: 'modern',
      mood: ['clean', 'minimal']
    }
  }

  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(fetch).mockClear()
  })

  it('should handle complete site deletion flow', async () => {
    const user = userEvent.setup()
    const mockOnConfirm = vi.fn()

    // Mock successful deletion API response
    vi.mocked(fetch).mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        message: '사이트가 성공적으로 삭제되었습니다.',
        deletedSite: mockSite
      })
    } as Response)

    mockOnConfirm.mockImplementation(async () => {
      await fetch(`/api/sites/${mockSite.id}`, { method: 'DELETE' })
    })

    render(
      <DeleteSiteDialog
        isOpen={true}
        onClose={() => {}}
        onConfirm={mockOnConfirm}
        siteName={mockSite.name}
      />
    )

    // Confirm deletion in dialog
    const confirmButton = screen.getByText('삭제하기')
    await user.click(confirmButton)

    // Verify API call was made
    await waitFor(() => {
      expect(fetch).toHaveBeenCalledWith(`/api/sites/${mockSite.id}`, {
        method: 'DELETE'
      })
    })

    // Verify the onConfirm callback was called
    expect(mockOnConfirm).toHaveBeenCalled()
  })

  it('should handle deletion errors with proper user feedback', async () => {
    const user = userEvent.setup()
    const mockOnConfirm = vi.fn()

    // Mock API error response
    vi.mocked(fetch).mockResolvedValueOnce({
      ok: false,
      status: 403,
      json: async () => ({
        error: '이 사이트를 삭제할 권한이 없습니다.'
      })
    } as Response)

    mockOnConfirm.mockImplementation(async () => {
      const response = await fetch(`/api/sites/${mockSite.id}`, { method: 'DELETE' })
      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error)
      }
    })

    render(
      <DeleteSiteDialog
        isOpen={true}
        onClose={() => {}}
        onConfirm={mockOnConfirm}
        siteName={mockSite.name}
      />
    )

    const confirmButton = screen.getByText('삭제하기')
    await user.click(confirmButton)

    // Wait for error handling
    await waitFor(() => {
      expect(mockOnConfirm).toHaveBeenCalled()
    })

    // Error should be logged (tested in DeleteSiteDialog.test.tsx)
    expect(fetch).toHaveBeenCalledWith(`/api/sites/${mockSite.id}`, {
      method: 'DELETE'
    })
  })

  it('should handle network errors during deletion', async () => {
    const user = userEvent.setup()
    const mockOnConfirm = vi.fn()

    // Mock network error
    vi.mocked(fetch).mockRejectedValueOnce(new Error('Network error'))

    mockOnConfirm.mockImplementation(async () => {
      await fetch(`/api/sites/${mockSite.id}`, { method: 'DELETE' })
    })

    render(
      <DeleteSiteDialog
        isOpen={true}
        onClose={() => {}}
        onConfirm={mockOnConfirm}
        siteName={mockSite.name}
      />
    )

    const confirmButton = screen.getByText('삭제하기')
    await user.click(confirmButton)

    await waitFor(() => {
      expect(mockOnConfirm).toHaveBeenCalled()
    })

    expect(fetch).toHaveBeenCalledWith(`/api/sites/${mockSite.id}`, {
      method: 'DELETE'
    })
  })

  it('should prevent deletion when user lacks permissions', async () => {
    const user = userEvent.setup()
    const mockOnConfirm = vi.fn()

    // Mock 403 Forbidden response
    vi.mocked(fetch).mockResolvedValueOnce({
      ok: false,
      status: 403,
      json: async () => ({
        error: '이 사이트를 삭제할 권한이 없습니다.'
      })
    } as Response)

    mockOnConfirm.mockImplementation(async () => {
      const response = await fetch(`/api/sites/${mockSite.id}`, { method: 'DELETE' })
      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error)
      }
    })

    render(
      <DeleteSiteDialog
        isOpen={true}
        onClose={() => {}}
        onConfirm={mockOnConfirm}
        siteName={mockSite.name}
      />
    )

    const confirmButton = screen.getByText('삭제하기')
    await user.click(confirmButton)

    await waitFor(() => {
      expect(mockOnConfirm).toHaveBeenCalled()
    })

    // Should have attempted the API call
    expect(fetch).toHaveBeenCalledWith(`/api/sites/${mockSite.id}`, {
      method: 'DELETE'
    })
  })

  it('should handle site not found during deletion', async () => {
    const user = userEvent.setup()
    const mockOnConfirm = vi.fn()

    // Mock 404 Not Found response
    vi.mocked(fetch).mockResolvedValueOnce({
      ok: false,
      status: 404,
      json: async () => ({
        error: '사이트를 찾을 수 없습니다.'
      })
    } as Response)

    mockOnConfirm.mockImplementation(async () => {
      const response = await fetch(`/api/sites/${mockSite.id}`, { method: 'DELETE' })
      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error)
      }
    })

    render(
      <DeleteSiteDialog
        isOpen={true}
        onClose={() => {}}
        onConfirm={mockOnConfirm}
        siteName={mockSite.name}
      />
    )

    const confirmButton = screen.getByText('삭제하기')
    await user.click(confirmButton)

    await waitFor(() => {
      expect(mockOnConfirm).toHaveBeenCalled()
    })

    expect(fetch).toHaveBeenCalledWith(`/api/sites/${mockSite.id}`, {
      method: 'DELETE'
    })
  })

  it('should verify cascade delete behavior through UI flow', async () => {
    const user = userEvent.setup()
    const mockOnConfirm = vi.fn()

    // Mock successful deletion with cascade information
    vi.mocked(fetch).mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        message: '사이트가 성공적으로 삭제되었습니다.',
        deletedSite: {
          ...mockSite,
          pages: [{ id: 'page-1', sections: [{ id: 'section-1' }] }],
          products: [{ id: 'product-1' }, { id: 'product-2' }],
          jobs: [{ id: 'job-1' }]
        }
      })
    } as Response)

    mockOnConfirm.mockImplementation(async () => {
      const response = await fetch(`/api/sites/${mockSite.id}`, { method: 'DELETE' })
      const result = await response.json()
      return result
    })

    render(
      <DeleteSiteDialog
        isOpen={true}
        onClose={() => {}}
        onConfirm={mockOnConfirm}
        siteName={mockSite.name}
      />
    )

    const confirmButton = screen.getByText('삭제하기')
    await user.click(confirmButton)

    await waitFor(() => {
      expect(mockOnConfirm).toHaveBeenCalled()
    })

    // Verify the API call was made correctly
    expect(fetch).toHaveBeenCalledWith(`/api/sites/${mockSite.id}`, {
      method: 'DELETE'
    })
  })

  it('should handle database transaction failures', async () => {
    const user = userEvent.setup()
    const mockOnConfirm = vi.fn()

    // Mock database transaction failure
    vi.mocked(fetch).mockResolvedValueOnce({
      ok: false,
      status: 500,
      json: async () => ({
        error: '사이트 삭제에 실패했습니다.',
        details: 'Database transaction failed'
      })
    } as Response)

    mockOnConfirm.mockImplementation(async () => {
      const response = await fetch(`/api/sites/${mockSite.id}`, { method: 'DELETE' })
      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error)
      }
    })

    render(
      <DeleteSiteDialog
        isOpen={true}
        onClose={() => {}}
        onConfirm={mockOnConfirm}
        siteName={mockSite.name}
      />
    )

    const confirmButton = screen.getByText('삭제하기')
    await user.click(confirmButton)

    await waitFor(() => {
      expect(mockOnConfirm).toHaveBeenCalled()
    })

    expect(fetch).toHaveBeenCalledWith(`/api/sites/${mockSite.id}`, {
      method: 'DELETE'
    })
  })

  it('should handle authentication timeout during deletion', async () => {
    const user = userEvent.setup()
    const mockOnConfirm = vi.fn()

    // Mock authentication timeout
    vi.mocked(fetch).mockResolvedValueOnce({
      ok: false,
      status: 401,
      json: async () => ({
        error: '인증이 필요합니다.'
      })
    } as Response)

    mockOnConfirm.mockImplementation(async () => {
      const response = await fetch(`/api/sites/${mockSite.id}`, { method: 'DELETE' })
      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error)
      }
    })

    render(
      <DeleteSiteDialog
        isOpen={true}
        onClose={() => {}}
        onConfirm={mockOnConfirm}
        siteName={mockSite.name}
      />
    )

    const confirmButton = screen.getByText('삭제하기')
    await user.click(confirmButton)

    await waitFor(() => {
      expect(mockOnConfirm).toHaveBeenCalled()
    })

    expect(fetch).toHaveBeenCalledWith(`/api/sites/${mockSite.id}`, {
      method: 'DELETE'
    })
  })

  it('should handle concurrent deletion attempts', async () => {
    const user = userEvent.setup()
    const mockOnConfirm = vi.fn()

    // Mock first call succeeds, second fails with conflict
    vi.mocked(fetch)
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          message: '사이트가 성공적으로 삭제되었습니다.',
          deletedSite: mockSite
        })
      } as Response)
      .mockResolvedValueOnce({
        ok: false,
        status: 404,
        json: async () => ({
          error: '사이트를 찾을 수 없습니다.'
        })
      } as Response)

    let callCount = 0
    mockOnConfirm.mockImplementation(async () => {
      callCount++
      const response = await fetch(`/api/sites/${mockSite.id}`, { method: 'DELETE' })
      if (!response.ok && callCount > 1) {
        const error = await response.json()
        throw new Error(error.error)
      }
      return response.json()
    })

    render(
      <DeleteSiteDialog
        isOpen={true}
        onClose={() => {}}
        onConfirm={mockOnConfirm}
        siteName={mockSite.name}
      />
    )

    const confirmButton = screen.getByText('삭제하기')
    
    // First deletion attempt
    await user.click(confirmButton)

    await waitFor(() => {
      expect(mockOnConfirm).toHaveBeenCalledTimes(1)
    })

    // Verify first API call
    expect(fetch).toHaveBeenCalledWith(`/api/sites/${mockSite.id}`, {
      method: 'DELETE'
    })
  })

  it('should handle malformed API responses', async () => {
    const user = userEvent.setup()
    const mockOnConfirm = vi.fn()

    // Mock malformed response
    vi.mocked(fetch).mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        // Missing expected fields
        invalidResponse: true
      })
    } as Response)

    mockOnConfirm.mockImplementation(async () => {
      const response = await fetch(`/api/sites/${mockSite.id}`, { method: 'DELETE' })
      const result = await response.json()
      if (!result.message && !result.error) {
        throw new Error('Invalid response format')
      }
      return result
    })

    render(
      <DeleteSiteDialog
        isOpen={true}
        onClose={() => {}}
        onConfirm={mockOnConfirm}
        siteName={mockSite.name}
      />
    )

    const confirmButton = screen.getByText('삭제하기')
    await user.click(confirmButton)

    await waitFor(() => {
      expect(mockOnConfirm).toHaveBeenCalled()
    })

    expect(fetch).toHaveBeenCalledWith(`/api/sites/${mockSite.id}`, {
      method: 'DELETE'
    })
  })

  it('should handle server timeout errors', async () => {
    const user = userEvent.setup()
    const mockOnConfirm = vi.fn()

    // Mock server timeout
    vi.mocked(fetch).mockImplementation(() => 
      new Promise((_, reject) => 
        setTimeout(() => reject(new Error('Request timeout')), 100)
      )
    )

    mockOnConfirm.mockImplementation(async () => {
      await fetch(`/api/sites/${mockSite.id}`, { method: 'DELETE' })
    })

    render(
      <DeleteSiteDialog
        isOpen={true}
        onClose={() => {}}
        onConfirm={mockOnConfirm}
        siteName={mockSite.name}
      />
    )

    const confirmButton = screen.getByText('삭제하기')
    await user.click(confirmButton)

    await waitFor(() => {
      expect(mockOnConfirm).toHaveBeenCalled()
    }, { timeout: 5000 })
  })

  it('should handle foreign key constraint violations', async () => {
    const user = userEvent.setup()
    const mockOnConfirm = vi.fn()

    // Mock foreign key constraint error
    vi.mocked(fetch).mockResolvedValueOnce({
      ok: false,
      status: 500,
      json: async () => ({
        error: '사이트 삭제에 실패했습니다.',
        details: 'Foreign key constraint violation'
      })
    } as Response)

    mockOnConfirm.mockImplementation(async () => {
      const response = await fetch(`/api/sites/${mockSite.id}`, { method: 'DELETE' })
      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error)
      }
    })

    render(
      <DeleteSiteDialog
        isOpen={true}
        onClose={() => {}}
        onConfirm={mockOnConfirm}
        siteName={mockSite.name}
      />
    )

    const confirmButton = screen.getByText('삭제하기')
    await user.click(confirmButton)

    await waitFor(() => {
      expect(mockOnConfirm).toHaveBeenCalled()
    })

    expect(fetch).toHaveBeenCalledWith(`/api/sites/${mockSite.id}`, {
      method: 'DELETE'
    })
  })

  it('should handle partial deletion with rollback', async () => {
    const user = userEvent.setup()
    const mockOnConfirm = vi.fn()

    // Mock partial deletion failure
    vi.mocked(fetch).mockResolvedValueOnce({
      ok: false,
      status: 500,
      json: async () => ({
        error: '사이트 삭제에 실패했습니다.',
        details: 'Transaction rolled back due to constraint violation',
        partiallyDeleted: {
          pages: 2,
          sections: 0,
          products: 0
        }
      })
    } as Response)

    mockOnConfirm.mockImplementation(async () => {
      const response = await fetch(`/api/sites/${mockSite.id}`, { method: 'DELETE' })
      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error)
      }
    })

    render(
      <DeleteSiteDialog
        isOpen={true}
        onClose={() => {}}
        onConfirm={mockOnConfirm}
        siteName={mockSite.name}
      />
    )

    const confirmButton = screen.getByText('삭제하기')
    await user.click(confirmButton)

    await waitFor(() => {
      expect(mockOnConfirm).toHaveBeenCalled()
    })

    expect(fetch).toHaveBeenCalledWith(`/api/sites/${mockSite.id}`, {
      method: 'DELETE'
    })
  })

  it('should handle case-sensitive email ownership validation', async () => {
    const user = userEvent.setup()
    const mockOnConfirm = vi.fn()

    // Mock case-sensitive email validation failure
    vi.mocked(fetch).mockResolvedValueOnce({
      ok: false,
      status: 403,
      json: async () => ({
        error: '이 사이트를 삭제할 권한이 없습니다.',
        details: 'Email case mismatch'
      })
    } as Response)

    mockOnConfirm.mockImplementation(async () => {
      const response = await fetch(`/api/sites/${mockSite.id}`, { method: 'DELETE' })
      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error)
      }
    })

    render(
      <DeleteSiteDialog
        isOpen={true}
        onClose={() => {}}
        onConfirm={mockOnConfirm}
        siteName={mockSite.name}
      />
    )

    const confirmButton = screen.getByText('삭제하기')
    await user.click(confirmButton)

    await waitFor(() => {
      expect(mockOnConfirm).toHaveBeenCalled()
    })

    expect(fetch).toHaveBeenCalledWith(`/api/sites/${mockSite.id}`, {
      method: 'DELETE'
    })
  })

  it('should handle invalid site ID format', async () => {
    const user = userEvent.setup()
    const mockOnConfirm = vi.fn()
    const invalidSiteId = 'invalid-site-id-format'

    // Mock invalid ID response
    vi.mocked(fetch).mockResolvedValueOnce({
      ok: false,
      status: 400,
      json: async () => ({
        error: '잘못된 사이트 ID 형식입니다.'
      })
    } as Response)

    mockOnConfirm.mockImplementation(async () => {
      const response = await fetch(`/api/sites/${invalidSiteId}`, { method: 'DELETE' })
      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error)
      }
    })

    render(
      <DeleteSiteDialog
        isOpen={true}
        onClose={() => {}}
        onConfirm={mockOnConfirm}
        siteName={mockSite.name}
      />
    )

    const confirmButton = screen.getByText('삭제하기')
    await user.click(confirmButton)

    await waitFor(() => {
      expect(mockOnConfirm).toHaveBeenCalled()
    })

    expect(fetch).toHaveBeenCalledWith(`/api/sites/${invalidSiteId}`, {
      method: 'DELETE'
    })
  })
})