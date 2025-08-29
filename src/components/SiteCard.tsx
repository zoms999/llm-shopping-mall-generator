import Link from 'next/link'
import { useState } from 'react'
import { SiteWithCounts, SiteStatus } from '@/types/database'
import { useToast } from '@/hooks/useToast'
import { ApiErrorHandler } from '@/lib/api-error-handler'
import { LoadingSpinner } from './LoadingSpinner'
import { DeleteSiteDialog } from './DeleteSiteDialog'
import { TrashIcon, Cog6ToothIcon } from '@heroicons/react/24/outline'

interface SiteCardProps {
  site: SiteWithCounts
  onStatusUpdate?: (siteId: string, status: SiteStatus) => Promise<void>
  onRegenerate?: (siteId: string) => Promise<void>
  onDelete?: (siteId: string) => Promise<void>
}

export function SiteCard({ site, onStatusUpdate, onRegenerate, onDelete }: SiteCardProps) {
  const { showSuccess, showError } = useToast()
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false)
  const [isRegenerating, setIsRegenerating] = useState(false)
  const [showDeleteDialog, setShowDeleteDialog] = useState(false)
  const formatDate = (date: Date) => {
    return new Intl.DateTimeFormat('ko-KR', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    }).format(new Date(date))
  }

  const handleStatusToggle = async () => {
    if (!onStatusUpdate) return
    
    setIsUpdatingStatus(true)
    try {
      const newStatus = site.status === 'PUBLISHED' ? 'DRAFT' : 'PUBLISHED'
      await onStatusUpdate(site.id, newStatus)
      
      showSuccess(
        '상태 변경 완료',
        newStatus === 'PUBLISHED' ? '사이트가 게시되었습니다.' : '사이트가 비공개로 변경되었습니다.'
      )
    } catch (error) {
      console.error('Failed to update site status:', error)
      const { title, message } = ApiErrorHandler.createUserFriendlyMessage(error)
      showError(title, message)
    } finally {
      setIsUpdatingStatus(false)
    }
  }

  const handleRegenerate = async () => {
    if (!onRegenerate) return
    
    if (!confirm('사이트를 재생성하시겠습니까? 기존 내용이 새로운 내용으로 대체됩니다.')) {
      return
    }
    
    setIsRegenerating(true)
    try {
      await onRegenerate(site.id)
      showSuccess('재생성 완료', '사이트가 성공적으로 재생성되었습니다.')
    } catch (error) {
      console.error('Failed to regenerate site:', error)
      const { title, message } = ApiErrorHandler.createUserFriendlyMessage(error)
      showError(title, message)
    } finally {
      setIsRegenerating(false)
    }
  }

  const handleDelete = async () => {
    if (!onDelete) return
    
    try {
      await onDelete(site.id)
      showSuccess('삭제 완료', '사이트가 성공적으로 삭제되었습니다.')
    } catch (error) {
      console.error('Failed to delete site:', error)
      const { title, message } = ApiErrorHandler.createUserFriendlyMessage(error)
      showError(title, message)
    }
  }

  const getStatusBadge = (status: SiteStatus) => {
    if (status === 'PUBLISHED') {
      return (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
          게시됨
        </span>
      )
    }
    return (
      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-yellow-100 text-yellow-800">
        초안
      </span>
    )
  }

  return (
    <div className="bg-white overflow-hidden shadow rounded-lg hover:shadow-md transition-shadow">
      <div className="p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-medium text-gray-900 truncate">
            {site.name}
          </h3>
          {getStatusBadge(site.status)}
        </div>
        
        <p className="text-sm text-gray-600 mb-4 line-clamp-2">
          {site.brief}
        </p>
        
        <div className="flex items-center justify-between text-sm text-gray-500 mb-4">
          <span>상품 {site._count.products}개</span>
          <span>페이지 {site._count.pages}개</span>
        </div>
        
        <div className="text-xs text-gray-400 mb-4">
          생성일: {formatDate(site.createdAt)}
        </div>
        
        <div className="space-y-2">
          {/* 첫 번째 줄: 미리보기, 상태 변경 */}
          <div className="flex space-x-2">
            <Link
              href={`/site/${site.slug}`}
              className="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white text-center px-3 py-2 rounded-md text-sm font-medium transition-colors"
            >
              미리보기
            </Link>
            
            <button 
              onClick={handleStatusToggle}
              disabled={isUpdatingStatus || isRegenerating}
              className={`flex-1 px-3 py-2 rounded-md text-sm font-medium transition-colors flex items-center justify-center ${
                site.status === 'DRAFT'
                  ? 'bg-green-100 hover:bg-green-200 text-green-700 disabled:bg-green-50'
                  : 'bg-yellow-100 hover:bg-yellow-200 text-yellow-700 disabled:bg-yellow-50'
              } disabled:cursor-not-allowed disabled:opacity-50`}
            >
              {isUpdatingStatus && <LoadingSpinner size="sm" className="mr-1" />}
              {isUpdatingStatus ? '처리중...' : (site.status === 'DRAFT' ? '게시하기' : '비공개')}
            </button>
          </div>

          {/* 두 번째 줄: 관리 버튼들 */}
          <div className="flex space-x-2">
            <Link
              href={`/dashboard/sites/${site.id}/settings?tab=admin`}
              className="flex-1 bg-blue-50 hover:bg-blue-100 text-blue-700 text-center px-3 py-2 rounded-md text-sm font-medium transition-colors flex items-center justify-center"
            >
              <svg className="h-4 w-4 mr-1" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-2.239" />
              </svg>
              관리자
            </Link>
            
            <button 
              onClick={handleRegenerate}
              disabled={isUpdatingStatus || isRegenerating}
              className="flex-1 border border-gray-300 rounded-md text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors disabled:cursor-not-allowed disabled:opacity-50 flex items-center justify-center px-3 py-2"
            >
              {isRegenerating && <LoadingSpinner size="sm" className="mr-1" />}
              {isRegenerating ? '재생성중...' : '재생성'}
            </button>

            <Link
              href={`/dashboard/sites/${site.id}/settings`}
              className="px-3 py-2 border border-gray-300 rounded-md text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors flex items-center justify-center"
              title="사이트 설정"
            >
              <Cog6ToothIcon className="h-4 w-4" />
            </Link>

            {onDelete && (
              <button 
                onClick={() => setShowDeleteDialog(true)}
                disabled={isUpdatingStatus || isRegenerating}
                className="px-3 py-2 border border-red-300 rounded-md text-sm font-medium text-red-700 hover:bg-red-50 transition-colors disabled:cursor-not-allowed disabled:opacity-50 flex items-center justify-center"
                title="사이트 삭제"
              >
                <TrashIcon className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        <DeleteSiteDialog
          isOpen={showDeleteDialog}
          onClose={() => setShowDeleteDialog(false)}
          onConfirm={handleDelete}
          siteName={site.name}
        />
      </div>
    </div>
  )
}