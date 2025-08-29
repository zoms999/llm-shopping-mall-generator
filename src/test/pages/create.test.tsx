import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import { useSession } from 'next-auth/react'
import { useRouter } from 'next/navigation'
import CreateSitePage from '@/app/dashboard/create/page'

// Mock dependencies
vi.mock('next-auth/react', () => ({
  useSession: vi.fn(),
}))

vi.mock('next/navigation', () => ({
  useRouter: vi.fn(),
}))

vi.mock('@/components/chat', () => ({
  ConversationalChat: ({ onSiteGenerated, onGenerationStart }: any) => (
    <div data-testid="conversational-chat">
      <button onClick={() => onSiteGenerated('site123', 'test-site')}>
        Generate Site
      </button>
      <button onClick={() => onGenerationStart()}>
        Start Generation
      </button>
    </div>
  ),
}))

vi.mock('@/components/LoadingSpinner', () => ({
  LoadingSpinner: ({ size }: any) => (
    <div data-testid="loading-spinner" data-size={size}>Loading...</div>
  ),
}))

describe('CreateSitePage', () => {
  const mockPush = vi.fn()
  const mockRouter = {
    push: mockPush,
  }

  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(useRouter).mockReturnValue(mockRouter)
  })

  it('shows loading state when session is loading', () => {
    vi.mocked(useSession).mockReturnValue({
      data: null,
      status: 'loading',
    })

    render(<CreateSitePage />)

    expect(screen.getByTestId('loading-spinner')).toBeInTheDocument()
    expect(screen.getByText('로딩 중...')).toBeInTheDocument()
  })

  it('redirects to login when not authenticated', () => {
    vi.mocked(useSession).mockReturnValue({
      data: null,
      status: 'unauthenticated',
    })

    render(<CreateSitePage />)

    expect(mockPush).toHaveBeenCalledWith('/login')
  })

  it('renders create page when authenticated', () => {
    vi.mocked(useSession).mockReturnValue({
      data: {
        user: { email: 'test@example.com' },
      },
      status: 'authenticated',
    })

    render(<CreateSitePage />)

    expect(screen.getByText('새 쇼핑몰 만들기')).toBeInTheDocument()
    expect(screen.getByText('AI와 함께 쇼핑몰 만들기')).toBeInTheDocument()
    expect(screen.getByText('test@example.com')).toBeInTheDocument()
    expect(screen.getByTestId('conversational-chat')).toBeInTheDocument()
  })

  it('shows help section with tips', () => {
    vi.mocked(useSession).mockReturnValue({
      data: {
        user: { email: 'test@example.com' },
      },
      status: 'authenticated',
    })

    render(<CreateSitePage />)

    expect(screen.getByText('💡 도움말')).toBeInTheDocument()
    expect(screen.getByText(/구체적인 사이트 설명을 제공할수록/)).toBeInTheDocument()
    expect(screen.getByText(/브랜드명이 없다면/)).toBeInTheDocument()
    expect(screen.getByText(/여러 스타일 키워드를 선택하여/)).toBeInTheDocument()
    expect(screen.getByText(/생성 과정은 보통 30-60초/)).toBeInTheDocument()
  })

  it('has back to dashboard button', () => {
    vi.mocked(useSession).mockReturnValue({
      data: {
        user: { email: 'test@example.com' },
      },
      status: 'authenticated',
    })

    render(<CreateSitePage />)

    const backButton = screen.getByText('대시보드로 돌아가기')
    expect(backButton).toBeInTheDocument()
    
    backButton.click()
    expect(mockPush).toHaveBeenCalledWith('/dashboard')
  })

  it('navigates to generated site when creation is complete', () => {
    vi.mocked(useSession).mockReturnValue({
      data: {
        user: { email: 'test@example.com' },
      },
      status: 'authenticated',
    })

    render(<CreateSitePage />)

    const generateButton = screen.getByText('Generate Site')
    generateButton.click()

    expect(mockPush).toHaveBeenCalledWith('/site/test-site')
  })

  it('handles generation start callback', () => {
    const consoleSpy = vi.spyOn(console, 'log').mockImplementation(() => {})
    
    vi.mocked(useSession).mockReturnValue({
      data: {
        user: { email: 'test@example.com' },
      },
      status: 'authenticated',
    })

    render(<CreateSitePage />)

    const startButton = screen.getByText('Start Generation')
    startButton.click()

    expect(consoleSpy).toHaveBeenCalledWith('Site generation started')
    
    consoleSpy.mockRestore()
  })
})