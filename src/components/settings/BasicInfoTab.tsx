"use client"

import { useState } from "react"
import { SiteWithCounts } from "@/types/database"
import { useToast } from "@/hooks/useToast"
import { ApiErrorHandler } from "@/lib/api-error-handler"
import { LoadingSpinner } from "@/components/LoadingSpinner"
import { ImageUpload } from "./ImageUpload"

interface BasicInfoTabProps {
  site: SiteWithCounts
  onSiteUpdate: (site: SiteWithCounts) => void
}

export function BasicInfoTab({ site, onSiteUpdate }: BasicInfoTabProps) {
  const { showSuccess, showError } = useToast()
  const [isUpdating, setIsUpdating] = useState(false)
  const [formData, setFormData] = useState({
    name: site.name,
    brief: site.brief
  })

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target
    setFormData(prev => ({
      ...prev,
      [name]: value
    }))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!formData.name.trim()) {
      showError('입력 오류', '사이트 이름을 입력해주세요.')
      return
    }

    setIsUpdating(true)
    try {
      const response = await fetch(`/api/sites/${site.id}/settings`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(formData),
      })

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`)
      }

      const updatedSite = await response.json()
      onSiteUpdate(updatedSite)
      showSuccess('저장 완료', '사이트 기본 정보가 업데이트되었습니다.')
    } catch (error) {
      console.error('Failed to update site:', error)
      const { title, message } = ApiErrorHandler.createUserFriendlyMessage(error)
      showError(title, message)
    } finally {
      setIsUpdating(false)
    }
  }

  const handleImageUploadSuccess = (imageUrl: string, type: 'favicon' | 'og-image') => {
    // Update the site object with new image URL
    const updatedSite: SiteWithCounts = {
      ...site,
      settings: site.settings ? {
        ...site.settings,
        [type === 'favicon' ? 'faviconUrl' : 'ogImageUrl']: imageUrl
      } : null
    }
    onSiteUpdate(updatedSite)
  }

  const hasChanges = formData.name !== site.name || formData.brief !== site.brief

  return (
    <div className="space-y-8">
      {/* Basic Information Form */}
      <div>
        <h3 className="text-lg font-medium text-gray-900 mb-4">기본 정보</h3>
        <form onSubmit={handleSubmit} className="space-y-6">
          <div>
            <label htmlFor="name" className="block text-sm font-medium text-gray-700">
              사이트 이름 *
            </label>
            <input
              type="text"
              id="name"
              name="name"
              value={formData.name}
              onChange={handleInputChange}
              className="mt-1 block w-full border-gray-300 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
              placeholder="사이트 이름을 입력하세요"
              required
            />
          </div>

          <div>
            <label htmlFor="brief" className="block text-sm font-medium text-gray-700">
              사이트 설명
            </label>
            <textarea
              id="brief"
              name="brief"
              rows={3}
              value={formData.brief}
              onChange={handleInputChange}
              className="mt-1 block w-full border-gray-300 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
              placeholder="사이트에 대한 간단한 설명을 입력하세요"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={!hasChanges || isUpdating}
              className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isUpdating && <LoadingSpinner size="sm" className="mr-2" />}
              {isUpdating ? '저장 중...' : '저장'}
            </button>
          </div>
        </form>
      </div>

      {/* Divider */}
      <div className="border-t border-gray-200" />

      {/* Favicon Upload */}
      <ImageUpload
        siteId={site.id}
        type="favicon"
        currentImageUrl={site.settings?.faviconUrl || undefined}
        onUploadSuccess={(imageUrl) => handleImageUploadSuccess(imageUrl, 'favicon')}
        title="파비콘"
        description="브라우저 탭에 표시될 작은 아이콘입니다."
        acceptedTypes="image/*"
        maxSize={1}
        recommendedSize="32x32px 또는 16x16px"
      />

      {/* Divider */}
      <div className="border-t border-gray-200" />

      {/* OG Image Upload */}
      <ImageUpload
        siteId={site.id}
        type="og-image"
        currentImageUrl={site.settings?.ogImageUrl || undefined}
        onUploadSuccess={(imageUrl) => handleImageUploadSuccess(imageUrl, 'og-image')}
        title="대표 이미지 (OG Image)"
        description="소셜 미디어에서 사이트를 공유할 때 표시될 이미지입니다."
        acceptedTypes="image/*"
        maxSize={5}
        recommendedSize="1200x630px"
      />

      {/* Preview Section */}
      <div className="bg-gray-50 rounded-lg p-6">
        <h4 className="text-md font-medium text-gray-900 mb-4">미리보기</h4>
        <div className="space-y-4">
          <div className="flex items-center space-x-3">
            {site.settings?.faviconUrl && (
              <img
                src={site.settings.faviconUrl}
                alt="Favicon"
                className="w-4 h-4"
              />
            )}
            <span className="text-sm font-medium">{formData.name}</span>
          </div>
          
          {site.settings?.ogImageUrl && (
            <div className="border rounded-lg p-4 bg-white max-w-md">
              <img
                src={site.settings.ogImageUrl}
                alt="OG Image Preview"
                className="w-full h-32 object-cover rounded mb-2"
              />
              <div className="text-sm font-medium text-gray-900">{formData.name}</div>
              <div className="text-xs text-gray-600 mt-1">{formData.brief}</div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}