"use client"

import { useEffect, useState } from 'react'

export interface GenerationStep {
  id: string
  title: string
  description: string
  status: 'pending' | 'in-progress' | 'completed' | 'error'
  duration?: number
}

interface GenerationProgressProps {
  steps: GenerationStep[]
  currentStepId?: string
  onComplete?: () => void
  onError?: (error: string) => void
  className?: string
}

const DEFAULT_STEPS: GenerationStep[] = [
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
]

export function GenerationProgress({ 
  steps = DEFAULT_STEPS, 
  currentStepId,
  onComplete,
  onError,
  className = "" 
}: GenerationProgressProps) {
  const [localSteps, setLocalSteps] = useState<GenerationStep[]>(steps)
  const [progress, setProgress] = useState(0)

  // Update steps based on current step
  useEffect(() => {
    if (!currentStepId) return

    setLocalSteps(prevSteps => {
      const newSteps = [...prevSteps]
      const currentIndex = newSteps.findIndex(step => step.id === currentStepId)
      
      if (currentIndex === -1) return prevSteps

      // Mark previous steps as completed
      for (let i = 0; i < currentIndex; i++) {
        if (newSteps[i].status === 'pending' || newSteps[i].status === 'in-progress') {
          newSteps[i].status = 'completed'
        }
      }

      // Mark current step as in-progress
      if (newSteps[currentIndex].status === 'pending') {
        newSteps[currentIndex].status = 'in-progress'
      }

      return newSteps
    })

    // Update progress
    const currentIndex = steps.findIndex(step => step.id === currentStepId)
    const newProgress = ((currentIndex + 1) / steps.length) * 100
    setProgress(newProgress)
  }, [currentStepId, steps])

  // Check if all steps are completed
  useEffect(() => {
    const allCompleted = localSteps.every(step => step.status === 'completed')
    if (allCompleted && onComplete) {
      onComplete()
    }
  }, [localSteps, onComplete])

  const getStepIcon = (step: GenerationStep) => {
    switch (step.status) {
      case 'completed':
        return (
          <div className="w-8 h-8 bg-green-500 rounded-full flex items-center justify-center">
            <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
          </div>
        )
      case 'in-progress':
        return (
          <div className="w-8 h-8 bg-indigo-500 rounded-full flex items-center justify-center">
            <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
          </div>
        )
      case 'error':
        return (
          <div className="w-8 h-8 bg-red-500 rounded-full flex items-center justify-center">
            <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </div>
        )
      default:
        return (
          <div className="w-8 h-8 bg-gray-300 rounded-full flex items-center justify-center">
            <div className="w-3 h-3 bg-gray-500 rounded-full"></div>
          </div>
        )
    }
  }

  return (
    <div className={`bg-white border border-gray-200 rounded-lg p-4 ${className}`}>
      {/* Progress Header */}
      <div className="mb-4">
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-sm font-medium text-gray-900">쇼핑몰 생성 진행상황</h3>
          <span className="text-sm text-gray-500">{Math.round(progress)}%</span>
        </div>
        
        {/* Progress Bar */}
        <div className="w-full bg-gray-200 rounded-full h-2">
          <div 
            className="bg-indigo-600 h-2 rounded-full transition-all duration-500 ease-out"
            style={{ width: `${progress}%` }}
          ></div>
        </div>
      </div>

      {/* Steps List */}
      <div className="space-y-3">
        {localSteps.map((step, index) => (
          <div key={step.id} className="flex items-start space-x-3">
            {/* Step Icon */}
            {getStepIcon(step)}

            {/* Step Content */}
            <div className="flex-1 min-w-0">
              <div className="flex items-center space-x-2">
                <h4 className={`text-sm font-medium ${
                  step.status === 'completed' ? 'text-green-700' :
                  step.status === 'in-progress' ? 'text-indigo-700' :
                  step.status === 'error' ? 'text-red-700' :
                  'text-gray-500'
                }`}>
                  {step.title}
                </h4>
                
                {step.status === 'in-progress' && (
                  <div className="flex space-x-1">
                    <div className="w-1 h-1 bg-indigo-500 rounded-full animate-bounce"></div>
                    <div className="w-1 h-1 bg-indigo-500 rounded-full animate-bounce" style={{ animationDelay: '0.1s' }}></div>
                    <div className="w-1 h-1 bg-indigo-500 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
                  </div>
                )}
              </div>
              
              <p className={`text-xs mt-1 ${
                step.status === 'completed' ? 'text-green-600' :
                step.status === 'in-progress' ? 'text-indigo-600' :
                step.status === 'error' ? 'text-red-600' :
                'text-gray-400'
              }`}>
                {step.status === 'completed' ? '완료되었습니다' :
                 step.status === 'error' ? '오류가 발생했습니다' :
                 step.description}
              </p>
            </div>

            {/* Step Number */}
            <div className="text-xs text-gray-400 font-medium">
              {index + 1}
            </div>
          </div>
        ))}
      </div>

      {/* Estimated Time */}
      <div className="mt-4 pt-3 border-t border-gray-100">
        <div className="flex items-center justify-between text-xs text-gray-500">
          <span>예상 소요 시간: 30-60초</span>
          <span>AI가 열심히 작업 중입니다 🤖</span>
        </div>
      </div>
    </div>
  )
}

// Hook for managing generation progress
export function useGenerationProgress() {
  const [currentStep, setCurrentStep] = useState<string>('')
  const [isGenerating, setIsGenerating] = useState(false)
  const [error, setError] = useState<string>('')

  const startGeneration = () => {
    setIsGenerating(true)
    setError('')
    setCurrentStep('analyzing')
  }

  const nextStep = (stepId: string) => {
    setCurrentStep(stepId)
  }

  const completeGeneration = () => {
    setIsGenerating(false)
    setCurrentStep('')
  }

  const setGenerationError = (errorMessage: string) => {
    setError(errorMessage)
    setIsGenerating(false)
    setCurrentStep('')
  }

  // Simulate realistic generation progress
  const simulateProgress = async () => {
    const steps = ['analyzing', 'style-guide', 'content-generation', 'layout-design', 'finalization']
    const stepDurations = [2000, 3000, 4000, 2500, 1500] // milliseconds

    for (let i = 0; i < steps.length; i++) {
      setCurrentStep(steps[i])
      await new Promise(resolve => setTimeout(resolve, stepDurations[i]))
    }
  }

  return {
    currentStep,
    isGenerating,
    error,
    startGeneration,
    nextStep,
    completeGeneration,
    setGenerationError,
    simulateProgress
  }
}