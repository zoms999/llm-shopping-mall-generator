import { render, screen, waitFor } from '@testing-library/react'
import { useSession } from 'next-auth/react'
import { useRouter } from 'next/navigation'
import { vi } from 'vitest'
import SiteSettingsPage from '@/app/dashboard/sites/[siteId]/settings/page'

// Mock dependencies
vi.mock('next-auth/react')
vi.mock('next/navigation')
vi.mock('@/hooks/useToast', () => ({
  useToast: () => ({
    showError: vi.fn(),
    showSuccess: vi.fn(),
  })
}))

const mockUseSession = vi.mocked(useSession)
const mockUseRouter = vi.mocked(useRouter)

// Mock fetch
global.fetch = vi.fn()

describe('SiteSettingsPage', () => {
  const mockPush = vi.fn()
  
  beforeEach(() => {
    mockUseRouter.mockReturnValue({
      push: mockPush,
      back: vi.fn(),
      forward: vi.fn(),
      refresh: vi.fn(),
      replace: vi.fn(),
      prefetch: vi.fn(),
    })
    
    vi.clearAllMocks()
  })

  it('redirects to login when not authenticated', async () => {
    mockUseSession.mockReturnValue({
      data: null,
      status: 'unauthenticated',
      update: vi.fn(),
    })

    render(<SiteSettingsPage params={{ siteId: 'test-site-id' }} />)

    await waitFor(() => {
      expect(mockPush).toHaveBeenCalledWith('/login')
    })
  })

  it('shows loading state initially', () => {
    mockUseSession.mockReturnValue({
      data: null,
      status: 'loading',
      update: vi.fn(),
    })

    render(<SiteSettingsPage params={{ siteId: 'test-site-id' }} />)

    expect(screen.getByText('로딩 중...')).toBeInTheDocument()
  })

  it('fetches site data when authenticated', async () => {
    const mockSite = {
      id: 'test-site-id',
      name: 'Test Site',
      brief: 'Test description',
      settings: null,
      _count: { products: 5, pages: 2 }
    }

    mockUseSession.mockReturnValue({
      data: { user: { email: 'test@example.com' } },
      status: 'authenticated',
      update: vi.fn(),
    })

    ;(global.fetch as any).mockResolvedValueOnce({
      ok: true,
      json: async () => mockSite,
    })

    render(<SiteSettingsPage params={{ siteId: 'test-site-id' }} />)

    await waitFor(() => {
      expect(global.fetch).toHaveBeenCalledWith('/api/sites/test-site-id')
    })
  })

  it('redirects to dashboard when site not found', async () => {
    mockUseSession.mockReturnValue({
      data: { user: { email: 'test@example.com' } },
      status: 'authenticated',
      update: vi.fn(),
    })

    ;(global.fetch as any).mockResolvedValueOnce({
      ok: false,
      status: 404,
    })

    render(<SiteSettingsPage params={{ siteId: 'test-site-id' }} />)

    await waitFor(() => {
      expect(mockPush).toHaveBeenCalledWith('/dashboard')
    })
  })
})