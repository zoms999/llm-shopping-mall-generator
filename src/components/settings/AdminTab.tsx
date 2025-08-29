"use client"

import { useState, useEffect } from "react"
import { SiteWithCounts, AdminPermissions } from "@/types/database"
import { AdminList } from "./AdminList"
import { AdminInviteForm } from "./AdminInviteForm"
import { useToast } from "@/hooks/useToast"

interface AdminTabProps {
  site: SiteWithCounts
  onSiteUpdate: (site: SiteWithCounts) => void
}

interface AdminData {
  id: string
  role: 'OWNER' | 'ADMIN'
  permissions: AdminPermissions
  user: {
    id: string
    email: string
  }
  inviter?: {
    id: string
    email: string
  }
  createdAt: string
}

interface PendingInvitation {
  id: string
  email: string
  permissions: AdminPermissions
  inviter: {
    id: string
    email: string
  }
  expiresAt: string
  createdAt: string
}

export function AdminTab({ site, onSiteUpdate }: AdminTabProps) {
  const [admins, setAdmins] = useState<AdminData[]>([])
  const [pendingInvitations, setPendingInvitations] = useState<PendingInvitation[]>([])
  const [loading, setLoading] = useState(true)
  const { showSuccess, showError } = useToast()

  const fetchAdmins = async () => {
    try {
      setLoading(true)
      const response = await fetch(`/api/sites/${site.id}/admins`)
      
      if (!response.ok) {
        throw new Error('관리자 목록을 불러올 수 없습니다')
      }

      const data = await response.json()
      setAdmins(data.admins || [])
      setPendingInvitations(data.pendingInvitations || [])
    } catch (error) {
      console.error('Failed to fetch admins:', error)
      showError('오류', '관리자 목록을 불러오는데 실패했습니다')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchAdmins()
  }, [site.id])

  const handleInviteSuccess = () => {
    fetchAdmins() // 새 초대 후 목록 새로고침
    showSuccess('초대 완료', '초대가 성공적으로 발송되었습니다')
  }

  const handlePermissionUpdate = async (adminId: string, permissions: AdminPermissions) => {
    try {
      const response = await fetch(`/api/sites/${site.id}/admins/${adminId}/permissions`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ permissions }),
      })

      if (!response.ok) {
        throw new Error('권한 업데이트에 실패했습니다')
      }

      // 로컬 상태 업데이트
      setAdmins(prev => prev.map(admin => 
        admin.id === adminId 
          ? { ...admin, permissions }
          : admin
      ))

      showSuccess('권한 업데이트', '권한이 성공적으로 업데이트되었습니다')
    } catch (error) {
      console.error('Failed to update permissions:', error)
      showError('오류', '권한 업데이트에 실패했습니다')
    }
  }

  const handleRemoveAdmin = async (adminId: string) => {
    try {
      const response = await fetch(`/api/sites/${site.id}/admins/${adminId}`, {
        method: 'DELETE',
      })

      if (!response.ok) {
        throw new Error('관리자 제거에 실패했습니다')
      }

      // 로컬 상태에서 제거
      setAdmins(prev => prev.filter(admin => admin.id !== adminId))
      showSuccess('관리자 제거', '관리자가 성공적으로 제거되었습니다')
    } catch (error) {
      console.error('Failed to remove admin:', error)
      showError('오류', '관리자 제거에 실패했습니다')
    }
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <div>
          <h3 className="text-lg font-medium text-gray-900 mb-2">관리자 관리</h3>
          <p className="text-sm text-gray-600 mb-6">
            사이트 관리를 도와줄 부관리자를 초대하고 권한을 설정할 수 있습니다.
          </p>
        </div>
        <div className="animate-pulse space-y-4">
          <div className="h-4 bg-gray-200 rounded w-1/4"></div>
          <div className="h-32 bg-gray-200 rounded"></div>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-lg font-medium text-gray-900 mb-2">관리자 관리</h3>
        <p className="text-sm text-gray-600 mb-6">
          사이트 관리를 도와줄 부관리자를 초대하고 권한을 설정할 수 있습니다.
        </p>
      </div>

      {/* 새 관리자 초대 폼 */}
      <AdminInviteForm 
        siteId={site.id} 
        onInviteSuccess={handleInviteSuccess}
      />

      {/* 관리자 목록 */}
      <AdminList
        admins={admins}
        pendingInvitations={pendingInvitations}
        onPermissionUpdate={handlePermissionUpdate}
        onRemoveAdmin={handleRemoveAdmin}
      />
    </div>
  )
}