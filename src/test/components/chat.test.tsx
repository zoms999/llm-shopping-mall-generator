import React from 'react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { ChatContainer } from '@/components/chat/ChatContainer'
import { ChatMessage } from '@/components/chat/ChatMessage'
import { UserInput } from '@/components/chat/UserInput'
import { KeywordSelector, PREDEFINED_KEYWORDS } from '@/components/chat/KeywordSelector'
import type { Message } from '@/components/chat/ChatMessage'

describe('Chat Components', () => {
  describe('ChatContainer', () => {
    it('renders with header and children', () => {
      render(
        <ChatContainer>
          <div data-testid="chat-content">Test Content</div>
        </ChatContainer>
      )

      expect(screen.getByText('q.shop AI')).toBeInTheDocument()
      expect(screen.getByText('쇼핑몰 생성 도우미')).toBeInTheDocument()
      expect(screen.getByText('온라인')).toBeInTheDocument()
      expect(screen.getByTestId('chat-content')).toBeInTheDocument()
    })
  })

  describe('ChatMessage', () => {
    const mockMessage: Message = {
      id: '1',
      type: 'ai',
      content: 'Hello, how can I help you?',
      timestamp: new Date('2024-01-01T12:00:00Z')
    }

    it('renders AI message correctly', () => {
      render(<ChatMessage message={mockMessage} />)
      
      expect(screen.getByText('Hello, how can I help you?')).toBeInTheDocument()
      expect(screen.getByText('Q')).toBeInTheDocument() // AI avatar
    })

    it('renders user message correctly', () => {
      const userMessage: Message = {
        ...mockMessage,
        type: 'user',
        content: 'I need help creating a site'
      }

      render(<ChatMessage message={userMessage} />)
      
      expect(screen.getByText('I need help creating a site')).toBeInTheDocument()
      expect(screen.getByText('U')).toBeInTheDocument() // User avatar
    })

    it('renders ReactNode content', () => {
      const messageWithComponent: Message = {
        ...mockMessage,
        content: <div data-testid="custom-content">Custom Component</div>
      }

      render(<ChatMessage message={messageWithComponent} />)
      
      expect(screen.getByTestId('custom-content')).toBeInTheDocument()
    })
  })

  describe('UserInput', () => {
    it('calls onSendMessage when send button is clicked', () => {
      const mockOnSend = vi.fn()
      render(<UserInput onSendMessage={mockOnSend} />)

      const textarea = screen.getByPlaceholderText('메시지를 입력하세요...')
      const sendButton = screen.getByText('전송')

      fireEvent.change(textarea, { target: { value: 'Test message' } })
      fireEvent.click(sendButton)

      expect(mockOnSend).toHaveBeenCalledWith('Test message')
    })

    it('calls onSendMessage when Enter is pressed', () => {
      const mockOnSend = vi.fn()
      render(<UserInput onSendMessage={mockOnSend} />)

      const textarea = screen.getByPlaceholderText('메시지를 입력하세요...')

      fireEvent.change(textarea, { target: { value: 'Test message' } })
      fireEvent.keyDown(textarea, { key: 'Enter', code: 'Enter' })

      expect(mockOnSend).toHaveBeenCalledWith('Test message')
    })

    it('does not send empty messages', () => {
      const mockOnSend = vi.fn()
      render(<UserInput onSendMessage={mockOnSend} />)

      const sendButton = screen.getByText('전송')
      fireEvent.click(sendButton)

      expect(mockOnSend).not.toHaveBeenCalled()
    })

    it('disables input when loading', () => {
      const mockOnSend = vi.fn()
      render(<UserInput onSendMessage={mockOnSend} loading={true} />)

      const textarea = screen.getByPlaceholderText('메시지를 입력하세요...')
      const sendButton = screen.getByRole('button')

      expect(textarea).toBeDisabled()
      expect(sendButton).toBeDisabled()
    })
  })

  describe('KeywordSelector', () => {
    const mockOnToggle = vi.fn()
    const mockOnConfirm = vi.fn()

    beforeEach(() => {
      mockOnToggle.mockClear()
      mockOnConfirm.mockClear()
    })

    it('renders predefined keywords', () => {
      render(
        <KeywordSelector
          keywords={PREDEFINED_KEYWORDS}
          selectedKeywords={[]}
          onKeywordToggle={mockOnToggle}
          onConfirm={mockOnConfirm}
        />
      )

      expect(screen.getByText('미니멀')).toBeInTheDocument()
      expect(screen.getByText('모던')).toBeInTheDocument()
      expect(screen.getByText('따뜻한 색감')).toBeInTheDocument()
    })

    it('calls onKeywordToggle when keyword is clicked', () => {
      render(
        <KeywordSelector
          keywords={PREDEFINED_KEYWORDS}
          selectedKeywords={[]}
          onKeywordToggle={mockOnToggle}
          onConfirm={mockOnConfirm}
        />
      )

      const minimalKeyword = screen.getByText('미니멀')
      fireEvent.click(minimalKeyword)

      expect(mockOnToggle).toHaveBeenCalledWith('minimal')
    })

    it('shows selected keywords', () => {
      render(
        <KeywordSelector
          keywords={PREDEFINED_KEYWORDS}
          selectedKeywords={['minimal', 'modern']}
          onKeywordToggle={mockOnToggle}
          onConfirm={mockOnConfirm}
        />
      )

      expect(screen.getByText('선택된 키워드:')).toBeInTheDocument()
    })

    it('enables confirm button when keywords are selected', () => {
      render(
        <KeywordSelector
          keywords={PREDEFINED_KEYWORDS}
          selectedKeywords={['minimal']}
          onKeywordToggle={mockOnToggle}
          onConfirm={mockOnConfirm}
        />
      )

      const confirmButton = screen.getByText('선택 완료')
      expect(confirmButton).not.toBeDisabled()

      fireEvent.click(confirmButton)
      expect(mockOnConfirm).toHaveBeenCalled()
    })

    it('disables confirm button when no keywords are selected', () => {
      render(
        <KeywordSelector
          keywords={PREDEFINED_KEYWORDS}
          selectedKeywords={[]}
          onKeywordToggle={mockOnToggle}
          onConfirm={mockOnConfirm}
        />
      )

      const confirmButton = screen.getByText('키워드를 선택해주세요')
      expect(confirmButton).toBeDisabled()
    })
  })
})