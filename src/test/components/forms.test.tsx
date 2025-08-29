import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { SiteCreationForm } from '@/components/SiteCreationForm'

// Mock dependencies
vi.mock('next/navigation', () => ({
  useRouter: vi.fn(() => ({
    push: vi.fn(),
  })),
}))

vi.mock('@/hooks/useToast', () => ({
  useToast: vi.fn(() => ({
    showSuccess: vi.fn(),
    showError: vi.fn(),
  })),
}))

vi.mock('@/lib/api-error-handler', () => ({
  apiCall: vi.fn(),
  ApiErrorHandler: {
    createUserFriendlyMessage: vi.fn(() => ({
      title: 'Error',
      message: 'Something went wrong',
    })),
  },
}))

vi.mock('@/components/LoadingSpinner', () => ({
  LoadingButton: ({ children, loading, ...props }: any) => (
    <button {...props} disabled={loading}>
      {loading ? 'Loading...' : children}
    </button>
  ),
}))

import { useRouter } from 'next/navigation'
import { useToast } from '@/hooks/useToast'
import { apiCall, ApiErrorHandler } from '@/lib/api-error-handler'

describe('Form Components', () => {
  describe('SiteCreationForm', () => {
    const mockRouter = {
      push: vi.fn(),
    }

    const mockToast = {
      showSuccess: vi.fn(),
      showError: vi.fn(),
    }

    beforeEach(() => {
      vi.clearAllMocks()
      vi.mocked(useRouter).mockReturnValue(mockRouter)
      vi.mocked(useToast).mockReturnValue(mockToast)
    })

    it('should render all form fields', () => {
      render(<SiteCreationForm />)

      expect(screen.getByLabelText(/사이트 설명/)).toBeInTheDocument()
      expect(screen.getByLabelText(/브랜드명/)).toBeInTheDocument()
      expect(screen.getByLabelText(/스타일 키워드/)).toBeInTheDocument()
      expect(screen.getByText('사이트 생성하기')).toBeInTheDocument()
    })

    it('should show validation error for empty brief', async () => {
      const user = userEvent.setup()
      render(<SiteCreationForm />)

      const submitButton = screen.getByText('사이트 생성하기')
      await user.click(submitButton)

      expect(screen.getByText('사이트 설명은 최소 10자 이상이어야 합니다')).toBeInTheDocument()
    })

    it('should show validation error for brief too short', async () => {
      const user = userEvent.setup()
      render(<SiteCreationForm />)

      const briefInput = screen.getByLabelText(/사이트 설명/)
      const submitButton = screen.getByText('사이트 생성하기')

      await user.type(briefInput, 'short')
      await user.click(submitButton)

      expect(screen.getByText('사이트 설명은 최소 10자 이상이어야 합니다')).toBeInTheDocument()
    })

    it('should clear validation error when user starts typing', async () => {
      const user = userEvent.setup()
      render(<SiteCreationForm />)

      const briefInput = screen.getByLabelText(/사이트 설명/)
      const submitButton = screen.getByText('사이트 생성하기')

      // Trigger validation error
      await user.click(submitButton)
      expect(screen.getByText('사이트 설명은 최소 10자 이상이어야 합니다')).toBeInTheDocument()

      // Start typing to clear error
      await user.type(briefInput, 'This is a valid description')
      expect(screen.queryByText('사이트 설명은 최소 10자 이상이어야 합니다')).not.toBeInTheDocument()
    })

    it('should successfully submit form with valid data', async () => {
      const user = userEvent.setup()
      const mockResponse = {
        site: {
          id: 'site123',
          slug: 'test-site',
        },
      }

      vi.mocked(apiCall).mockResolvedValue(mockResponse)

      render(<SiteCreationForm />)

      const briefInput = screen.getByLabelText(/사이트 설명/)
      const brandNameInput = screen.getByLabelText(/브랜드명/)
      const styleKeywordsInput = screen.getByLabelText(/스타일 키워드/)
      const submitButton = screen.getByText('사이트 생성하기')

      await user.type(briefInput, 'This is a comprehensive description of my shopping site')
      await user.type(brandNameInput, 'Test Brand')
      await user.type(styleKeywordsInput, 'modern, elegant')
      await user.click(submitButton)

      await waitFor(() => {
        expect(apiCall).toHaveBeenCalledWith('/api/generate-site', {
          method: 'POST',
          body: JSON.stringify({
            brief: 'This is a comprehensive description of my shopping site',
            brandName: 'Test Brand',
            styleKeywords: 'modern, elegant',
          }),
        })
      })

      expect(mockToast.showSuccess).toHaveBeenCalledWith(
        '사이트 생성 완료',
        '새로운 쇼핑몰이 성공적으로 생성되었습니다!'
      )
      expect(mockRouter.push).toHaveBeenCalledWith('/site/test-site')
    })

    it('should call onSuccess callback when provided', async () => {
      const user = userEvent.setup()
      const onSuccess = vi.fn()
      const mockResponse = {
        site: {
          id: 'site123',
          slug: 'test-site',
        },
      }

      vi.mocked(apiCall).mockResolvedValue(mockResponse)

      render(<SiteCreationForm onSuccess={onSuccess} />)

      const briefInput = screen.getByLabelText(/사이트 설명/)
      const submitButton = screen.getByText('사이트 생성하기')

      await user.type(briefInput, 'This is a valid description')
      await user.click(submitButton)

      await waitFor(() => {
        expect(onSuccess).toHaveBeenCalledWith('site123', 'test-site')
      })

      // Should not navigate when onSuccess is provided
      expect(mockRouter.push).not.toHaveBeenCalled()
    })

    it('should handle API errors gracefully', async () => {
      const user = userEvent.setup()
      const mockError = new Error('API Error')

      vi.mocked(apiCall).mockRejectedValue(mockError)
      vi.mocked(ApiErrorHandler.createUserFriendlyMessage).mockReturnValue({
        title: 'Creation Failed',
        message: 'Failed to create site',
      })

      render(<SiteCreationForm />)

      const briefInput = screen.getByLabelText(/사이트 설명/)
      const submitButton = screen.getByText('사이트 생성하기')

      await user.type(briefInput, 'This is a valid description')
      await user.click(submitButton)

      await waitFor(() => {
        expect(mockToast.showError).toHaveBeenCalledWith(
          'Creation Failed',
          'Failed to create site'
        )
      })
    })

    it('should show loading state during submission', async () => {
      const user = userEvent.setup()
      let resolveApiCall: (value: any) => void
      const apiCallPromise = new Promise((resolve) => {
        resolveApiCall = resolve
      })

      vi.mocked(apiCall).mockReturnValue(apiCallPromise)

      render(<SiteCreationForm />)

      const briefInput = screen.getByLabelText(/사이트 설명/)
      const submitButton = screen.getByText('사이트 생성하기')

      await user.type(briefInput, 'This is a valid description')
      await user.click(submitButton)

      // Should show loading state
      expect(screen.getByText('Loading...')).toBeInTheDocument()
      expect(briefInput).toBeDisabled()

      // Resolve the API call
      resolveApiCall!({
        site: { id: 'site123', slug: 'test-site' },
      })

      await waitFor(() => {
        expect(screen.queryByText('Loading...')).not.toBeInTheDocument()
      })
    })

    it('should render cancel button when onCancel is provided', () => {
      const onCancel = vi.fn()
      render(<SiteCreationForm onCancel={onCancel} />)

      const cancelButton = screen.getByText('취소')
      expect(cancelButton).toBeInTheDocument()

      fireEvent.click(cancelButton)
      expect(onCancel).toHaveBeenCalled()
    })

    it('should not render cancel button when onCancel is not provided', () => {
      render(<SiteCreationForm />)

      expect(screen.queryByText('취소')).not.toBeInTheDocument()
    })

    it('should disable cancel button during loading', async () => {
      const user = userEvent.setup()
      const onCancel = vi.fn()
      let resolveApiCall: (value: any) => void
      const apiCallPromise = new Promise((resolve) => {
        resolveApiCall = resolve
      })

      vi.mocked(apiCall).mockReturnValue(apiCallPromise)

      render(<SiteCreationForm onCancel={onCancel} />)

      const briefInput = screen.getByLabelText(/사이트 설명/)
      const submitButton = screen.getByText('사이트 생성하기')
      const cancelButton = screen.getByText('취소')

      await user.type(briefInput, 'This is a valid description')
      await user.click(submitButton)

      // Cancel button should be disabled during loading
      expect(cancelButton).toBeDisabled()

      // Resolve the API call
      resolveApiCall!({
        site: { id: 'site123', slug: 'test-site' },
      })

      await waitFor(() => {
        expect(cancelButton).not.toBeDisabled()
      })
    })

    it('should handle form submission with only required fields', async () => {
      const user = userEvent.setup()
      const mockResponse = {
        site: {
          id: 'site123',
          slug: 'test-site',
        },
      }

      vi.mocked(apiCall).mockResolvedValue(mockResponse)

      render(<SiteCreationForm />)

      const briefInput = screen.getByLabelText(/사이트 설명/)
      const submitButton = screen.getByText('사이트 생성하기')

      await user.type(briefInput, 'This is a valid description with only required field')
      await user.click(submitButton)

      await waitFor(() => {
        expect(apiCall).toHaveBeenCalledWith('/api/generate-site', {
          method: 'POST',
          body: JSON.stringify({
            brief: 'This is a valid description with only required field',
            brandName: '',
            styleKeywords: '',
          }),
        })
      })
    })

    it('should update form data correctly when typing', async () => {
      const user = userEvent.setup()
      render(<SiteCreationForm />)

      const briefInput = screen.getByLabelText(/사이트 설명/) as HTMLTextAreaElement
      const brandNameInput = screen.getByLabelText(/브랜드명/) as HTMLInputElement
      const styleKeywordsInput = screen.getByLabelText(/스타일 키워드/) as HTMLInputElement

      await user.type(briefInput, 'Test description')
      await user.type(brandNameInput, 'Test Brand')
      await user.type(styleKeywordsInput, 'modern')

      expect(briefInput.value).toBe('Test description')
      expect(brandNameInput.value).toBe('Test Brand')
      expect(styleKeywordsInput.value).toBe('modern')
    })
  })
})