"use client"

import { useReducer, useCallback } from 'react'
import type { Message } from '@/components/chat'

// Conversation states
export type ConversationState = 
  | 'ASKING_DESCRIPTION'
  | 'ASKING_BRAND'
  | 'SELECTING_KEYWORDS'
  | 'GENERATING'
  | 'DONE'

// Form data collected during conversation
export interface ConversationData {
  brief: string
  brandName: string
  styleKeywords: string[]
}

// Conversation context
export interface ConversationContext {
  state: ConversationState
  messages: Message[]
  data: ConversationData
  isTyping: boolean
  generationStep?: string
  generatedSiteId?: string
  generatedSiteSlug?: string
  error?: string
}

// Actions for conversation state management
export type ConversationAction =
  | { type: 'ADD_MESSAGE'; payload: Omit<Message, 'id' | 'timestamp'> }
  | { type: 'SET_TYPING'; payload: boolean }
  | { type: 'SET_BRIEF'; payload: string }
  | { type: 'SET_BRAND_NAME'; payload: string }
  | { type: 'SET_KEYWORDS'; payload: string[] }
  | { type: 'NEXT_STATE' }
  | { type: 'SET_GENERATING' }
  | { type: 'SET_GENERATION_PROGRESS'; payload: string }
  | { type: 'SET_GENERATION_SUCCESS'; payload: { siteId: string; siteSlug: string } }
  | { type: 'SET_GENERATION_ERROR'; payload: string }
  | { type: 'RESET_CONVERSATION' }

// Initial state
const initialState: ConversationContext = {
  state: 'ASKING_DESCRIPTION',
  messages: [],
  data: {
    brief: '',
    brandName: '',
    styleKeywords: []
  },
  isTyping: false
}

// State reducer
function conversationReducer(state: ConversationContext, action: ConversationAction): ConversationContext {
  switch (action.type) {
    case 'ADD_MESSAGE':
      return {
        ...state,
        messages: [
          ...state.messages,
          {
            ...action.payload,
            id: Date.now().toString(),
            timestamp: new Date()
          }
        ]
      }

    case 'SET_TYPING':
      return {
        ...state,
        isTyping: action.payload
      }

    case 'SET_BRIEF':
      return {
        ...state,
        data: {
          ...state.data,
          brief: action.payload
        }
      }

    case 'SET_BRAND_NAME':
      return {
        ...state,
        data: {
          ...state.data,
          brandName: action.payload
        }
      }

    case 'SET_KEYWORDS':
      return {
        ...state,
        data: {
          ...state.data,
          styleKeywords: action.payload
        }
      }

    case 'NEXT_STATE':
      const nextState = getNextState(state.state)
      console.log('State transition:', state.state, '->', nextState)
      return {
        ...state,
        state: nextState
      }

    case 'SET_GENERATING':
      return {
        ...state,
        state: 'GENERATING',
        generationStep: 'analyzing',
        error: undefined
      }

    case 'SET_GENERATION_PROGRESS':
      return {
        ...state,
        generationStep: action.payload
      }

    case 'SET_GENERATION_SUCCESS':
      return {
        ...state,
        state: 'DONE',
        generationStep: undefined,
        generatedSiteId: action.payload.siteId,
        generatedSiteSlug: action.payload.siteSlug,
        error: undefined
      }

    case 'SET_GENERATION_ERROR':
      return {
        ...state,
        state: 'ASKING_DESCRIPTION', // Reset to beginning on error
        generationStep: undefined,
        error: action.payload
      }

    case 'RESET_CONVERSATION':
      return {
        ...initialState,
        messages: [{
          id: Date.now().toString(),
          type: 'ai',
          content: getWelcomeMessage(),
          timestamp: new Date()
        }]
      }

    default:
      return state
  }
}

// Helper function to determine next state
function getNextState(currentState: ConversationState): ConversationState {
  switch (currentState) {
    case 'ASKING_DESCRIPTION':
      return 'ASKING_BRAND'
    case 'ASKING_BRAND':
      return 'SELECTING_KEYWORDS'
    case 'SELECTING_KEYWORDS':
      return 'GENERATING'
    case 'GENERATING':
      return 'DONE'
    case 'DONE':
      return 'DONE'
    default:
      return 'ASKING_DESCRIPTION'
  }
}

// Welcome message
function getWelcomeMessage(): string {
  return `안녕하세요! q.shop AI입니다. 🛍️

새로운 쇼핑몰을 만들어드릴게요! 몇 가지 질문을 통해 맞춤형 쇼핑몰을 생성해드리겠습니다.

먼저, 어떤 쇼핑몰을 만들고 싶으신지 설명해주세요. 예를 들어:
• "친환경 생활용품을 판매하는 온라인 스토어"
• "수제 액세서리 전문 쇼핑몰"
• "반려동물 용품 종합 쇼핑몰"

자세히 설명해주실수록 더 좋은 쇼핑몰을 만들어드릴 수 있어요!`
}

// State-specific AI messages
export function getStateMessage(state: ConversationState, data: ConversationData): string {
  switch (state) {
    case 'ASKING_BRAND':
      return `좋은 아이디어네요! "${data.brief}"

이제 브랜드명을 정해볼까요? 브랜드명이 있으시면 알려주세요. 없으시다면 "없음" 또는 "건너뛰기"라고 말씀해주세요.

브랜드명은 사이트의 로고와 헤더에 표시됩니다.`

    case 'SELECTING_KEYWORDS':
      const brandText = data.brandName ? `"${data.brandName}" 브랜드의` : '이'
      return `${brandText} 쇼핑몰의 스타일을 정해볼까요!

아래에서 원하는 스타일 키워드들을 선택해주세요. 여러 개를 선택하실 수 있습니다.`

    case 'GENERATING':
      return `모든 정보를 수집했습니다! 이제 쇼핑몰을 생성하고 있어요...

📝 사이트 설명: ${data.brief}
${data.brandName ? `🏷️ 브랜드명: ${data.brandName}` : ''}
🎨 스타일: ${data.styleKeywords.join(', ')}

잠시만 기다려주세요!`

    case 'DONE':
      return `🎉 쇼핑몰 생성이 완료되었습니다!

아래에서 생성된 쇼핑몰을 미리보기로 확인하실 수 있습니다. 마음에 들지 않으시면 다시 생성하거나, 만족하시면 대시보드에서 관리하실 수 있어요.`

    default:
      return getWelcomeMessage()
  }
}

// Custom hook for conversation management
export function useConversation() {
  const [context, dispatch] = useReducer(conversationReducer, {
    ...initialState,
    messages: [{
      id: Date.now().toString(),
      type: 'ai',
      content: getWelcomeMessage(),
      timestamp: new Date()
    }]
  })

  // Add message to conversation
  const addMessage = useCallback((type: 'ai' | 'user', content: string | React.ReactNode) => {
    dispatch({ type: 'ADD_MESSAGE', payload: { type, content } })
  }, [])

  // Set typing indicator
  const setTyping = useCallback((isTyping: boolean) => {
    dispatch({ type: 'SET_TYPING', payload: isTyping })
  }, [])

  // Handle user input based on current state
  const handleUserInput = useCallback((input: string) => {
    // Add user message
    addMessage('user', input)

    // Process input based on current state
    switch (context.state) {
      case 'ASKING_DESCRIPTION':
        if (input.trim().length >= 10) {
          dispatch({ type: 'SET_BRIEF', payload: input.trim() })
          
          // Show typing and then AI response
          setTyping(true)
          setTimeout(() => {
            setTyping(false)
            dispatch({ type: 'NEXT_STATE' })
            addMessage('ai', getStateMessage('ASKING_BRAND', { ...context.data, brief: input.trim() }))
          }, 1500)
        } else {
          // Show error message
          setTyping(true)
          setTimeout(() => {
            setTyping(false)
            addMessage('ai', '사이트 설명을 좀 더 자세히 적어주세요. 최소 10자 이상 입력해주시면 됩니다.')
          }, 1000)
        }
        break

      case 'ASKING_BRAND':
        const brandName = input.trim().toLowerCase() === '없음' || input.trim().toLowerCase() === '건너뛰기' 
          ? '' 
          : input.trim()
        
        dispatch({ type: 'SET_BRAND_NAME', payload: brandName })
        
        setTyping(true)
        setTimeout(() => {
          setTyping(false)
          dispatch({ type: 'NEXT_STATE' })
          addMessage('ai', getStateMessage('SELECTING_KEYWORDS', { ...context.data, brandName }))
        }, 1500)
        break

      default:
        // For other states, just acknowledge the message
        setTyping(true)
        setTimeout(() => {
          setTyping(false)
          addMessage('ai', '죄송합니다. 현재 단계에서는 다른 입력을 받을 수 없습니다.')
        }, 1000)
    }
  }, [context.state, context.data, addMessage, setTyping])

  // Handle keyword toggle
  const handleKeywordToggle = useCallback((keywordId: string) => {
    const currentKeywords = context.data.styleKeywords
    const newKeywords = currentKeywords.includes(keywordId)
      ? currentKeywords.filter(id => id !== keywordId)
      : [...currentKeywords, keywordId]
    
    dispatch({ type: 'SET_KEYWORDS', payload: newKeywords })
  }, [context.data.styleKeywords])

  // Handle keyword selection completion
  const handleKeywordSelection = useCallback((keywords: string[]) => {
    console.log('handleKeywordSelection called with:', keywords)
    dispatch({ type: 'SET_KEYWORDS', payload: keywords })
    
    setTyping(true)
    setTimeout(() => {
      setTyping(false)
      console.log('Transitioning to next state from SELECTING_KEYWORDS')
      dispatch({ type: 'NEXT_STATE' })
      addMessage('ai', getStateMessage('GENERATING', { ...context.data, styleKeywords: keywords }))
    }, 1500)
  }, [context.data, addMessage, setTyping])

  // Start generation process
  const startGeneration = useCallback(() => {
    dispatch({ type: 'SET_GENERATING' })
  }, [])

  // Update generation progress
  const updateGenerationProgress = useCallback((step: string) => {
    dispatch({ type: 'SET_GENERATION_PROGRESS', payload: step })
  }, [])

  // Handle generation success
  const handleGenerationSuccess = useCallback((siteId: string, siteSlug: string) => {
    dispatch({ type: 'SET_GENERATION_SUCCESS', payload: { siteId, siteSlug } })
    addMessage('ai', getStateMessage('DONE', context.data))
  }, [context.data, addMessage])

  // Handle generation error
  const handleGenerationError = useCallback((error: string) => {
    dispatch({ type: 'SET_GENERATION_ERROR', payload: error })
    addMessage('ai', `죄송합니다. 쇼핑몰 생성 중 오류가 발생했습니다: ${error}\n\n다시 시도해보시겠어요?`)
  }, [addMessage])

  // Reset conversation
  const resetConversation = useCallback(() => {
    dispatch({ type: 'RESET_CONVERSATION' })
  }, [])

  return {
    context,
    addMessage,
    setTyping,
    handleUserInput,
    handleKeywordToggle,
    handleKeywordSelection,
    startGeneration,
    updateGenerationProgress,
    handleGenerationSuccess,
    handleGenerationError,
    resetConversation
  }
}