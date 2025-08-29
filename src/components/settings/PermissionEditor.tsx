"use client"

import { useState, useEffect } from "react"
import { AdminPermissions } from "@/types/database"
import { Modal } from "@/components/Modal"
import { useToast } from "@/hooks/useToast"

interface PermissionEditorProps {
  adminId: string
  currentPermissions: AdminPermissions
  onSave: (permissions: AdminPermissions) => void
  onCancel: () => void
}

export function PermissionEditor({ 
  adminId, 
  currentPermissions, 
  onSave, 
  onCancel 
}: PermissionEditorProps) {
  const [permissions, setPermissions] = useState<AdminPermissions>(currentPermissions)
  const [isSaving, setIsSaving] = useState(false)
  const [lastSavedPermissions, setLastSavedPermissions] = useState<AdminPermissions>(currentPermissions)
  const { showSuccess, showError } = useToast()

  // 권한 변경 시 즉시 적용을 위한 디바운스 효과
  useEffect(() => {
    const hasChanges = JSON.stringify(permissions) !== JSON.stringify(lastSavedPermissions)
    if (hasChanges && !isSaving) {
      const timeoutId = setTimeout(() => {
        handleAutoSave()
      }, 1000) // 1초 후 자동 저장

      return () => clearTimeout(timeoutId)
    }
  }, [permissions, lastSavedPermissions, isSaving])

  const handlePermissionChange = (permission: keyof AdminPermissions, checked: boolean) => {
    setPermissions(prev => ({
      ...prev,
      [permission]: checked,
    }))
  }

  const handleAutoSave = async () => {
    if (JSON.stringify(permissions) === JSON.stringify(lastSavedPermissions)) {
      return
    }

    setIsSaving(true)
    try {
      await onSave(permissions)
      setLastSavedPermissions(permissions)
      showSuccess('자동 저장', '권한이 자동으로 저장되었습니다')
    } catch (error) {
      console.error('Auto-save failed:', error)
      showError('저장 오류', '권한 저장에 실패했습니다')
    } finally {
      setIsSaving(false)
    }
  }

  const handleSave = async () => {
    setIsSaving(true)
    try {
      await onSave(permissions)
      setLastSavedPermissions(permissions)
      showSuccess('권한 저장', '권한이 성공적으로 저장되었습니다')
    } finally {
      setIsSaving(false)
    }
  }

  const permissionItems = [
    {
      key: 'canManageProducts' as keyof AdminPermissions,
      title: '상품 관리',
      description: '상품 추가, 수정, 삭제 및 카테고리 관리',
      icon: (
        <svg className="h-5 w-5 text-blue-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
        </svg>
      ),
    },
    {
      key: 'canManageOrders' as keyof AdminPermissions,
      title: '주문 관리',
      description: '주문 조회, 상태 변경, 배송 관리 및 고객 응대',
      icon: (
        <svg className="h-5 w-5 text-green-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v10a2 2 0 002 2h8a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01" />
        </svg>
      ),
    },
    {
      key: 'canManageSettings' as keyof AdminPermissions,
      title: '설정 관리',
      description: '사이트 설정, 사업자 정보, 결제 설정 등 관리',
      icon: (
        <svg className="h-5 w-5 text-purple-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
        </svg>
      ),
    },
    {
      key: 'canManageAdmins' as keyof AdminPermissions,
      title: '관리자 관리',
      description: '다른 관리자 초대, 권한 설정 및 제거',
      icon: (
        <svg className="h-5 w-5 text-orange-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197m13.5-9a2.5 2.5 0 11-5 0 2.5 2.5 0 015 0z" />
        </svg>
      ),
    },
    {
      key: 'canViewAnalytics' as keyof AdminPermissions,
      title: '분석 보기',
      description: '매출 통계, 방문자 분석 등 데이터 조회',
      icon: (
        <svg className="h-5 w-5 text-indigo-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
        </svg>
      ),
    },
  ]

  const hasChanges = JSON.stringify(permissions) !== JSON.stringify(lastSavedPermissions)
  const hasUnsavedChanges = JSON.stringify(permissions) !== JSON.stringify(currentPermissions)

  return (
    <Modal
      isOpen={true}
      onClose={onCancel}
      title="권한 설정"
      size="md"
    >
      <div className="space-y-6">
        <div>
          <div className="flex items-center justify-between">
            <p className="text-sm text-gray-600">
              관리자의 권한을 설정합니다. 변경사항은 1초 후 자동으로 저장됩니다.
            </p>
            {isSaving && (
              <div className="flex items-center text-sm text-blue-600">
                <svg className="animate-spin -ml-1 mr-2 h-4 w-4" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                저장 중...
              </div>
            )}
            {hasChanges && !isSaving && (
              <div className="flex items-center text-sm text-orange-600">
                <svg className="h-4 w-4 mr-1" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                저장 대기 중...
              </div>
            )}
            {!hasChanges && !isSaving && (
              <div className="flex items-center text-sm text-green-600">
                <svg className="h-4 w-4 mr-1" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
                저장됨
              </div>
            )}
          </div>
        </div>

        <div className="space-y-4">
          {permissionItems.map((item) => {
            const isChanged = permissions[item.key] !== currentPermissions[item.key]
            const isEnabled = permissions[item.key]
            
            return (
              <div 
                key={item.key} 
                className={`flex items-start space-x-3 p-3 rounded-lg border transition-all duration-200 ${
                  isChanged 
                    ? 'border-blue-200 bg-blue-50' 
                    : isEnabled 
                      ? 'border-green-200 bg-green-50' 
                      : 'border-gray-200 bg-gray-50'
                }`}
              >
                <div className="flex items-center h-5">
                  <input
                    id={item.key}
                    type="checkbox"
                    checked={permissions[item.key]}
                    onChange={(e) => handlePermissionChange(item.key, e.target.checked)}
                    className="h-4 w-4 text-indigo-600 focus:ring-indigo-500 border-gray-300 rounded transition-colors"
                  />
                </div>
                <div className="flex-1">
                  <label htmlFor={item.key} className="flex items-center cursor-pointer">
                    <div className="flex items-center space-x-2">
                      {item.icon}
                      <span className={`text-sm font-medium ${
                        isEnabled ? 'text-gray-900' : 'text-gray-500'
                      }`}>
                        {item.title}
                      </span>
                      {isChanged && (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                          변경됨
                        </span>
                      )}
                      {isEnabled && !isChanged && (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
                          활성
                        </span>
                      )}
                    </div>
                  </label>
                  <p className={`text-sm mt-1 ${
                    isEnabled ? 'text-gray-600' : 'text-gray-400'
                  }`}>
                    {item.description}
                  </p>
                </div>
              </div>
            )
          })}
        </div>

        {/* 권한 요약 */}
        <div className="bg-gray-50 rounded-lg p-4">
          <h4 className="text-sm font-medium text-gray-900 mb-2">선택된 권한 요약</h4>
          <div className="flex flex-wrap gap-2">
            {Object.entries(permissions).filter(([_, value]) => value).length === 0 ? (
              <span className="text-sm text-gray-500">선택된 권한이 없습니다</span>
            ) : (
              Object.entries(permissions)
                .filter(([_, value]) => value)
                .map(([key]) => {
                  const item = permissionItems.find(p => p.key === key)
                  return item ? (
                    <span
                      key={key}
                      className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-indigo-100 text-indigo-800"
                    >
                      {item.title}
                    </span>
                  ) : null
                })
            )}
          </div>
        </div>

        {/* 경고 메시지 */}
        {Object.values(permissions).every(value => !value) && (
          <div className="bg-yellow-50 border border-yellow-200 rounded-md p-4">
            <div className="flex">
              <div className="flex-shrink-0">
                <svg className="h-5 w-5 text-yellow-400" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                </svg>
              </div>
              <div className="ml-3">
                <h3 className="text-sm font-medium text-yellow-800">
                  권한 없음
                </h3>
                <div className="mt-2 text-sm text-yellow-700">
                  <p>모든 권한이 해제되면 관리자는 사이트에 접근할 수 없습니다.</p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 버튼 */}
        <div className="flex justify-between items-center pt-4 border-t border-gray-200">
          <div className="text-sm text-gray-500">
            {hasChanges ? (
              <span className="text-orange-600">변경사항이 자동으로 저장됩니다</span>
            ) : (
              <span className="text-green-600">모든 변경사항이 저장되었습니다</span>
            )}
          </div>
          <div className="flex space-x-3">
            <button
              type="button"
              onClick={onCancel}
              className="px-4 py-2 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500"
            >
              닫기
            </button>
            {hasChanges && (
              <button
                type="button"
                onClick={handleSave}
                disabled={isSaving}
                className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isSaving ? (
                  <>
                    <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    저장 중...
                  </>
                ) : (
                  '지금 저장'
                )}
              </button>
            )}
          </div>
        </div>
      </div>
    </Modal>
  )
}