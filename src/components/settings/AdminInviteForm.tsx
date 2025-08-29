"use client"

import { useState } from "react"
import { AdminPermissions } from "@/types/database"
import { useToast } from "@/hooks/useToast"

interface AdminInviteFormProps {
  siteId: string
  onInviteSuccess: () => void
}

export function AdminInviteForm({ siteId, onInviteSuccess }: AdminInviteFormProps) {
  const [email, setEmail] = useState("")
  const [permissions, setPermissions] = useState<AdminPermissions>({
    canManageProducts: false,
    canManageOrders: false,
    canManageSettings: false,
    canManageAdmins: false,
    canViewAnalytics: false,
  })
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [showForm, setShowForm] = useState(false)
  const { showToast } = useToast()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!email.trim()) {
      showToast('이메일을 입력해주세요', 'error')
      return
    }

    // 최소 하나의 권한은 선택되어야 함
    const hasAnyPermission = Object.values(permissions).some(Boolean)
    if (!hasAnyPermission) {
      showToast('최소 하나의 권한을 선택해주세요', 'error')
      return
    }

    setIsSubmitting(true)

    try {
      const response = await fetch(`/api/sites/${siteId}/admins/invite`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          email: email.trim(),
          permissions,
        }),
      })

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error || '초대 발송에 실패했습니다')
      }

      // 폼 초기화
      setEmail("")
      setPermissions({
        canManageProducts: false,
        canManageOrders: false,
        canManageSettings: false,
        canManageAdmins: false,
        canViewAnalytics: false,
      })
      setShowForm(false)
      
      onInviteSuccess()
    } catch (error) {
      console.error('Invite error:', error)
      showToast(error instanceof Error ? error.message : '초대 발송에 실패했습니다', 'error')
    } finally {
      setIsSubmitting(false)
    }
  }

  const handlePermissionChange = (permission: keyof AdminPermissions, checked: boolean) => {
    setPermissions(prev => ({
      ...prev,
      [permission]: checked,
    }))
  }

  if (!showForm) {
    return (
      <div className="border border-gray-200 rounded-lg p-4">
        <div className="flex items-center justify-between">
          <div>
            <h4 className="text-sm font-medium text-gray-900">새 관리자 초대</h4>
            <p className="text-sm text-gray-500 mt-1">
              이메일로 부관리자를 초대하고 권한을 설정할 수 있습니다.
            </p>
          </div>
          <button
            onClick={() => setShowForm(true)}
            className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500"
          >
            초대하기
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="border border-gray-200 rounded-lg p-6">
      <div className="flex items-center justify-between mb-4">
        <h4 className="text-sm font-medium text-gray-900">새 관리자 초대</h4>
        <button
          onClick={() => setShowForm(false)}
          className="text-gray-400 hover:text-gray-600"
        >
          <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* 이메일 입력 */}
        <div>
          <label htmlFor="email" className="block text-sm font-medium text-gray-700">
            이메일 주소
          </label>
          <input
            type="email"
            id="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="mt-1 block w-full border-gray-300 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
            placeholder="admin@example.com"
            required
          />
        </div>

        {/* 권한 설정 */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-3">
            권한 설정
          </label>
          <div className="space-y-3">
            <div className="flex items-center">
              <input
                id="canManageProducts"
                type="checkbox"
                checked={permissions.canManageProducts}
                onChange={(e) => handlePermissionChange('canManageProducts', e.target.checked)}
                className="h-4 w-4 text-indigo-600 focus:ring-indigo-500 border-gray-300 rounded"
              />
              <label htmlFor="canManageProducts" className="ml-3 text-sm text-gray-700">
                <span className="font-medium">상품 관리</span>
                <span className="block text-gray-500">상품 추가, 수정, 삭제 권한</span>
              </label>
            </div>

            <div className="flex items-center">
              <input
                id="canManageOrders"
                type="checkbox"
                checked={permissions.canManageOrders}
                onChange={(e) => handlePermissionChange('canManageOrders', e.target.checked)}
                className="h-4 w-4 text-indigo-600 focus:ring-indigo-500 border-gray-300 rounded"
              />
              <label htmlFor="canManageOrders" className="ml-3 text-sm text-gray-700">
                <span className="font-medium">주문 관리</span>
                <span className="block text-gray-500">주문 조회, 상태 변경, 배송 관리 권한</span>
              </label>
            </div>

            <div className="flex items-center">
              <input
                id="canManageSettings"
                type="checkbox"
                checked={permissions.canManageSettings}
                onChange={(e) => handlePermissionChange('canManageSettings', e.target.checked)}
                className="h-4 w-4 text-indigo-600 focus:ring-indigo-500 border-gray-300 rounded"
              />
              <label htmlFor="canManageSettings" className="ml-3 text-sm text-gray-700">
                <span className="font-medium">설정 관리</span>
                <span className="block text-gray-500">사이트 설정, 사업자 정보 수정 권한</span>
              </label>
            </div>

            <div className="flex items-center">
              <input
                id="canManageAdmins"
                type="checkbox"
                checked={permissions.canManageAdmins}
                onChange={(e) => handlePermissionChange('canManageAdmins', e.target.checked)}
                className="h-4 w-4 text-indigo-600 focus:ring-indigo-500 border-gray-300 rounded"
              />
              <label htmlFor="canManageAdmins" className="ml-3 text-sm text-gray-700">
                <span className="font-medium">관리자 관리</span>
                <span className="block text-gray-500">다른 관리자 초대 및 권한 설정 권한</span>
              </label>
            </div>

            <div className="flex items-center">
              <input
                id="canViewAnalytics"
                type="checkbox"
                checked={permissions.canViewAnalytics}
                onChange={(e) => handlePermissionChange('canViewAnalytics', e.target.checked)}
                className="h-4 w-4 text-indigo-600 focus:ring-indigo-500 border-gray-300 rounded"
              />
              <label htmlFor="canViewAnalytics" className="ml-3 text-sm text-gray-700">
                <span className="font-medium">분석 보기</span>
                <span className="block text-gray-500">매출 통계 및 분석 데이터 조회 권한</span>
              </label>
            </div>
          </div>
        </div>

        {/* 버튼 */}
        <div className="flex justify-end space-x-3 pt-4">
          <button
            type="button"
            onClick={() => setShowForm(false)}
            className="px-4 py-2 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500"
          >
            취소
          </button>
          <button
            type="submit"
            disabled={isSubmitting}
            className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isSubmitting ? (
              <>
                <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                초대 발송 중...
              </>
            ) : (
              '초대 발송'
            )}
          </button>
        </div>
      </form>
    </div>
  )
}