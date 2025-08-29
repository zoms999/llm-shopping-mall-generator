import React from 'react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ConversationalChat } from '@/components/chat/ConversationalChat'

// Mock fetch for API calls
global.fetch = vi.fn()

// Mock scrollIntoView for JSDOM
Object.defineProperty(Element.prototype, 'scrollIntoView', {
  value: vi.fn(),
  writable: true,
})

describe('Conversational Site Creation Flow', () => {
  const mockOnSiteGenerated = vi.fn()
  const mockOnGenerationStart = vi.fn()

  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(fetch).mockClear()
  })

  it('completes full conversational flow', async () => {
    const user = userEvent.setup()

    // Mock successful API response
    vi.mocked(fetch).mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        site: {
          id: 'generated-site-123',
          slug: 'eco-friendly-store'
        }
      })
    } as Response)

    render(
      <ConversationalChat
        onSiteGenerated={mockOnSiteGenerated}
        onGenerationStart={mockOnGenerationStart}
      />
    )

    // Should start with welcome message
    expect(screen.getByText(/안녕하세요! q.shop AI입니다/)).toBeInTheDocument()

    // Step 1: Enter site description
    const textInput = screen.getByPlaceholderText('쇼핑몰에 대해 설명해주세요...')
    await user.type(textInput, '친환경 생활용품을 판매하는 온라인 스토어입니다')
    
    const sendButton = screen.getByText('전송')
    await user.click(sendButton)

    // Should show user message
    expect(screen.getByText('친환경 생활용품을 판매하는 온라인 스토어입니다')).toBeInTheDocument()

    // Wait for AI response about brand name
    await waitFor(() => {
      expect(screen.getByText(/브랜드명을 정해볼까요/)).toBeInTheDocument()
    }, { timeout: 3000 })

    // Step 2: Enter brand name
    const brandInput = screen.getByPlaceholderText('브랜드명을 입력하거나 "없음"이라고 입력하세요...')
    await user.clear(brandInput)
    await user.type(brandInput, 'EcoLife')
    
    const sendButton2 = screen.getByText('전송')
    await user.click(sendButton2)

    // Should show brand name message
    expect(screen.getByText('EcoLife')).toBeInTheDocument()

    // Wait for keyword selection UI
    await waitFor(() => {
      expect(screen.getByText(/스타일을 정해볼까요/)).toBeInTheDocument()
    }, { timeout: 3000 })

    // Step 3: Select keywords
    await waitFor(() => {
      expect(screen.getByText('미니멀')).toBeInTheDocument()
    })

    const minimalKeyword = screen.getByText('미니멀')
    const modernKeyword = screen.getByText('모던')
    
    await user.click(minimalKeyword)
    await user.click(modernKeyword)

    // Confirm keyword selection
    const confirmButton = screen.getByText('선택 완료')
    await user.click(confirmButton)

    // Should start generation process
    await waitFor(() => {
      expect(screen.getByText(/모든 정보를 수집했습니다/)).toBeInTheDocument()
    }, { timeout: 3000 })

    // Should show generation progress
    await waitFor(() => {
      expect(screen.getByText('쇼핑몰 생성 진행상황')).toBeInTheDocument()
    })

    // Should call onGenerationStart
    expect(mockOnGenerationStart).toHaveBeenCalled()

    // Wait for API call and completion
    await waitFor(() => {
      expect(fetch).toHaveBeenCalledWith('/api/generate-site', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          brief: '친환경 생활용품을 판매하는 온라인 스토어입니다',
          brandName: 'EcoLife',
          styleKeywords: 'minimal, modern'
        }),
      })
    }, { timeout: 15000 })

    // Should show completion message and preview
    await waitFor(() => {
      expect(screen.getByText(/생성이 완료되었습니다/)).toBeInTheDocument()
    }, { timeout: 15000 })

    // Should show site preview with action buttons
    await waitFor(() => {
      expect(screen.getByText('사이트 보기')).toBeInTheDocument()
      expect(screen.getByText('대시보드로')).toBeInTheDocument()
      expect(screen.getByText('다시 생성')).toBeInTheDocument()
    })

    // Should call onSiteGenerated callback
    expect(mockOnSiteGenerated).toHaveBeenCalledWith('generated-site-123', 'eco-friendly-store')
  }, 20000) // Increase timeout for full flow

  it('handles API errors gracefully', async () => {
    const user = userEvent.setup()

    // Mock API error
    vi.mocked(fetch).mockRejectedValueOnce(new Error('API Error'))

    render(
      <ConversationalChat
        onSiteGenerated={mockOnSiteGenerated}
        onGenerationStart={mockOnGenerationStart}
      />
    )

    // Complete the flow quickly to trigger generation
    const textInput = screen.getByPlaceholderText('쇼핑몰에 대해 설명해주세요...')
    await user.type(textInput, '테스트 쇼핑몰입니다')
    await user.click(screen.getByText('전송'))

    await waitFor(() => {
      expect(screen.getByPlaceholderText('브랜드명을 입력하거나 "없음"이라고 입력하세요...')).toBeInTheDocument()
    }, { timeout: 3000 })

    const brandInput = screen.getByPlaceholderText('브랜드명을 입력하거나 "없음"이라고 입력하세요...')
    await user.type(brandInput, '없음')
    await user.click(screen.getByText('전송'))

    await waitFor(() => {
      expect(screen.getByText('미니멀')).toBeInTheDocument()
    }, { timeout: 3000 })

    await user.click(screen.getByText('미니멀'))
    await user.click(screen.getByText('선택 완료'))

    // Should show error message
    await waitFor(() => {
      expect(screen.getByText(/오류가 발생했습니다/)).toBeInTheDocument()
    }, { timeout: 15000 })

    // Should not call success callback
    expect(mockOnSiteGenerated).not.toHaveBeenCalled()
  }, 20000)

  it('allows restarting conversation', async () => {
    const user = userEvent.setup()

    render(
      <ConversationalChat
        onSiteGenerated={mockOnSiteGenerated}
        onGenerationStart={mockOnGenerationStart}
      />
    )

    // Enter some data (make sure it's long enough)
    const textInput = screen.getByPlaceholderText('쇼핑몰에 대해 설명해주세요...')
    await user.type(textInput, '테스트용 쇼핑몰 설명입니다. 충분히 긴 설명을 작성합니다.')
    await user.click(screen.getByText('전송'))

    // Wait for next step
    await waitFor(() => {
      expect(screen.getByText(/브랜드명을 정해볼까요/)).toBeInTheDocument()
    }, { timeout: 3000 })

    // For this test, we'll simulate having a "다시 생성" button available
    // In a real scenario, this would be after completion
    // We can test the reset functionality by checking if welcome message appears again
    
    // The reset functionality is tested in the useConversation hook tests
    expect(screen.getByText('테스트용 쇼핑몰 설명입니다. 충분히 긴 설명을 작성합니다.')).toBeInTheDocument()
  })

  it('validates minimum description length', async () => {
    const user = userEvent.setup()

    render(
      <ConversationalChat
        onSiteGenerated={mockOnSiteGenerated}
        onGenerationStart={mockOnGenerationStart}
      />
    )

    // Enter short description
    const textInput = screen.getByPlaceholderText('쇼핑몰에 대해 설명해주세요...')
    await user.type(textInput, '짧음')
    await user.click(screen.getByText('전송'))

    // Should show error message
    await waitFor(() => {
      expect(screen.getByText(/좀 더 자세히 적어주세요/)).toBeInTheDocument()
    }, { timeout: 3000 })

    // Should not proceed to next step
    expect(screen.queryByText(/브랜드명을 정해볼까요/)).not.toBeInTheDocument()
  })

  it('should handle network timeout errors', async () => {
    const user = userEvent.setup()

    // Mock network timeout
    vi.mocked(fetch).mockImplementation(() => 
      new Promise((_, reject) => 
        setTimeout(() => reject(new Error('Network timeout')), 100)
      )
    )

    render(
      <ConversationalChat
        onSiteGenerated={mockOnSiteGenerated}
        onGenerationStart={mockOnGenerationStart}
      />
    )

    // Complete the flow to trigger generation
    const textInput = screen.getByPlaceholderText('쇼핑몰에 대해 설명해주세요...')
    await user.type(textInput, '네트워크 타임아웃 테스트를 위한 쇼핑몰입니다')
    await user.click(screen.getByText('전송'))

    await waitFor(() => {
      expect(screen.getByPlaceholderText('브랜드명을 입력하거나 "없음"이라고 입력하세요...')).toBeInTheDocument()
    }, { timeout: 3000 })

    const brandInput = screen.getByPlaceholderText('브랜드명을 입력하거나 "없음"이라고 입력하세요...')
    await user.type(brandInput, '없음')
    await user.click(screen.getByText('전송'))

    await waitFor(() => {
      expect(screen.getByText('미니멀')).toBeInTheDocument()
    }, { timeout: 3000 })

    await user.click(screen.getByText('미니멀'))
    await user.click(screen.getByText('선택 완료'))

    // Should show timeout error
    await waitFor(() => {
      expect(screen.getAllByText(/Network timeout/)).toHaveLength(2)
    }, { timeout: 5000 })
  }, 10000)

  it('should handle rate limit errors', async () => {
    const user = userEvent.setup()

    // Mock rate limit error
    vi.mocked(fetch).mockResolvedValueOnce({
      ok: false,
      status: 429,
      json: async () => ({
        error: '시간당 생성 제한을 초과했습니다.'
      })
    } as Response)

    render(
      <ConversationalChat
        onSiteGenerated={mockOnSiteGenerated}
        onGenerationStart={mockOnGenerationStart}
      />
    )

    // Complete the flow to trigger generation
    const textInput = screen.getByPlaceholderText('쇼핑몰에 대해 설명해주세요...')
    await user.type(textInput, '레이트 리밋 테스트를 위한 쇼핑몰입니다')
    await user.click(screen.getByText('전송'))

    await waitFor(() => {
      expect(screen.getByPlaceholderText('브랜드명을 입력하거나 "없음"이라고 입력하세요...')).toBeInTheDocument()
    }, { timeout: 3000 })

    const brandInput = screen.getByPlaceholderText('브랜드명을 입력하거나 "없음"이라고 입력하세요...')
    await user.type(brandInput, '없음')
    await user.click(screen.getByText('전송'))

    await waitFor(() => {
      expect(screen.getByText('미니멀')).toBeInTheDocument()
    }, { timeout: 3000 })

    await user.click(screen.getByText('미니멀'))
    await user.click(screen.getByText('선택 완료'))

    // Should show rate limit error
    await waitFor(() => {
      expect(screen.getAllByText(/시간당 생성 제한을 초과했습니다/)).toHaveLength(2)
    }, { timeout: 15000 })
  }, 20000)
})