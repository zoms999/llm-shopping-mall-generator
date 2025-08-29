"use client"

import { useState } from 'react'
import { Modal } from './Modal'
import { LoadingButton } from './LoadingSpinner'
import { ExclamationTriangleIcon } from '@heroicons/react/24/outline'

interface DeleteSiteDialogProps {
  isOpen: boolean
  onClose: () => void
  onConfirm: () => Promise<void>
  siteName: string
}

export function DeleteSiteDialog({ 
  isOpen, 
  onClose, 
  onConfirm, 
  siteName 
}: DeleteSiteDialogProps) {
  const [isDeleting, setIsDeleting] = useState(false)

  const handleConfirm = async () => {
    setIsDeleting(true)
    try {
      await onConfirm()
      onClose()
    } catch (error) {
      // Error handling is done in the parent component
      console.error('Delete confirmation error:', error)
    } finally {
      setIsDeleting(false)
    }
  }

  const handleClose = () => {
    if (!isDeleting) {
      onClose()
    }
  }

  return (
    <Modal isOpen={isOpen} onClose={handleClose} title="사이트 삭제">
      <div className="sm:flex sm:items-start">
        <div className="mx-auto flex-shrink-0 flex items-center justify-center h-12 w-12 rounded-full bg-red-100 sm:mx-0 sm:h-10 sm:w-10">
          <ExclamationTriangleIcon className="h-6 w-6 text-red-600" />
        </div>
        <div className="mt-3 text-center sm:mt-0 sm:ml-4 sm:text-left">
          <h3 className="text-lg leading-6 font-medium text-gray-900 mb-2">
            사이트를 삭제하시겠습니까?
          </h3>
          <div className="mt-2">
            <p className="text-sm text-gray-500 mb-3">
              <strong>&quot;{siteName}&quot;</strong> 사이트를 삭제하려고 합니다.
            </p>
            <div className="bg-yellow-50 border border-yellow-200 rounded-md p-3 mb-4">
              <div className="flex">
                <ExclamationTriangleIcon className="h-5 w-5 text-yellow-400 mr-2 flex-shrink-0 mt-0.5" />
                <div className="text-sm text-yellow-700">
                  <p className="font-medium mb-1">주의사항:</p>
                  <ul className="list-disc list-inside space-y-1">
                    <li>이 작업은 되돌릴 수 없습니다</li>
                    <li>사이트의 모든 페이지, 섹션, 상품 데이터가 영구적으로 삭제됩니다</li>
                    <li>공개된 사이트 URL도 더 이상 접근할 수 없게 됩니다</li>
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
      
      <div className="mt-5 sm:mt-4 sm:flex sm:flex-row-reverse">
        <LoadingButton
          loading={isDeleting}
          onClick={handleConfirm}
          className="w-full inline-flex justify-center rounded-md border border-transparent shadow-sm px-4 py-2 bg-red-600 text-base font-medium text-white hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-red-500 sm:ml-3 sm:w-auto sm:text-sm"
        >
          {isDeleting ? '삭제 중...' : '삭제하기'}
        </LoadingButton>
        <button
          type="button"
          onClick={handleClose}
          disabled={isDeleting}
          className="mt-3 w-full inline-flex justify-center rounded-md border border-gray-300 shadow-sm px-4 py-2 bg-white text-base font-medium text-gray-700 hover:text-gray-500 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 sm:mt-0 sm:w-auto sm:text-sm disabled:opacity-50 disabled:cursor-not-allowed"
        >
          취소
        </button>
      </div>
    </Modal>
  )
}