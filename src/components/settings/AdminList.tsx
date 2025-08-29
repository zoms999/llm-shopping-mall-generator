"use client"

import { useState } from "react"
import { AdminPermissions } from "@/types/database"
import { PermissionEditor } from "./PermissionEditor"
import { RemoveAdminDialog } from "./RemoveAdminDialog"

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

interface AdminListProps {
  admins: AdminData[]
  pendingInvitations: PendingInvitation[]
  onPermissionUpdate: (adminId: string, permissions: AdminPermissions) => void
  onRemoveAdmin: (adminId: string) => void
}

export function AdminList({ 
  admins, 
  pendingInvitations, 
  onPermissionUpdate, 
  onRemoveAdmin 
}: AdminListProps) {
  const [editingPermissions, setEditingPermissions] = useState<string | null>(null)
  const [removingAdmin, setRemovingAdmin] = useState<AdminData | null>(null)

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('ko-KR', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    })
  }

  const getRoleBadge = (role: 'OWNER' | 'ADMIN') => {
    if (role === 'OWNER') {
      return (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
          소유자
        </span>
      )
    }
    return (
      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-800">
        관리자
      </span>
    )
  }

  const getStatusBadge = (status: 'active' | 'pending') => {
    if (status === 'active') {
      return (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
          활성
        </span>
      )
    }
    return (
      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-yellow-100 text-yellow-800">
        대기중
      </span>
    )
  }

  return (
    <div className="space-y-6">
      {/* 현재 관리자 목록 */}
      <div>
        <h4 className="text-md font-medium text-gray-900 mb-4">현재 관리자</h4>
        
        {admins.length === 0 ? (
          <div className="text-center py-6 text-gray-500">
            등록된 관리자가 없습니다.
          </div>
        ) : (
          <div className="bg-white shadow overflow-hidden sm:rounded-md">
            <ul className="divide-y divide-gray-200">
              {admins.map((admin) => (
                <li key={admin.id}>
                  <div className="px-4 py-4 sm:px-6">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center">
                        <div className="flex-shrink-0">
                          <div className="h-10 w-10 rounded-full bg-gray-300 flex items-center justify-center">
                            <span className="text-sm font-medium text-gray-700">
                              {admin.user.email.charAt(0).toUpperCase()}
                            </span>
                          </div>
                        </div>
                        <div className="ml-4">
                          <div className="flex items-center space-x-2">
                            <p className="text-sm font-medium text-gray-900">
                              {admin.user.email}
                            </p>
                            {getRoleBadge(admin.role)}
                            {getStatusBadge('active')}
                          </div>
                          <div className="mt-1 flex items-center space-x-4 text-sm text-gray-500">
                            <span>가입일: {formatDate(admin.createdAt)}</span>
                            {admin.inviter && (
                              <span>초대자: {admin.inviter.email}</span>
                            )}
                          </div>
                        </div>
                      </div>
                      
                      <div className="flex items-center space-x-2">
                        {admin.role !== 'OWNER' && (
                          <>
                            <button
                              onClick={() => setEditingPermissions(admin.id)}
                              className="text-indigo-600 hover:text-indigo-900 text-sm font-medium"
                            >
                              권한 설정
                            </button>
                            <button
                              onClick={() => setRemovingAdmin(admin)}
                              className="text-red-600 hover:text-red-900 text-sm font-medium"
                            >
                              제거
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                    
                    {/* 권한 정보 표시 */}
                    {admin.role !== 'OWNER' && (
                      <div className="mt-3 flex flex-wrap gap-2">
                        {admin.permissions.canManageProducts && (
                          <span className="inline-flex items-center px-2 py-1 rounded-md text-xs font-medium bg-blue-50 text-blue-700">
                            상품 관리
                          </span>
                        )}
                        {admin.permissions.canManageOrders && (
                          <span className="inline-flex items-center px-2 py-1 rounded-md text-xs font-medium bg-green-50 text-green-700">
                            주문 관리
                          </span>
                        )}
                        {admin.permissions.canManageSettings && (
                          <span className="inline-flex items-center px-2 py-1 rounded-md text-xs font-medium bg-purple-50 text-purple-700">
                            설정 관리
                          </span>
                        )}
                        {admin.permissions.canManageAdmins && (
                          <span className="inline-flex items-center px-2 py-1 rounded-md text-xs font-medium bg-orange-50 text-orange-700">
                            관리자 관리
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {/* 대기 중인 초대 목록 */}
      {pendingInvitations.length > 0 && (
        <div>
          <h4 className="text-md font-medium text-gray-900 mb-4">대기 중인 초대</h4>
          <div className="bg-white shadow overflow-hidden sm:rounded-md">
            <ul className="divide-y divide-gray-200">
              {pendingInvitations.map((invitation) => (
                <li key={invitation.id}>
                  <div className="px-4 py-4 sm:px-6">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center">
                        <div className="flex-shrink-0">
                          <div className="h-10 w-10 rounded-full bg-yellow-100 flex items-center justify-center">
                            <span className="text-sm font-medium text-yellow-700">
                              {invitation.email.charAt(0).toUpperCase()}
                            </span>
                          </div>
                        </div>
                        <div className="ml-4">
                          <div className="flex items-center space-x-2">
                            <p className="text-sm font-medium text-gray-900">
                              {invitation.email}
                            </p>
                            {getStatusBadge('pending')}
                          </div>
                          <div className="mt-1 flex items-center space-x-4 text-sm text-gray-500">
                            <span>초대일: {formatDate(invitation.createdAt)}</span>
                            <span>만료일: {formatDate(invitation.expiresAt)}</span>
                            <span>초대자: {invitation.inviter.email}</span>
                          </div>
                        </div>
                      </div>
                    </div>
                    
                    {/* 초대된 권한 정보 표시 */}
                    <div className="mt-3 flex flex-wrap gap-2">
                      {invitation.permissions.canManageProducts && (
                        <span className="inline-flex items-center px-2 py-1 rounded-md text-xs font-medium bg-blue-50 text-blue-700">
                          상품 관리
                        </span>
                      )}
                      {invitation.permissions.canManageOrders && (
                        <span className="inline-flex items-center px-2 py-1 rounded-md text-xs font-medium bg-green-50 text-green-700">
                          주문 관리
                        </span>
                      )}
                      {invitation.permissions.canManageSettings && (
                        <span className="inline-flex items-center px-2 py-1 rounded-md text-xs font-medium bg-purple-50 text-purple-700">
                          설정 관리
                        </span>
                      )}
                      {invitation.permissions.canManageAdmins && (
                        <span className="inline-flex items-center px-2 py-1 rounded-md text-xs font-medium bg-orange-50 text-orange-700">
                          관리자 관리
                        </span>
                      )}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* 권한 편집 모달 */}
      {editingPermissions && (
        <PermissionEditor
          adminId={editingPermissions}
          currentPermissions={admins.find(a => a.id === editingPermissions)?.permissions || {
            canManageProducts: false,
            canManageOrders: false,
            canManageSettings: false,
            canManageAdmins: false,
            canViewAnalytics: false,
          }}
          onSave={(permissions) => {
            onPermissionUpdate(editingPermissions, permissions)
            setEditingPermissions(null)
          }}
          onCancel={() => setEditingPermissions(null)}
        />
      )}

      {/* 관리자 제거 확인 다이얼로그 */}
      {removingAdmin && (
        <RemoveAdminDialog
          admin={removingAdmin}
          onConfirm={() => {
            onRemoveAdmin(removingAdmin.id)
            setRemovingAdmin(null)
          }}
          onCancel={() => setRemovingAdmin(null)}
        />
      )}
    </div>
  )
}