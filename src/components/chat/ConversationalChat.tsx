"use client"

import { useEffect, useRef } from 'react'
import { useConversation } from '@/hooks/useConversation'
import { ChatContainer, ChatMessage, TypingIndicator, UserInput, KeywordSelector, PREDEFINED_KEYWORDS } from '@/components/chat'
import { GenerationProgress, useGenerationProgress } from './GenerationProgress'
import type { KeywordOption } from '@/components/chat'

interface ConversationalChatProps {
  onSiteGenerated?: (siteId: string, siteSlug: string) => void
  onGenerationStart?: () => void
  className?: string
}

export function ConversationalChat({ 
  onSiteGenerated, 
  onGenerationStart,
  className = "" 
}: ConversationalChatProps) {
  const {
    context,
    handleUserInput,
    handleKeywordToggle,
    handleKeywordSelection,
    startGeneration,
    updateGenerationProgress,
    handleGenerationSuccess,
    handleGenerationError,
    resetConversation
  } = useConversation()

  const {
    simulateProgress
  } = useGenerationProgress()

  const messagesEndRef = useRef<HTMLDivElement>(null)

  // Define generateSite function before useEffect
  const generateSite = async () => {
    try {
      // Start progress simulation
      const progressSteps = ['analyzing', 'style-guide', 'content-generation', 'layout-design', 'finalization']
      const stepDurations = [1500, 2000, 3000, 2000, 1000]

      // Run progress simulation and API call in parallel
      const progressPromise = (async () => {
        for (let i = 0; i < progressSteps.length; i++) {
          updateGenerationProgress(progressSteps[i])
          await new Promise(resolve => setTimeout(resolve, stepDurations[i]))
        }
      })()

      const apiPromise = fetch('/api/generate-site', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          brief: context.data.brief,
          brandName: context.data.brandName,
          styleKeywords: context.data.styleKeywords.join(', ')
        }),
      })

      // Wait for both progress simulation and API call
      const [, response] = await Promise.all([progressPromise, apiPromise])

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error || 'Failed to generate site')
      }

      const data = await response.json()
      handleGenerationSuccess(data.site.id, data.site.slug)
    } catch (error) {
      console.error('Site generation error:', error)
      handleGenerationError(error instanceof Error ? error.message : 'Unknown error occurred')
    }
  }

  // Auto-scroll to bottom when new messages arrive
  useEffect(() => {
    if (messagesEndRef.current && typeof messagesEndRef.current.scrollIntoView === 'function') {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' })
    }
  }, [context.messages, context.isTyping])

  // Handle generation state
  useEffect(() => {
    console.log('Generation effect triggered, state:', context.state, 'brief:', context.data.brief)
    if (context.state === 'GENERATING' && context.data.brief) {
      console.log('Starting site generation...')
      // Trigger actual site generation
      onGenerationStart?.()
      generateSite()
    }
  }, [context.state, context.data.brief, onGenerationStart])

  // Handle successful generation callback
  useEffect(() => {
    if (context.state === 'DONE' && context.generatedSiteId && context.generatedSiteSlug) {
      onSiteGenerated?.(context.generatedSiteId, context.generatedSiteSlug)
    }
  }, [context.state, context.generatedSiteId, context.generatedSiteSlug, onSiteGenerated])

  const renderKeywordSelector = () => {
    if (context.state !== 'SELECTING_KEYWORDS') return null

    return (
      <div className="mb-8 pb-4">
        <KeywordSelector
          keywords={PREDEFINED_KEYWORDS}
          selectedKeywords={context.data.styleKeywords}
          onKeywordToggle={handleKeywordToggle}
          onConfirm={() => {
            console.log('Keyword selection confirmed:', context.data.styleKeywords)
            if (context.data.styleKeywords.length > 0) {
              handleKeywordSelection(context.data.styleKeywords)
            }
          }}
          disabled={context.isTyping}
        />
      </div>
    )
  }

  const renderGenerationProgress = () => {
    if (context.state !== 'GENERATING') return null

    return (
      <div className="mb-4">
        <GenerationProgress
          steps={[
            {
              id: 'analyzing',
              title: '요구사항 분석',
              description: '입력하신 정보를 분석하고 있습니다...',
              status: 'pending'
            },
            {
              id: 'style-guide',
              title: '스타일 가이드 생성',
              description: '브랜드에 맞는 색상과 디자인을 결정하고 있습니다...',
              status: 'pending'
            },
            {
              id: 'content-generation',
              title: '콘텐츠 생성',
              description: 'AI가 상품과 섹션 내용을 생성하고 있습니다...',
              status: 'pending'
            },
            {
              id: 'layout-design',
              title: '레이아웃 설계',
              description: '최적의 쇼핑몰 구조를 설계하고 있습니다...',
              status: 'pending'
            },
            {
              id: 'finalization',
              title: '최종 검토',
              description: '생성된 쇼핑몰을 검토하고 마무리하고 있습니다...',
              status: 'pending'
            }
          ]}
          currentStepId={context.generationStep}
          onComplete={() => {
            // Progress completed, but we wait for actual API response
          }}
          onError={(error) => {
            handleGenerationError(error)
          }}
        />
      </div>
    )
  }

  const renderSitePreview = () => {
    if (context.state !== 'DONE' || !context.generatedSiteSlug) return null

    return (
      <div className="mb-4 p-4 border border-gray-200 rounded-lg bg-gray-50">
        <h4 className="text-sm font-medium text-gray-900 mb-2">생성된 쇼핑몰 미리보기</h4>
        <div className="space-y-3">
          <div className="aspect-video bg-white border border-gray-200 rounded-lg flex items-center justify-center">
            <div className="text-center text-gray-500">
              <div className="w-16 h-16 mx-auto mb-2 bg-indigo-100 rounded-lg flex items-center justify-center">
                <svg className="w-8 h-8 text-indigo-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />
                </svg>
              </div>
              <p className="text-sm">쇼핑몰 미리보기</p>
            </div>
          </div>
          
          <div className="flex space-x-2">
            <a
              href={`/site/${context.generatedSiteSlug}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 px-3 py-2 bg-indigo-600 text-white text-sm rounded-lg hover:bg-indigo-700 text-center"
            >
              사이트 보기
            </a>
            <button
              onClick={() => {
                if (typeof window !== 'undefined') {
                  window.location.href = '/dashboard'
                }
              }}
              className="flex-1 px-3 py-2 bg-green-600 text-white text-sm rounded-lg hover:bg-green-700"
            >
              대시보드로
            </button>
            <button
              onClick={resetConversation}
              className="flex-1 px-3 py-2 bg-gray-200 text-gray-700 text-sm rounded-lg hover:bg-gray-300"
            >
              다시 생성
            </button>
          </div>
        </div>
      </div>
    )
  }

  const shouldShowUserInput = () => {
    return context.state === 'ASKING_DESCRIPTION' || context.state === 'ASKING_BRAND'
  }

  const getUserInputPlaceholder = () => {
    switch (context.state) {
      case 'ASKING_DESCRIPTION':
        return '쇼핑몰에 대해 설명해주세요...'
      case 'ASKING_BRAND':
        return '브랜드명을 입력하거나 "없음"이라고 입력하세요...'
      default:
        return '메시지를 입력하세요...'
    }
  }

  return (
    <div className={`h-full flex flex-col ${className}`}>
      <ChatContainer>
        {/* Messages Area */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {context.messages.map((message) => (
            <ChatMessage key={message.id} message={message} />
          ))}
          
          {context.isTyping && <TypingIndicator />}
          
          {renderKeywordSelector()}
          {renderGenerationProgress()}
          {renderSitePreview()}
          
          <div ref={messagesEndRef} />
        </div>

        {/* Input Area */}
        {shouldShowUserInput() && (
          <UserInput
            onSendMessage={handleUserInput}
            placeholder={getUserInputPlaceholder()}
            disabled={context.isTyping || context.state === 'GENERATING'}
            loading={context.isTyping}
          />
        )}

        {/* Generation Status */}
        {context.state === 'GENERATING' && (
          <div className="border-t border-gray-200 p-4 bg-gray-50">
            <div className="flex items-center space-x-3">
              <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-indigo-600"></div>
              <span className="text-sm text-gray-600">쇼핑몰을 생성하고 있습니다...</span>
            </div>
          </div>
        )}

        {/* Error Display */}
        {context.error && (
          <div className="border-t border-red-200 p-4 bg-red-50">
            <div className="flex items-center space-x-2">
              <svg className="w-5 h-5 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <span className="text-sm text-red-700">{context.error}</span>
            </div>
          </div>
        )}
      </ChatContainer>
    </div>
  )
}