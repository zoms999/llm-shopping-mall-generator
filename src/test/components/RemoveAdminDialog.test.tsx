import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { vi } from 'vitest'
import { RemoveAdminDialog } from '@/components/settings/RemoveAdminDialog'

// Mock Modal component
vi.mock('@/components/Modal', () => ({
  Modal: ({ children, title, isOpen }: any) => 
    isOpen ? (
      <div data-testid="modal">
        <h2>{title}</h2>
        {children}
      </div>
    ) : null,
}))

describe('RemoveAdminDialog', () => {
  const mockAdmin = {
    id: 'admin-1',
    role: 'ADMIN' as const,
    permissions: {
      canManageProducts: true,
      canManageOrders: false,
      canManageSettings: true,
      canManageAdmins: false,
      canViewAnalytics: false,
    },
    user: {
      id: 'user-1',
      email: 'admin@example.com',
    },
    inviter: {
      id: 'user-2',
      email: 'owner@example.com',
    },
    createdAt: '2024-01-01T00:00:00Z',
  }

  const mockProps = {
    admin: mockAdmin,
    onConfirm: vi.fn(),
    onCancel: vi.fn(),
  }

  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('renders remove admin dialog with admin information', () => {
    render(<RemoveAdminDialog {...mockProps} />)

    expect(screen.getByText('관리자 제거')).toBeInTheDocument()
    expect(screen.getByText('관리자를 제거하시겠습니까?')).toBeInTheDocument()
    expect(screen.getByText('admin@example.com님을 관리자에서 제거합니다.')).toBeInTheDocument()
    expect(screen.getByText('이 작업은 되돌릴 수 없습니다.')).toBeInTheDocument()
  })

  it('shows admin details in summary section', () => {
    render(<RemoveAdminDialog {...mockProps} />)

    expect(screen.getByText('제거될 관리자 정보')).toBeInTheDocument()
    expect(screen.getByText('admin@example.com')).toBeInTheDocument()
    expect(screen.getByText('관리자')).toBeInTheDocument()
    expect(screen.getByText('owner@example.com')).toBeInTheDocument()
  })

  it('shows confirmation text input requirement', () => {
    render(<RemoveAdminDialog {...mockProps} />)

    expect(screen.getByText('제거를 확인하려면 아래 텍스트를 정확히 입력하세요:')).toBeInTheDocument()
    expect(screen.getByText('admin@example.com 제거')).toBeInTheDocument()
    expect(screen.getByPlaceholderText('위 텍스트를 입력하세요')).toBeInTheDocument()
  })

  it('disables confirm button until correct text is entered', () => {
    render(<RemoveAdminDialog {...mockProps} />)

    const confirmButton = screen.getByRole('button', { name: '관리자 제거' })
    const textInput = screen.getByPlaceholderText('위 텍스트를 입력하세요')

    // Initially disabled
    expect(confirmButton).toBeDisabled()

    // Still disabled with wrong text
    fireEvent.change(textInput, { target: { value: 'wrong text' } })
    expect(confirmButton).toBeDisabled()

    // Enabled with correct text
    fireEvent.change(textInput, { target: { value: 'admin@example.com 제거' } })
    expect(confirmButton).not.toBeDisabled()
  })

  it('shows visual feedback for confirmation text input', () => {
    render(<RemoveAdminDialog {...mockProps} />)

    const textInput = screen.getByPlaceholderText('위 텍스트를 입력하세요')

    // Wrong text shows error
    fireEvent.change(textInput, { target: { value: 'wrong text' } })
    expect(screen.getByText('입력한 텍스트가 일치하지 않습니다. 정확히 입력해주세요.')).toBeInTheDocument()

    // Correct text shows success
    fireEvent.change(textInput, { target: { value: 'admin@example.com 제거' } })
    expect(screen.getByText('확인되었습니다. 제거 버튼을 클릭하여 진행하세요.')).toBeInTheDocument()
  })

  it('shows visual icons for input validation', () => {
    render(<RemoveAdminDialog {...mockProps} />)

    const textInput = screen.getByPlaceholderText('위 텍스트를 입력하세요')

    // Wrong text shows X icon
    fireEvent.change(textInput, { target: { value: 'wrong text' } })
    const errorIcon = textInput.parentElement?.querySelector('svg')
    expect(errorIcon).toBeInTheDocument()

    // Correct text shows checkmark icon
    fireEvent.change(textInput, { target: { value: 'admin@example.com 제거' } })
    const successIcon = textInput.parentElement?.querySelector('svg')
    expect(successIcon).toBeInTheDocument()
  })

  it('calls onConfirm when confirm button is clicked with valid input', async () => {
    render(<RemoveAdminDialog {...mockProps} />)

    const textInput = screen.getByPlaceholderText('위 텍스트를 입력하세요')
    const confirmButton = screen.getByRole('button', { name: '관리자 제거' })

    // Enter correct confirmation text
    fireEvent.change(textInput, { target: { value: 'admin@example.com 제거' } })

    // Click confirm
    fireEvent.click(confirmButton)

    expect(mockProps.onConfirm).toHaveBeenCalled()
  })

  it('does not call onConfirm when confirm button is clicked with invalid input', () => {
    render(<RemoveAdminDialog {...mockProps} />)

    const textInput = screen.getByPlaceholderText('위 텍스트를 입력하세요')
    const confirmButton = screen.getByRole('button', { name: '관리자 제거' })

    // Enter wrong confirmation text
    fireEvent.change(textInput, { target: { value: 'wrong text' } })

    // Try to click confirm (should be disabled)
    fireEvent.click(confirmButton)

    expect(mockProps.onConfirm).not.toHaveBeenCalled()
  })

  it('calls onCancel when cancel button is clicked', () => {
    render(<RemoveAdminDialog {...mockProps} />)

    fireEvent.click(screen.getByText('취소'))

    expect(mockProps.onCancel).toHaveBeenCalled()
  })

  it('shows loading state during removal', async () => {
    const slowConfirm = vi.fn(() => new Promise(resolve => setTimeout(resolve, 1000)))
    
    render(<RemoveAdminDialog {...mockProps} onConfirm={slowConfirm} />)

    const textInput = screen.getByPlaceholderText('위 텍스트를 입력하세요')
    const confirmButton = screen.getByRole('button', { name: '관리자 제거' })

    // Enter correct confirmation text
    fireEvent.change(textInput, { target: { value: 'admin@example.com 제거' } })

    // Click confirm
    fireEvent.click(confirmButton)

    // Should show loading state
    await waitFor(() => {
      expect(screen.getByText('제거 중...')).toBeInTheDocument()
    })

    expect(confirmButton).toBeDisabled()
  })

  it('shows impact warning information', () => {
    render(<RemoveAdminDialog {...mockProps} />)

    expect(screen.getByText('제거 후 영향')).toBeInTheDocument()
    expect(screen.getByText('해당 사용자는 더 이상 이 사이트에 접근할 수 없습니다')).toBeInTheDocument()
    expect(screen.getByText('모든 관리 권한이 즉시 해제됩니다')).toBeInTheDocument()
    expect(screen.getByText('진행 중인 작업이 있다면 중단될 수 있습니다')).toBeInTheDocument()
  })

  it('handles owner role display correctly', () => {
    const ownerAdmin = {
      ...mockAdmin,
      role: 'OWNER' as const,
    }

    render(<RemoveAdminDialog {...mockProps} admin={ownerAdmin} />)

    expect(screen.getByText('소유자')).toBeInTheDocument()
  })

  it('formats creation date correctly', () => {
    render(<RemoveAdminDialog {...mockProps} />)

    // Should show formatted date (Korean locale)
    expect(screen.getByText(/2024/)).toBeInTheDocument()
  })
})