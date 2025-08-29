import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { vi } from 'vitest'
import { AdminTab } from '@/components/settings/AdminTab'
import { AdminList } from '@/components/settings/AdminList'
import { AdminInviteForm } from '@/components/settings/AdminInviteForm'
import { SiteWithCounts } from '@/types/database'

// Mock the useToast hook
vi.mock('@/hooks/useToast', () => ({
  useToast: () => ({
    showToast: vi.fn(),
  }),
}))

// Mock fetch
global.fetch = vi.fn()

const mockSite: SiteWithCounts = {
  id: 'site-1',
  ownerId: 'user-1',
  name: 'Test Site',
  slug: 'test-site',
  brief: 'Test site description',
  theme: { colors: [], tone: 'modern', mood: [] },
  status: 'PUBLISHED',
  createdAt: new Date(),
  _count: {
    products: 5,
    pages: 2,
    orders: 10,
    admins: 2,
  },
  settings: null,
}

const mockAdmins = [
  {
    id: 'admin-1',
    role: 'OWNER' as const,
    permissions: {
      canManageProducts: true,
      canManageOrders: true,
      canManageSettings: true,
      canManageAdmins: true,
      canViewAnalytics: true,
    },
    user: {
      id: 'user-1',
      email: 'owner@example.com',
    },
    createdAt: '2024-01-01T00:00:00Z',
  },
]

describe('Admin Management Components', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    ;(global.fetch as any).mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({
        admins: mockAdmins,
        pendingInvitations: [],
      }),
    })
  })

  describe('AdminTab', () => {
    it('renders admin management interface', async () => {
      render(
        <AdminTab 
          site={mockSite} 
          onSiteUpdate={vi.fn()} 
        />
      )

      expect(screen.getByText('관리자 관리')).toBeInTheDocument()
      expect(screen.getByText('사이트 관리를 도와줄 부관리자를 초대하고 권한을 설정할 수 있습니다.')).toBeInTheDocument()

      // Wait for data to load
      await waitFor(() => {
        expect(screen.getByText('현재 관리자')).toBeInTheDocument()
      })
    })

    it('fetches admin data on mount', async () => {
      render(
        <AdminTab 
          site={mockSite} 
          onSiteUpdate={vi.fn()} 
        />
      )

      await waitFor(() => {
        expect(global.fetch).toHaveBeenCalledWith('/api/sites/site-1/admins')
      })
    })
  })

  describe('AdminList', () => {
    it('displays current admins', () => {
      render(
        <AdminList
          admins={mockAdmins}
          pendingInvitations={[]}
          onPermissionUpdate={vi.fn()}
          onRemoveAdmin={vi.fn()}
        />
      )

      expect(screen.getByText('현재 관리자')).toBeInTheDocument()
      expect(screen.getByText('owner@example.com')).toBeInTheDocument()
      expect(screen.getByText('소유자')).toBeInTheDocument()
    })

    it('shows empty state when no admins', () => {
      render(
        <AdminList
          admins={[]}
          pendingInvitations={[]}
          onPermissionUpdate={vi.fn()}
          onRemoveAdmin={vi.fn()}
        />
      )

      expect(screen.getByText('등록된 관리자가 없습니다.')).toBeInTheDocument()
    })
  })

  describe('AdminInviteForm', () => {
    it('renders invite button initially', () => {
      render(
        <AdminInviteForm
          siteId="site-1"
          onInviteSuccess={vi.fn()}
        />
      )

      expect(screen.getByText('초대하기')).toBeInTheDocument()
      expect(screen.getByText('새 관리자 초대')).toBeInTheDocument()
    })

    it('shows form when invite button is clicked', () => {
      render(
        <AdminInviteForm
          siteId="site-1"
          onInviteSuccess={vi.fn()}
        />
      )

      fireEvent.click(screen.getByText('초대하기'))

      expect(screen.getByLabelText('이메일 주소')).toBeInTheDocument()
      expect(screen.getByText('권한 설정')).toBeInTheDocument()
    })
  })
})