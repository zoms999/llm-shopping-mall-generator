"use client"

import { useState } from "react"
import { Modal } from "@/components/Modal"

interface AdminData {
  id: string
  role: 'OWNER' | 'ADMIN'
  permissions: any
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

interface RemoveAdminDialogProps {
  admin: AdminData
  onConfirm: () => void
  onCancel: () => void
}

export function RemoveAdminDialog({ admin, onConfirm, onCancel }: RemoveAdminDialogProps) {
  const [isRemoving, setIsRemoving] = useState(false)
  const [confirmationText, setConfirmationText] = useState('')

  const expectedText = `${admin.user.email} 제거`
  const isConfirmationValid = confirmationText === expectedText

  const handleConfirm = async () => {
    if (!isConfirmationValid) {
      return
    }
    
    setIsRemoving(true)
    try {
      await onConfirm()
    } finally {
      setIsRemoving(false)
    }
  }

  return (
    <Modal
      isOpen={true}
      onClose={onCancel}
      title="관리자 제거"
      size="sm"
    >
      <div className="space-y-4">
        {/* 경고 아이콘 */}
        <div className="mx-auto flex items-center justify-center h-12 w-12 rounded-full bg-red-100">
          <svg
            className="h-6 w-6 text-red-600"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L4.082 15.5c-.77.833.192 2.5 1.732 2.5z"
            />
          </svg>
        </div>

        {/* 메시지 */}
        <div className="text-center">
          <h3 className="text-lg font-medium text-gray-900 mb-2">
            관리자를 제거하시겠습니까?
          </h3>
          <div className="text-sm text-gray-600 space-y-2">
            <p>
              <span className="font-medium">{admin.user.email}</span>님을 관리자에서 제거합니다.
            </p>
            <p className="text-red-600 font-medium">
              이 작업은 되돌릴 수 없습니다.
            </p>
          </div>
        </div>

        {/* 관리자 정보 요약 */}
        <div className="bg-gray-50 rounded-lg p-4">
          <h4 className="text-sm font-medium text-gray-900 mb-2">제거될 관리자 정보</h4>
          <div className="space-y-2 text-sm text-gray-600">
            <div className="flex justify-between">
              <span>이메일:</span>
              <span className="font-medium">{admin.user.email}</span>
            </div>
            <div className="flex justify-between">
              <span>역할:</span>
              <span className="font-medium">
                {admin.role === 'OWNER' ? '소유자' : '관리자'}
              </span>
            </div>
            {admin.inviter && (
              <div className="flex justify-between">
                <span>초대자:</span>
                <span className="font-medium">{admin.inviter.email}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span>가입일:</span>
              <span className="font-medium">
                {new Date(admin.createdAt).toLocaleDateString('ko-KR')}
              </span>
            </div>
          </div>
        </div>

        {/* 제거 후 영향 */}
        <div className="bg-yellow-50 border border-yellow-200 rounded-md p-4">
          <div className="flex">
            <div className="flex-shrink-0">
              <svg className="h-5 w-5 text-yellow-400" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
              </svg>
            </div>
            <div className="ml-3">
              <h3 className="text-sm font-medium text-yellow-800">
                제거 후 영향
              </h3>
              <div className="mt-2 text-sm text-yellow-700">
                <ul className="list-disc list-inside space-y-1">
                  <li>해당 사용자는 더 이상 이 사이트에 접근할 수 없습니다</li>
                  <li>모든 관리 권한이 즉시 해제됩니다</li>
                  <li>진행 중인 작업이 있다면 중단될 수 있습니다</li>
                </ul>
              </div>
            </div>
          </div>
        </div>

        {/* 확인 입력 */}
        <div className="bg-red-50 border border-red-200 rounded-md p-4">
          <div className="text-sm text-red-800">
            <p className="font-medium mb-2">제거를 확인하려면 아래 텍스트를 정확히 입력하세요:</p>
            <p className="font-mono bg-red-100 px-2 py-1 rounded text-xs mb-3">
              {admin.user.email} 제거
            </p>
            <div className="relative">
              <input
                type="text"
                placeholder="위 텍스트를 입력하세요"
                className={`w-full px-3 py-2 border rounded-md text-sm focus:outline-none focus:ring-2 ${
                  confirmationText === '' 
                    ? 'border-red-300 focus:ring-red-500 focus:border-red-500'
                    : isConfirmationValid
                      ? 'border-green-300 focus:ring-green-500 focus:border-green-500 bg-green-50'
                      : 'border-red-400 focus:ring-red-500 focus:border-red-500 bg-red-50'
                }`}
                onChange={(e) => setConfirmationText(e.target.value)}
                value={confirmationText}
              />
              {confirmationText !== '' && (
                <div className="absolute inset-y-0 right-0 pr-3 flex items-center">
                  {isConfirmationValid ? (
                    <svg className="h-5 w-5 text-green-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                    </svg>
                  ) : (
                    <svg className="h-5 w-5 text-red-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  )}
                </div>
              )}
            </div>
            {confirmationText !== '' && !isConfirmationValid && (
              <p className="mt-2 text-xs text-red-600">
                입력한 텍스트가 일치하지 않습니다. 정확히 입력해주세요.
              </p>
            )}
            {isConfirmationValid && (
              <p className="mt-2 text-xs text-green-600">
                확인되었습니다. 제거 버튼을 클릭하여 진행하세요.
              </p>
            )}
          </div>
        </div>

        {/* 버튼 */}
        <div className="flex justify-end space-x-3 pt-4 border-t border-gray-200">
          <button
            type="button"
            onClick={onCancel}
            disabled={isRemoving}
            className="px-4 py-2 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 disabled:opacity-50"
          >
            취소
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={isRemoving || !isConfirmationValid}
            className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-red-600 hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-red-500 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isRemoving ? (
              <>
                <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                제거 중...
              </>
            ) : (
              '관리자 제거'
            )}
          </button>
        </div>
      </div>
    </Modal>
  )
}