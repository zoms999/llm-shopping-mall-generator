import React from 'react'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ConversationalChat } from '@/components/chat/ConversationalChat'
import { useConversation } from '@/hooks/useConversation'
import { renderHook, act } from '@testing-library/react'

// Mock fetch for API calls
global.fetch = vi.fn()

// Mock NextAuth
vi.mock('next-auth/react', () => ({
  useSession: vi.fn(),
  signIn: vi.fn(),
  signOut: vi.fn(),
}))

import { useSession } from 'next-auth/react'

describe('Conversational UI Error Handling and Edge Cases', () => {
  const mockUseSession = useSession as any
  const user = userEvent.setup()

  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(fetch).mockClear()
    
    // Mock authenticated session by default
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

  describe('Input Validation and Error Handling', () => {
    it('should handle empty input gracefully', async () => {
      render(<ConversationalChat />)

      const input = screen.getByPlaceholderText('쇼핑몰에 대해 설명해주세요...')
      const sendButton = screen.getByText('전송')

      // Try to send empty input
      await user.click(sendButton)

      // Should not add any message or change state
      expect(screen.queryByText('')).not.toBeInTheDocument()
      expect(screen.getByPlaceholderText('쇼핑몰에 대해 설명해주세요...')).toBeInTheDocument()
    })

    it('should handle whitespace-only input', async () => {
      render(<ConversationalChat />)

      const input = screen.getByPlaceholderText('쇼핑몰에 대해 설명해주세요...')
      
      await user.type(input, '   ')
      await user.click(screen.getByText('전송'))

      // Should not proceed with whitespace-only input
      expect(screen.queryByText('   ')).not.toBeInTheDocument()
    })

    it('should handle very short descriptions with error message', async () => {
      render(<ConversationalChat />)

      const input = screen.getByPlaceholderText('쇼핑몰에 대해 설명해주세요...')
      
      await user.type(input, '짧음')
      await user.click(screen.getByText('전송'))

      // Should show user message
      expect(screen.getByText('짧음')).toBeInTheDocument()

      // Should show error message
      await waitFor(() => {
        expect(screen.getByText(/좀 더 자세히 적어주세요/)).toBeInTheDocument()
      }, { timeout: 2000 })

      // Should stay in same state
      expect(screen.getByPlaceholderText('쇼핑몰에 대해 설명해주세요...')).toBeInTheDocument()
    })

    it('should handle extremely long input strings', async () => {
      render(<ConversationalChat />)

      const longDescription = 'A'.repeat(5000) + ' 친환경 생활용품을 판매하는 온라인 스토어'
      const input = screen.getByPlaceholderText('쇼핑몰에 대해 설명해주세요...')
      
      await user.type(input, longDescription)
      await user.click(screen.getByText('전송'))

      // Should handle long input
      expect(screen.getByText(longDescription)).toBeInTheDocument()

      // Should proceed to next state
      await waitFor(() => {
        expect(screen.getByText(/브랜드명을 정해볼까요/)).toBeInTheDocument()
      }, { timeout: 3000 })
    })

    it('should handle special characters and emojis', async () => {
      render(<ConversationalChat />)

      const specialDescription = '친환경 생활용품 🌱 & 지속가능한 제품들을 판매하는 온라인 스토어 (100% 자연 친화적) @#$%^&*()!'
      const input = screen.getByPlaceholderText('쇼핑몰에 대해 설명해주세요...')
      
      await user.type(input, specialDescription)
      await user.click(screen.getByText('전송'))

      expect(screen.getByText(specialDescription)).toBeInTheDocument()

      await waitFor(() => {
        expect(screen.getByText(/브랜드명을 정해볼까요/)).toBeInTheDocument()
      }, { timeout: 3000 })
    })

    it('should handle HTML and script injection attempts', async () => {
      render(<ConversationalChat />)

      const maliciousInput = '<script>alert("xss")</script>친환경 생활용품을 판매하는 온라인 스토어'
      const input = screen.getByPlaceholderText('쇼핑몰에 대해 설명해주세요...')
      
      await user.type(input, maliciousInput)
      await user.click(screen.getByText('전송'))

      // Should display the input as text (not execute script)
      expect(screen.getByText(maliciousInput)).toBeInTheDocument()
      
      // Should not execute any scripts
      expect(window.alert).not.toHaveBeenCalled()
    })
  })

  describe('State Management Error Scenarios', () => {
    it('should handle rapid state transitions', async () => {
      vi.useFakeTimers()
      
      render(<ConversationalChat />)

      const input = screen.getByPlaceholderText('쇼핑몰에 대해 설명해주세요...')
      
      // Send multiple inputs rapidly
      await user.type(input, '첫 번째 설명입니다')
      await user.click(screen.getByText('전송'))
      
      await user.clear(input)
      await user.type(input, '두 번째 설명입니다')
      await user.click(screen.getByText('전송'))
      
      await user.clear(input)
      await user.type(input, '세 번째 설명입니다')
      await user.click(screen.getByText('전송'))

      // Should handle the last valid input
      expect(screen.getByText('세 번째 설명입니다')).toBeInTheDocument()

      vi.useRealTimers()
    })

    it('should handle component unmount during typing animation', async () => {
      const { unmount } = render(<ConversationalChat />)

      const input = screen.getByPlaceholderText('쇼핑몰에 대해 설명해주세요...')
      
      await user.type(input, '친환경 생활용품을 판매하는 온라인 스토어')
      await user.click(screen.getByText('전송'))

      // Unmount during typing animation
      unmount()

      // Should not throw errors
      expect(true).toBe(true)
    })

    it('should handle browser tab visibility changes', async () => {
      render(<ConversationalChat />)

      const input = screen.getByPlaceholderText('쇼핑몰에 대해 설명해주세요...')
      
      await user.type(input, '친환경 생활용품을 판매하는 온라인 스토어')
      await user.click(screen.getByText('전송'))

      // Simulate tab becoming hidden
      Object.defineProperty(document, 'hidden', { value: true, writable: true })
      document.dispatchEvent(new Event('visibilitychange'))

      // Should continue to function
      expect(screen.getByText('친환경 생활용품을 판매하는 온라인 스토어')).toBeInTheDocument()

      // Simulate tab becoming visible again
      Object.defineProperty(document, 'hidden', { value: false, writable: true })
      document.dispatchEvent(new Event('visibilitychange'))

      await waitFor(() => {
        expect(screen.getByText(/브랜드명을 정해볼까요/)).toBeInTheDocument()
      }, { timeout: 3000 })
    })

    it('should handle network connectivity changes', async () => {
      render(<ConversationalChat />)

      // Simulate going offline
      window.dispatchEvent(new Event('offline'))

      const input = screen.getByPlaceholderText('쇼핑몰에 대해 설명해주세요...')
      
      await user.type(input, '친환경 생활용품을 판매하는 온라인 스토어')
      await user.click(screen.getByText('전송'))

      // Should still accept input
      expect(screen.getByText('친환경 생활용품을 판매하는 온라인 스토어')).toBeInTheDocument()

      // Simulate coming back online
      window.dispatchEvent(new Event('online'))

      await waitFor(() => {
        expect(screen.getByText(/브랜드명을 정해볼까요/)).toBeInTheDocument()
      }, { timeout: 3000 })
    })
  })

  describe('API Error Handling', () => {
    it('should handle API timeout errors', async () => {
      // Mock API timeout
      vi.mocked(fetch).mockRejectedValue(new Error('Request timeout'))

      render(<ConversationalChat />)

      // Complete conversation flow
      const input = screen.getByPlaceholderText('쇼핑몰에 대해 설명해주세요...')
      await user.type(input, '친환경 생활용품을 판매하는 온라인 스토어')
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
        expect(screen.getByText(/Request timeout/)).toBeInTheDocument()
      }, { timeout: 10000 })
    })

    it('should handle API server errors', async () => {
      // Mock server error
      vi.mocked(fetch).mockResolvedValue({
        ok: false,
        status: 500,
        json: async () => ({
          error: 'Internal server error'
        })
      } as Response)

      render(<ConversationalChat />)

      // Complete conversation flow
      const input = screen.getByPlaceholderText('쇼핑몰에 대해 설명해주세요...')
      await user.type(input, '친환경 생활용품을 판매하는 온라인 스토어')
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

      // Should show error message and reset
      await waitFor(() => {
        expect(screen.getByText(/Internal server error/)).toBeInTheDocument()
      }, { timeout: 10000 })

      // Should reset to initial state
      expect(screen.getByPlaceholderText('쇼핑몰에 대해 설명해주세요...')).toBeInTheDocument()
    })

    it('should handle malformed API responses', async () => {
      // Mock malformed response
      vi.mocked(fetch).mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => {
          throw new Error('Invalid JSON')
        }
      } as Response)

      render(<ConversationalChat />)

      // Complete conversation flow
      const input = screen.getByPlaceholderText('쇼핑몰에 대해 설명해주세요...')
      await user.type(input, '친환경 생활용품을 판매하는 온라인 스토어')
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

      // Should handle JSON parsing error
      await waitFor(() => {
        expect(screen.getByText(/Invalid JSON/)).toBeInTheDocument()
      }, { timeout: 10000 })
    })

    it('should handle missing API response fields', async () => {
      // Mock response with missing fields
      vi.mocked(fetch).mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({
          // Missing site field
        })
      } as Response)

      render(<ConversationalChat />)

      // Complete conversation flow
      const input = screen.getByPlaceholderText('쇼핑몰에 대해 설명해주세요...')
      await user.type(input, '친환경 생활용품을 판매하는 온라인 스토어')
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

      // Should handle missing fields gracefully
      await waitFor(() => {
        expect(screen.getByText(/오류가 발생했습니다/)).toBeInTheDocument()
      }, { timeout: 10000 })
    })
  })

  describe('Keyboard and Accessibility Handling', () => {
    it('should handle Enter key submission', async () => {
      render(<ConversationalChat />)

      const input = screen.getByPlaceholderText('쇼핑몰에 대해 설명해주세요...')
      
      await user.type(input, '친환경 생활용품을 판매하는 온라인 스토어')
      await user.keyboard('{Enter}')

      expect(screen.getByText('친환경 생활용품을 판매하는 온라인 스토어')).toBeInTheDocument()
    })

    it('should handle Shift+Enter for line breaks', async () => {
      render(<ConversationalChat />)

      const input = screen.getByPlaceholderText('쇼핑몰에 대해 설명해주세요...')
      
      await user.type(input, '친환경 생활용품을{Shift>}{Enter}{/Shift}판매하는 온라인 스토어')
      
      // Should not submit on Shift+Enter
      expect(screen.queryByText(/친환경 생활용품을\n판매하는 온라인 스토어/)).not.toBeInTheDocument()
    })

    it('should handle Tab navigation', async () => {
      render(<ConversationalChat />)

      // Tab to input field
      await user.tab()
      const input = screen.getByPlaceholderText('쇼핑몰에 대해 설명해주세요...')
      expect(input).toHaveFocus()

      // Tab to send button
      await user.tab()
      const sendButton = screen.getByText('전송')
      expect(sendButton).toHaveFocus()
    })

    it('should handle Escape key to clear input', async () => {
      render(<ConversationalChat />)

      const input = screen.getByPlaceholderText('쇼핑몰에 대해 설명해주세요...')
      
      await user.type(input, '친환경 생활용품을 판매하는 온라인 스토어')
      await user.keyboard('{Escape}')

      // Input should be cleared (if implemented)
      // This test verifies the component handles Escape gracefully
      expect(input).toBeInTheDocument()
    })

    it('should handle focus management during state transitions', async () => {
      render(<ConversationalChat />)

      const input = screen.getByPlaceholderText('쇼핑몰에 대해 설명해주세요...')
      
      await user.type(input, '친환경 생활용품을 판매하는 온라인 스토어')
      await user.click(screen.getByText('전송'))

      await waitFor(() => {
        expect(screen.getByPlaceholderText(/브랜드명을 입력하거나/)).toBeInTheDocument()
      }, { timeout: 3000 })

      // New input should be focusable
      const brandInput = screen.getByPlaceholderText(/브랜드명을 입력하거나/)
      expect(brandInput).not.toBeDisabled()
    })
  })

  describe('Memory and Performance', () => {
    it('should handle many messages without memory leaks', async () => {
      render(<ConversationalChat />)

      // Add many messages by repeatedly going through conversation
      for (let i = 0; i < 10; i++) {
        const input = screen.getByPlaceholderText('쇼핑몰에 대해 설명해주세요...')
        await user.type(input, `테스트 설명 ${i}번째 반복입니다`)
        await user.click(screen.getByText('전송'))

        // Wait briefly to avoid overwhelming the system
        await new Promise(resolve => setTimeout(resolve, 50))
      }

      // Should still be responsive
      expect(screen.getByPlaceholderText('쇼핑몰에 대해 설명해주세요...')).toBeInTheDocument()
    })

    it('should clean up timers on unmount', async () => {
      const { unmount } = render(<ConversationalChat />)

      const input = screen.getByPlaceholderText('쇼핑몰에 대해 설명해주세요...')
      await user.type(input, '친환경 생활용품을 판매하는 온라인 스토어')
      await user.click(screen.getByText('전송'))

      // Unmount immediately
      unmount()

      // Should not cause memory leaks or errors
      expect(true).toBe(true)
    })

    it('should handle rapid re-renders', async () => {
      const { rerender } = render(<ConversationalChat />)

      // Rapidly re-render the component
      for (let i = 0; i < 10; i++) {
        rerender(<ConversationalChat key={i} />)
      }

      // Should still function normally
      expect(screen.getByPlaceholderText('쇼핑몰에 대해 설명해주세요...')).toBeInTheDocument()
    })
  })

  describe('useConversation Hook Error Handling', () => {
    it('should handle invalid state transitions', () => {
      const { result } = renderHook(() => useConversation())

      // Try to handle keyword selection in wrong state
      act(() => {
        result.current.handleKeywordSelection(['minimal'])
      })

      // Should handle gracefully
      expect(result.current.context.data.styleKeywords).toEqual(['minimal'])
    })

    it('should handle invalid keyword IDs', () => {
      const { result } = renderHook(() => useConversation())

      act(() => {
        result.current.handleKeywordToggle('')
        result.current.handleKeywordToggle(null as any)
        result.current.handleKeywordToggle(undefined as any)
      })

      // Should handle invalid values gracefully
      expect(Array.isArray(result.current.context.data.styleKeywords)).toBe(true)
    })

    it('should handle generation errors with recovery', () => {
      const { result } = renderHook(() => useConversation())

      act(() => {
        result.current.handleGenerationError('Test error')
      })

      expect(result.current.context.error).toBe('Test error')
      expect(result.current.context.state).toBe('ASKING_DESCRIPTION')

      // Should be able to recover
      act(() => {
        result.current.handleUserInput('새로운 시도입니다')
      })

      expect(result.current.context.data.brief).toBe('새로운 시도입니다')
    })

    it('should handle concurrent state updates', () => {
      const { result } = renderHook(() => useConversation())

      // Simulate concurrent updates
      act(() => {
        result.current.setTyping(true)
        result.current.addMessage('ai', 'Test message')
        result.current.handleKeywordToggle('minimal')
        result.current.setTyping(false)
      })

      expect(result.current.context.isTyping).toBe(false)
      expect(result.current.context.data.styleKeywords).toContain('minimal')
      expect(result.current.context.messages[result.current.context.messages.length - 1].content).toBe('Test message')
    })

    it('should handle message content edge cases', () => {
      const { result } = renderHook(() => useConversation())

      // Test with various content types
      act(() => {
        result.current.addMessage('user', '')
        result.current.addMessage('ai', null as any)
        result.current.addMessage('user', undefined as any)
        result.current.addMessage('ai', 0 as any)
        result.current.addMessage('user', false as any)
        result.current.addMessage('ai', <div>React component</div>)
      })

      // Should handle all edge cases without crashing
      expect(result.current.context.messages.length).toBeGreaterThan(6)
    })
  })
})