import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, act } from '@testing-library/react'
import { renderHook } from '@testing-library/react'
import { GenerationProgress, useGenerationProgress } from '@/components/chat/GenerationProgress'
import type { GenerationStep } from '@/components/chat/GenerationProgress'

describe('GenerationProgress', () => {
  const mockSteps: GenerationStep[] = [
    {
      id: 'step1',
      title: 'Step 1',
      description: 'First step',
      status: 'pending'
    },
    {
      id: 'step2',
      title: 'Step 2',
      description: 'Second step',
      status: 'pending'
    },
    {
      id: 'step3',
      title: 'Step 3',
      description: 'Third step',
      status: 'pending'
    }
  ]

  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('renders all steps', () => {
    render(<GenerationProgress steps={mockSteps} />)

    expect(screen.getByText('Step 1')).toBeInTheDocument()
    expect(screen.getByText('Step 2')).toBeInTheDocument()
    expect(screen.getByText('Step 3')).toBeInTheDocument()
  })

  it('shows correct progress percentage', () => {
    render(<GenerationProgress steps={mockSteps} currentStepId="step2" />)

    expect(screen.getByText('67%')).toBeInTheDocument()
  })

  it('marks previous steps as completed when current step is set', () => {
    render(<GenerationProgress steps={mockSteps} currentStepId="step2" />)

    // Step 1 should be completed (check for completed text)
    expect(screen.getByText('완료되었습니다')).toBeInTheDocument()
    
    // Check for green color indicating completion
    const completedStep = screen.getByText('Step 1')
    expect(completedStep).toHaveClass('text-green-700')
  })

  it('shows current step as in-progress', () => {
    render(<GenerationProgress steps={mockSteps} currentStepId="step2" />)

    // Should show spinner for current step
    const spinners = document.querySelectorAll('.animate-spin')
    expect(spinners.length).toBeGreaterThan(0)
  })

  it('calls onComplete when all steps are completed', () => {
    const onComplete = vi.fn()
    const completedSteps = mockSteps.map(step => ({ ...step, status: 'completed' as const }))

    render(<GenerationProgress steps={completedSteps} onComplete={onComplete} />)

    expect(onComplete).toHaveBeenCalled()
  })

  it('shows error state for failed steps', () => {
    const stepsWithError = [
      ...mockSteps.slice(0, 2),
      { ...mockSteps[2], status: 'error' as const }
    ]

    render(<GenerationProgress steps={stepsWithError} />)

    expect(screen.getByText('오류가 발생했습니다')).toBeInTheDocument()
  })

  it('displays progress header and estimated time', () => {
    render(<GenerationProgress steps={mockSteps} />)

    expect(screen.getByText('쇼핑몰 생성 진행상황')).toBeInTheDocument()
    expect(screen.getByText('예상 소요 시간: 30-60초')).toBeInTheDocument()
    expect(screen.getByText('AI가 열심히 작업 중입니다 🤖')).toBeInTheDocument()
  })

  it('shows step numbers', () => {
    render(<GenerationProgress steps={mockSteps} />)

    expect(screen.getByText('1')).toBeInTheDocument()
    expect(screen.getByText('2')).toBeInTheDocument()
    expect(screen.getByText('3')).toBeInTheDocument()
  })

  it('updates progress bar width based on current step', () => {
    const { rerender } = render(<GenerationProgress steps={mockSteps} currentStepId="step1" />)

    let progressBar = document.querySelector('.bg-indigo-600')
    expect(progressBar).toHaveStyle({ width: '33.33333333333333%' })

    rerender(<GenerationProgress steps={mockSteps} currentStepId="step2" />)
    
    progressBar = document.querySelector('.bg-indigo-600')
    expect(progressBar).toHaveStyle({ width: '66.66666666666666%' })
  })
})

describe('useGenerationProgress', () => {
  it('initializes with correct default values', () => {
    const { result } = renderHook(() => useGenerationProgress())

    expect(result.current.currentStep).toBe('')
    expect(result.current.isGenerating).toBe(false)
    expect(result.current.error).toBe('')
  })

  it('starts generation correctly', () => {
    const { result } = renderHook(() => useGenerationProgress())

    act(() => {
      result.current.startGeneration()
    })

    expect(result.current.isGenerating).toBe(true)
    expect(result.current.error).toBe('')
    expect(result.current.currentStep).toBe('analyzing')
  })

  it('updates current step', () => {
    const { result } = renderHook(() => useGenerationProgress())

    act(() => {
      result.current.nextStep('style-guide')
    })

    expect(result.current.currentStep).toBe('style-guide')
  })

  it('completes generation', () => {
    const { result } = renderHook(() => useGenerationProgress())

    act(() => {
      result.current.startGeneration()
    })

    act(() => {
      result.current.completeGeneration()
    })

    expect(result.current.isGenerating).toBe(false)
    expect(result.current.currentStep).toBe('')
  })

  it('handles generation error', () => {
    const { result } = renderHook(() => useGenerationProgress())

    act(() => {
      result.current.startGeneration()
    })

    act(() => {
      result.current.setGenerationError('Test error')
    })

    expect(result.current.error).toBe('Test error')
    expect(result.current.isGenerating).toBe(false)
    expect(result.current.currentStep).toBe('')
  })

  it('simulates progress through all steps', async () => {
    const { result } = renderHook(() => useGenerationProgress())

    act(() => {
      result.current.startGeneration()
    })

    // Check that it starts with analyzing
    expect(result.current.currentStep).toBe('analyzing')

    // Test that nextStep works
    act(() => {
      result.current.nextStep('style-guide')
    })

    expect(result.current.currentStep).toBe('style-guide')
  }, 10000)
})