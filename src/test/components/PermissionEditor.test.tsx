import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { vi } from 'vitest'
import { PermissionEditor } from '@/components/settings/PermissionEditor'
import { AdminPermissions } from '@/types/database'

// Mock useToast hook
vi.mock('@/hooks/useToast', () => ({
  useToast: () => ({
    showToast: vi.fn(),
  }),
}))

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

describe('PermissionEditor', () => {
  const mockPermissions: AdminPermissions = {
    canManageProducts: true,
    canManageOrders: false,
    canManageSettings: true,
    canManageAdmins: false,
    canViewAnalytics: false,
  }

  const mockProps = {
    adminId: 'admin-1',
    currentPermissions: mockPermissions,
    onSave: vi.fn(),
    onCancel: vi.fn(),
  }

  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('renders permission editor with current permissions', () => {
    render(<PermissionEditor {...mockProps} />)

    expect(screen.getByText('권한 설정')).toBeInTheDocument()
    expect(screen.getByText('상품 관리')).toBeInTheDocument()
    expect(screen.getByText('주문 관리')).toBeInTheDocument()
    expect(screen.getByText('설정 관리')).toBeInTheDocument()
    expect(screen.getByText('관리자 관리')).toBeInTheDocument()
    expect(screen.getByText('분석 보기')).toBeInTheDocument()
  })

  it('shows correct initial checkbox states', () => {
    render(<PermissionEditor {...mockProps} />)

    const productCheckbox = screen.getByLabelText(/상품 관리/)
    const orderCheckbox = screen.getByLabelText(/주문 관리/)
    const settingsCheckbox = screen.getByLabelText(/설정 관리/)
    const adminCheckbox = screen.getByLabelText(/관리자 관리/)
    const analyticsCheckbox = screen.getByLabelText(/분석 보기/)

    expect(productCheckbox).toBeChecked()
    expect(orderCheckbox).not.toBeChecked()
    expect(settingsCheckbox).toBeChecked()
    expect(adminCheckbox).not.toBeChecked()
    expect(analyticsCheckbox).not.toBeChecked()
  })

  it('shows visual feedback when permissions change', async () => {
    render(<PermissionEditor {...mockProps} />)

    const orderCheckbox = screen.getByLabelText(/주문 관리/)
    
    fireEvent.click(orderCheckbox)

    await waitFor(() => {
      expect(screen.getByText('변경됨')).toBeInTheDocument()
    })

    expect(screen.getByText('저장 대기 중...')).toBeInTheDocument()
  })

  it('triggers auto-save after 1 second delay', async () => {
    vi.useFakeTimers()
    render(<PermissionEditor {...mockProps} />)

    const orderCheckbox = screen.getByLabelText(/주문 관리/)
    
    fireEvent.click(orderCheckbox)

    // Fast-forward time by 1 second
    vi.advanceTimersByTime(1000)

    await waitFor(() => {
      expect(mockProps.onSave).toHaveBeenCalledWith({
        ...mockPermissions,
        canManageOrders: true,
      })
    })

    vi.useRealTimers()
  })

  it('shows saving status during auto-save', async () => {
    render(<PermissionEditor {...mockProps} />)

    const orderCheckbox = screen.getByLabelText(/주문 관리/)
    
    fireEvent.click(orderCheckbox)

    // Wait for auto-save to trigger
    await waitFor(() => {
      expect(screen.getByText('저장 중...')).toBeInTheDocument()
    })
  })

  it('shows saved status when no changes', () => {
    render(<PermissionEditor {...mockProps} />)

    expect(screen.getByText('저장됨')).toBeInTheDocument()
    expect(screen.getByText('모든 변경사항이 저장되었습니다')).toBeInTheDocument()
  })

  it('allows manual save with immediate save button', async () => {
    render(<PermissionEditor {...mockProps} />)

    const orderCheckbox = screen.getByLabelText(/주문 관리/)
    
    fireEvent.click(orderCheckbox)

    await waitFor(() => {
      expect(screen.getByText('지금 저장')).toBeInTheDocument()
    })

    fireEvent.click(screen.getByText('지금 저장'))

    expect(mockProps.onSave).toHaveBeenCalledWith({
      ...mockPermissions,
      canManageOrders: true,
    })
  })

  it('shows warning when no permissions are selected', async () => {
    const allFalsePermissions: AdminPermissions = {
      canManageProducts: false,
      canManageOrders: false,
      canManageSettings: false,
      canManageAdmins: false,
      canViewAnalytics: false,
    }

    render(<PermissionEditor {...mockProps} currentPermissions={allFalsePermissions} />)

    expect(screen.getByText('권한 없음')).toBeInTheDocument()
    expect(screen.getByText('모든 권한이 해제되면 관리자는 사이트에 접근할 수 없습니다.')).toBeInTheDocument()
  })

  it('shows permission summary with selected permissions', () => {
    render(<PermissionEditor {...mockProps} />)

    expect(screen.getByText('선택된 권한 요약')).toBeInTheDocument()
    
    // Should show enabled permissions as chips
    const permissionChips = screen.getAllByText(/상품 관리|설정 관리/)
    expect(permissionChips.length).toBeGreaterThan(0)
  })

  it('calls onCancel when close button is clicked', () => {
    render(<PermissionEditor {...mockProps} />)

    fireEvent.click(screen.getByText('닫기'))

    expect(mockProps.onCancel).toHaveBeenCalled()
  })

  it('shows different visual states for enabled/disabled permissions', () => {
    render(<PermissionEditor {...mockProps} />)

    // Check for visual indicators
    expect(screen.getByText('활성')).toBeInTheDocument() // Should appear for enabled permissions
  })

  it('prevents auto-save when already saving', async () => {
    vi.useFakeTimers()
    
    // Mock onSave to simulate a slow save operation
    const slowSave = vi.fn(() => new Promise(resolve => setTimeout(resolve, 2000)))
    
    render(<PermissionEditor {...mockProps} onSave={slowSave} />)

    const orderCheckbox = screen.getByLabelText(/주문 관리/)
    
    // Make first change
    fireEvent.click(orderCheckbox)
    
    // Trigger auto-save
    vi.advanceTimersByTime(1000)
    
    // Make second change while first save is in progress
    const adminCheckbox = screen.getByLabelText(/관리자 관리/)
    fireEvent.click(adminCheckbox)
    
    // Advance time again
    vi.advanceTimersByTime(1000)

    // Should only call save once (for the first change)
    await waitFor(() => {
      expect(slowSave).toHaveBeenCalledTimes(1)
    })

    vi.useRealTimers()
  })
})