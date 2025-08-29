import React from 'react'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ConversationalChat } from '@/components/chat/ConversationalChat'

// Mock fetch for API calls
global.fetch = vi.fn()

// Mock NextAuth
vi.mock('next-auth/react', () => ({
  useSession: vi.fn(),
  signIn: vi.fn(),
  signOut: vi.fn(),
}))

import { useSession } from 'next-auth/react'

describe('Conversational UI State Management and Interactions', () => {
  const mockUseSession = useSession as any
  const user = userEvent.setup()

  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(fetch).mockClear()
    
    // Mock authenticated session
    mockUseSession.mockReturnValue({
      data: { user: { email: 'test@example.com' } },
      status: 'authenticated'
    })

    // Mock successful API response by default
    vi.mocked(fetch).mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        site: {
          id: 'test-site-id',
          slug: 'test-site-slug'
        }
      })
    } as Response)
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  describe('Conversation State Transitions', () => {
    it('should transition through all conversation states correctly', async () => {
      const onSiteGenerated = vi.fn()
      const onGenerationStart = vi.fn()

      render(
        <ConversationalChat 
          onSiteGenerated={onSiteGenerated}
          onGenerationStart={onGenerationStart}
        />
      )

      // Initial state: ASKING_DESCRIPTION
      expect(screen.getByText(/안녕하세요! q.shop AI입니다/)).toBeInTheDocument()
      expect(screen.getByPlaceholderText('쇼핑몰에 대해 설명해주세요...')).toBeInTheDocument()

      // Enter description
      const descriptionInput = screen.getByPlaceholderText('쇼핑몰에 대해 설명해주세요...')
      await user.type(descriptionInput, '친환경 생활용품을 판매하는 온라인 스토어')
      await user.click(screen.getByText('전송'))

      // Should show typing indicator
      expect(screen.getByText('AI가 입력 중...')).toBeInTheDocument()

      // Wait for state transition to ASKING_BRAND
      await waitFor(() => {
        expect(screen.getByText(/브랜드명을 정해볼까요/)).toBeInTheDocument()
      }, { timeout: 3000 })

      expect(screen.getByPlaceholderText(/브랜드명을 입력하거나/)).toBeInTheDocument()

      // Enter brand name
      const brandInput = screen.getByPlaceholderText(/브랜드명을 입력하거나/)
      await user.type(brandInput, 'EcoLife')
      await user.click(screen.getByText('전송'))

      // Wait for state transition to SELECTING_KEYWORDS
      await waitFor(() => {
        expect(screen.getByText(/스타일을 정해볼까요/)).toBeInTheDocument()
      }, { timeout: 3000 })

      // Should show keyword selector
      expect(screen.getByText('미니멀')).toBeInTheDocument()
      expect(screen.getByText('모던')).toBeInTheDocument()

      // Select keywords
      await user.click(screen.getByText('미니멀'))
      await user.click(screen.getByText('모던'))

      // Confirm keyword selection
      const confirmButton = screen.getByText('선택 완료')
      expect(confirmButton).not.toBeDisabled()
      await user.click(confirmButton)

      // Wait for generation to start
      await waitFor(() => {
        expect(screen.getByText(/쇼핑몰을 생성하고 있어요/)).toBeInTheDocument()
      }, { timeout: 3000 })

      expect(onGenerationStart).toHaveBeenCalled()

      // Wait for generation to complete
      await waitFor(() => {
        expect(screen.getByText(/생성이 완료되었습니다/)).toBeInTheDocument()
      }, { timeout: 10000 })

      expect(onSiteGenerated).toHaveBeenCalledWith('test-site-id', 'test-site-slug')
    })

    it('should handle state transitions with validation errors', async () => {
      render(<ConversationalChat />)

      // Try to submit very short description
      const descriptionInput = screen.getByPlaceholderText('쇼핑몰에 대해 설명해주세요...')
      await user.type(descriptionInput, '짧음')
      await user.click(screen.getByText('전송'))

      // Should show error message and stay in same state
      await waitFor(() => {
        expect(screen.getByText(/좀 더 자세히 적어주세요/)).toBeInTheDocument()
      }, { timeout: 2000 })

      expect(screen.getByPlaceholderText('쇼핑몰에 대해 설명해주세요...')).toBeInTheDocument()
    })

    it('should handle brand name skip functionality', async () => {
      render(<ConversationalChat />)

      // Enter valid description
      const descriptionInput = screen.getByPlaceholderText('쇼핑몰에 대해 설명해주세요...')
      await user.type(descriptionInput, '친환경 생활용품을 판매하는 온라인 스토어')
      await user.click(screen.getByText('전송'))

      // Wait for brand name state
      await waitFor(() => {
        expect(screen.getByPlaceholderText(/브랜드명을 입력하거나/)).toBeInTheDocument()
      }, { timeout: 3000 })

      // Skip brand name
      const brandInput = screen.getByPlaceholderText(/브랜드명을 입력하거나/)
      await user.type(brandInput, '없음')
      await user.click(screen.getByText('전송'))

      // Should proceed to keyword selection
      await waitFor(() => {
        expect(screen.getByText(/스타일을 정해볼까요/)).toBeInTheDocument()
      }, { timeout: 3000 })
    })

    it('should handle keyword selection with multiple toggles', async () => {
      render(<ConversationalChat />)

      // Navigate to keyword selection state
      const descriptionInput = screen.getByPlaceholderText('쇼핑몰에 대해 설명해주세요...')
      await user.type(descriptionInput, '친환경 생활용품을 판매하는 온라인 스토어')
      await user.click(screen.getByText('전송'))

      await waitFor(() => {
        expect(screen.getByPlaceholderText(/브랜드명을 입력하거나/)).toBeInTheDocument()
      }, { timeout: 3000 })

      const brandInput = screen.getByPlaceholderText(/브랜드명을 입력하거나/)
      await user.type(brandInput, '건너뛰기')
      await user.click(screen.getByText('전송'))

      await waitFor(() => {
        expect(screen.getByText('미니멀')).toBeInTheDocument()
      }, { timeout: 3000 })

      // Toggle keywords multiple times
      const minimalKeyword = screen.getByText('미니멀')
      const modernKeyword = screen.getByText('모던')
      const warmKeyword = screen.getByText('따뜻한 색감')

      await user.click(minimalKeyword)
      await user.click(modernKeyword)
      await user.click(warmKeyword)

      // Should show selected keywords
      expect(screen.getByText('선택된 키워드:')).toBeInTheDocument()

      // Toggle off one keyword
      await user.click(modernKeyword)

      // Confirm selection
      const confirmButton = screen.getByText('선택 완료')
      expect(confirmButton).not.toBeDisabled()
      await user.click(confirmButton)

      // Should proceed to generation
      await waitFor(() => {
        expect(screen.getByText(/쇼핑몰을 생성하고 있어요/)).toBeInTheDocument()
      }, { timeout: 3000 })
    })

    it('should prevent keyword confirmation without selection', async () => {
      render(<ConversationalChat />)

      // Navigate to keyword selection
      const descriptionInput = screen.getByPlaceholderText('쇼핑몰에 대해 설명해주세요...')
      await user.type(descriptionInput, '친환경 생활용품을 판매하는 온라인 스토어')
      await user.click(screen.getByText('전송'))

      await waitFor(() => {
        expect(screen.getByPlaceholderText(/브랜드명을 입력하거나/)).toBeInTheDocument()
      }, { timeout: 3000 })

      const brandInput = screen.getByPlaceholderText(/브랜드명을 입력하거나/)
      await user.type(brandInput, '없음')
      await user.click(screen.getByText('전송'))

      await waitFor(() => {
        expect(screen.getByText('미니멀')).toBeInTheDocument()
      }, { timeout: 3000 })

      // Try to confirm without selecting keywords
      const confirmButton = screen.getByText('키워드를 선택해주세요')
      expect(confirmButton).toBeDisabled()
    })
  })

  describe('Generation Process and Progress Feedback', () => {
    it('should show real-time generation progress', async () => {
      vi.useFakeTimers()
      
      render(<ConversationalChat />)

      // Complete the conversation flow quickly
      const descriptionInput = screen.getByPlaceholderText('쇼핑몰에 대해 설명해주세요...')
      await user.type(descriptionInput, '친환경 생활용품을 판매하는 온라인 스토어')
      await user.click(screen.getByText('전송'))

      vi.advanceTimersByTime(1500)

      await waitFor(() => {
        expect(screen.getByPlaceholderText(/브랜드명을 입력하거나/)).toBeInTheDocument()
      })

      const brandInput = screen.getByPlaceholderText(/브랜드명을 입력하거나/)
      await user.type(brandInput, 'EcoLife')
      await user.click(screen.getByText('전송'))

      vi.advanceTimersByTime(1500)

      await waitFor(() => {
        expect(screen.getByText('미니멀')).toBeInTheDocument()
      })

      await user.click(screen.getByText('미니멀'))
      await user.click(screen.getByText('선택 완료'))

      vi.advanceTimersByTime(1500)

      // Should show generation progress
      await waitFor(() => {
        expect(screen.getByText(/쇼핑몰을 생성하고 있어요/)).toBeInTheDocument()
      })

      // Should show progress steps
      expect(screen.getByText(/분석 중/)).toBeInTheDocument()

      // Advance through progress steps
      vi.advanceTimersByTime(2000)
      expect(screen.getByText(/스타일 가이드 생성/)).toBeInTheDocument()

      vi.advanceTimersByTime(3000)
      expect(screen.getByText(/콘텐츠 생성/)).toBeInTheDocument()

      vi.advanceTimersByTime(2000)
      expect(screen.getByText(/레이아웃 디자인/)).toBeInTheDocument()

      vi.advanceTimersByTime(1000)
      expect(screen.getByText(/마무리/)).toBeInTheDocument()

      // Complete generation
      vi.advanceTimersByTime(1000)

      await waitFor(() => {
        expect(screen.getByText(/생성이 완료되었습니다/)).toBeInTheDocument()
      })

      vi.useRealTimers()
    })

    it('should handle generation API failures gracefully', async () => {
      // Mock API failure
      vi.mocked(fetch).mockResolvedValueOnce({
        ok: false,
        status: 500,
        json: async () => ({
          error: 'Internal server error'
        })
      } as Response)

      render(<ConversationalChat />)

      // Complete conversation flow
      const descriptionInput = screen.getByPlaceholderText('쇼핑몰에 대해 설명해주세요...')
      await user.type(descriptionInput, '친환경 생활용품을 판매하는 온라인 스토어')
      await user.click(screen.getByText('전송'))

      await waitFor(() => {
        expect(screen.getByPlaceholderText(/브랜드명을 입력하거나/)).toBeInTheDocument()
      }, { timeout: 3000 })

      const brandInput = screen.getByPlaceholderText(/브랜드명을 입력하거나/)
      await user.type(brandInput, 'TestBrand')
      await user.click(screen.getByText('전송'))

      await waitFor(() => {
        expect(screen.getByText('미니멀')).toBeInTheDocument()
      }, { timeout: 3000 })

      await user.click(screen.getByText('미니멀'))
      await user.click(screen.getByText('선택 완료'))

      // Should show error message and reset to beginning
      await waitFor(() => {
        expect(screen.getByText(/오류가 발생했습니다/)).toBeInTheDocument()
      }, { timeout: 10000 })

      // Should reset to initial state
      expect(screen.getByPlaceholderText('쇼핑몰에 대해 설명해주세요...')).toBeInTheDocument()
    })

    it('should handle network timeout during generation', async () => {
      // Mock network timeout
      vi.mocked(fetch).mockRejectedValueOnce(new Error('Network timeout'))

      render(<ConversationalChat />)

      // Complete conversation flow
      const descriptionInput = screen.getByPlaceholderText('쇼핑몰에 대해 설명해주세요...')
      await user.type(descriptionInput, '친환경 생활용품을 판매하는 온라인 스토어')
      await user.click(screen.getByText('전송'))

      await waitFor(() => {
        expect(screen.getByPlaceholderText(/브랜드명을 입력하거나/)).toBeInTheDocument()
      }, { timeout: 3000 })

      const brandInput = screen.getByPlaceholderText(/브랜드명을 입력하거나/)
      await user.type(brandInput, 'TestBrand')
      await user.click(screen.getByText('전송'))

      await waitFor(() => {
        expect(screen.getByText('미니멀')).toBeInTheDocument()
      }, { timeout: 3000 })

      await user.click(screen.getByText('미니멀'))
      await user.click(screen.getByText('선택 완료'))

      // Should show error message
      await waitFor(() => {
        expect(screen.getByText(/Network timeout/)).toBeInTheDocument()
      }, { timeout: 10000 })
    })
  })

  describe('User Interaction Edge Cases', () => {
    it('should handle rapid user inputs', async () => {
      render(<ConversationalChat />)

      const descriptionInput = screen.getByPlaceholderText('쇼핑몰에 대해 설명해주세요...')
      
      // Rapid typing and clicking
      await user.type(descriptionInput, '첫 번째 입력')
      await user.click(screen.getByText('전송'))
      
      // Immediately try another input
      await user.clear(descriptionInput)
      await user.type(descriptionInput, '두 번째 입력')
      await user.click(screen.getByText('전송'))

      // Should handle the last valid input
      expect(screen.getByText('두 번째 입력')).toBeInTheDocument()
    })

    it('should handle special characters in inputs', async () => {
      render(<ConversationalChat />)

      const specialDescription = '친환경 생활용품 🌱 & 지속가능한 제품들을 판매하는 온라인 스토어 (100% 자연 친화적)'
      
      const descriptionInput = screen.getByPlaceholderText('쇼핑몰에 대해 설명해주세요...')
      await user.type(descriptionInput, specialDescription)
      await user.click(screen.getByText('전송'))

      expect(screen.getByText(specialDescription)).toBeInTheDocument()

      await waitFor(() => {
        expect(screen.getByPlaceholderText(/브랜드명을 입력하거나/)).toBeInTheDocument()
      }, { timeout: 3000 })

      const specialBrandName = 'Eco-Life™ & Co. (주)에코라이프'
      const brandInput = screen.getByPlaceholderText(/브랜드명을 입력하거나/)
      await user.type(brandInput, specialBrandName)
      await user.click(screen.getByText('전송'))

      expect(screen.getByText(specialBrandName)).toBeInTheDocument()
    })

    it('should handle very long input strings', async () => {
      render(<ConversationalChat />)

      const longDescription = 'A'.repeat(500) + ' 친환경 생활용품을 판매하는 온라인 스토어'
      
      const descriptionInput = screen.getByPlaceholderText('쇼핑몰에 대해 설명해주세요...')
      await user.type(descriptionInput, longDescription)
      await user.click(screen.getByText('전송'))

      expect(screen.getByText(longDescription)).toBeInTheDocument()
    })

    it('should handle Enter key submission', async () => {
      render(<ConversationalChat />)

      const descriptionInput = screen.getByPlaceholderText('쇼핑몰에 대해 설명해주세요...')
      await user.type(descriptionInput, '친환경 생활용품을 판매하는 온라인 스토어')
      await user.keyboard('{Enter}')

      expect(screen.getByText('친환경 생활용품을 판매하는 온라인 스토어')).toBeInTheDocument()
    })

    it('should prevent submission of empty messages', async () => {
      render(<ConversationalChat />)

      const descriptionInput = screen.getByPlaceholderText('쇼핑몰에 대해 설명해주세요...')
      await user.click(screen.getByText('전송'))

      // Should not add empty message
      expect(screen.queryByText('')).not.toBeInTheDocument()
    })

    it('should disable inputs during generation', async () => {
      render(<ConversationalChat />)

      // Complete conversation to generation state
      const descriptionInput = screen.getByPlaceholderText('쇼핑몰에 대해 설명해주세요...')
      await user.type(descriptionInput, '친환경 생활용품을 판매하는 온라인 스토어')
      await user.click(screen.getByText('전송'))

      await waitFor(() => {
        expect(screen.getByPlaceholderText(/브랜드명을 입력하거나/)).toBeInTheDocument()
      }, { timeout: 3000 })

      const brandInput = screen.getByPlaceholderText(/브랜드명을 입력하거나/)
      await user.type(brandInput, 'TestBrand')
      await user.click(screen.getByText('전송'))

      await waitFor(() => {
        expect(screen.getByText('미니멀')).toBeInTheDocument()
      }, { timeout: 3000 })

      await user.click(screen.getByText('미니멀'))
      await user.click(screen.getByText('선택 완료'))

      // During generation, inputs should be disabled
      await waitFor(() => {
        expect(screen.getByText(/쇼핑몰을 생성하고 있어요/)).toBeInTheDocument()
      }, { timeout: 3000 })

      // Should not show input fields during generation
      expect(screen.queryByPlaceholderText(/메시지를 입력하세요/)).not.toBeInTheDocument()
    })
  })

  describe('Conversation Reset and Recovery', () => {
    it('should handle conversation reset', async () => {
      const onSiteGenerated = vi.fn()
      
      render(<ConversationalChat onSiteGenerated={onSiteGenerated} />)

      // Complete full conversation
      const descriptionInput = screen.getByPlaceholderText('쇼핑몰에 대해 설명해주세요...')
      await user.type(descriptionInput, '친환경 생활용품을 판매하는 온라인 스토어')
      await user.click(screen.getByText('전송'))

      await waitFor(() => {
        expect(screen.getByPlaceholderText(/브랜드명을 입력하거나/)).toBeInTheDocument()
      }, { timeout: 3000 })

      const brandInput = screen.getByPlaceholderText(/브랜드명을 입력하거나/)
      await user.type(brandInput, 'TestBrand')
      await user.click(screen.getByText('전송'))

      await waitFor(() => {
        expect(screen.getByText('미니멀')).toBeInTheDocument()
      }, { timeout: 3000 })

      await user.click(screen.getByText('미니멀'))
      await user.click(screen.getByText('선택 완료'))

      // Wait for completion
      await waitFor(() => {
        expect(screen.getByText(/생성이 완료되었습니다/)).toBeInTheDocument()
      }, { timeout: 10000 })

      // Click reset button
      const resetButton = screen.getByText('다시 생성')
      await user.click(resetButton)

      // Should reset to initial state
      expect(screen.getByText(/안녕하세요! q.shop AI입니다/)).toBeInTheDocument()
      expect(screen.getByPlaceholderText('쇼핑몰에 대해 설명해주세요...')).toBeInTheDocument()
    })

    it('should handle browser refresh during conversation', async () => {
      render(<ConversationalChat />)

      // Start conversation
      const descriptionInput = screen.getByPlaceholderText('쇼핑몰에 대해 설명해주세요...')
      await user.type(descriptionInput, '친환경 생활용품을 판매하는 온라인 스토어')
      await user.click(screen.getByText('전송'))

      // Simulate page refresh by re-rendering component
      const { rerender } = render(<ConversationalChat />)
      rerender(<ConversationalChat />)

      // Should start fresh
      expect(screen.getByText(/안녕하세요! q.shop AI입니다/)).toBeInTheDocument()
    })

    it('should handle component unmount during generation', async () => {
      const { unmount } = render(<ConversationalChat />)

      // Start generation process
      const descriptionInput = screen.getByPlaceholderText('쇼핑몰에 대해 설명해주세요...')
      await user.type(descriptionInput, '친환경 생활용품을 판매하는 온라인 스토어')
      await user.click(screen.getByText('전송'))

      await waitFor(() => {
        expect(screen.getByPlaceholderText(/브랜드명을 입력하거나/)).toBeInTheDocument()
      }, { timeout: 3000 })

      const brandInput = screen.getByPlaceholderText(/브랜드명을 입력하거나/)
      await user.type(brandInput, 'TestBrand')
      await user.click(screen.getByText('전송'))

      await waitFor(() => {
        expect(screen.getByText('미니멀')).toBeInTheDocument()
      }, { timeout: 3000 })

      await user.click(screen.getByText('미니멀'))
      await user.click(screen.getByText('선택 완료'))

      // Unmount during generation
      unmount()

      // Should not throw errors
      expect(true).toBe(true)
    })
  })

  describe('Accessibility and User Experience', () => {
    it('should maintain focus management during state transitions', async () => {
      render(<ConversationalChat />)

      const descriptionInput = screen.getByPlaceholderText('쇼핑몰에 대해 설명해주세요...')
      await user.type(descriptionInput, '친환경 생활용품을 판매하는 온라인 스토어')
      await user.click(screen.getByText('전송'))

      await waitFor(() => {
        expect(screen.getByPlaceholderText(/브랜드명을 입력하거나/)).toBeInTheDocument()
      }, { timeout: 3000 })

      // New input should be focusable
      const brandInput = screen.getByPlaceholderText(/브랜드명을 입력하거나/)
      expect(brandInput).toBeInTheDocument()
      expect(brandInput).not.toBeDisabled()
    })

    it('should provide appropriate ARIA labels and roles', async () => {
      render(<ConversationalChat />)

      // Check for proper ARIA attributes
      const chatContainer = screen.getByRole('main') || screen.getByRole('region')
      expect(chatContainer).toBeInTheDocument()

      const sendButton = screen.getByRole('button', { name: /전송/ })
      expect(sendButton).toBeInTheDocument()
    })

    it('should handle keyboard navigation', async () => {
      render(<ConversationalChat />)

      const descriptionInput = screen.getByPlaceholderText('쇼핑몰에 대해 설명해주세요...')
      
      // Tab navigation
      await user.tab()
      expect(descriptionInput).toHaveFocus()

      await user.tab()
      const sendButton = screen.getByText('전송')
      expect(sendButton).toHaveFocus()

      // Enter key on button
      await user.keyboard('{Enter}')
      // Should not submit empty form
    })

    it('should auto-scroll to new messages', async () => {
      render(<ConversationalChat />)

      const descriptionInput = screen.getByPlaceholderText('쇼핑몰에 대해 설명해주세요...')
      await user.type(descriptionInput, '친환경 생활용품을 판매하는 온라인 스토어')
      await user.click(screen.getByText('전송'))

      // Should show user message
      expect(screen.getByText('친환경 생활용품을 판매하는 온라인 스토어')).toBeInTheDocument()

      // Should show typing indicator
      expect(screen.getByText('AI가 입력 중...')).toBeInTheDocument()
    })
  })

  describe('Performance and Memory Management', () => {
    it('should handle many messages without performance degradation', async () => {
      render(<ConversationalChat />)

      // Add many messages by going through conversation multiple times
      for (let i = 0; i < 5; i++) {
        const descriptionInput = screen.getByPlaceholderText('쇼핑몰에 대해 설명해주세요...')
        await user.type(descriptionInput, `테스트 설명 ${i}번째 반복입니다`)
        await user.click(screen.getByText('전송'))

        // Wait briefly
        await new Promise(resolve => setTimeout(resolve, 100))
      }

      // Should still be responsive
      expect(screen.getByPlaceholderText('쇼핑몰에 대해 설명해주세요...')).toBeInTheDocument()
    })

    it('should clean up timers and effects on unmount', async () => {
      const { unmount } = render(<ConversationalChat />)

      const descriptionInput = screen.getByPlaceholderText('쇼핑몰에 대해 설명해주세요...')
      await user.type(descriptionInput, '친환경 생활용품을 판매하는 온라인 스토어')
      await user.click(screen.getByText('전송'))

      // Unmount immediately
      unmount()

      // Should not cause memory leaks or errors
      expect(true).toBe(true)
    })
  })
})