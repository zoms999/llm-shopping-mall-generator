"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { z } from "zod"
import { useToast } from "@/hooks/useToast"
import { ApiErrorHandler, apiCall } from "@/lib/api-error-handler"
import { LoadingButton } from "./LoadingSpinner"

// Form validation schema
const SiteCreationSchema = z.object({
  brief: z.string().min(10, '사이트 설명은 최소 10자 이상이어야 합니다'),
  brandName: z.string().optional(),
  styleKeywords: z.string().optional()
})

type SiteCreationFormData = z.infer<typeof SiteCreationSchema>

interface SiteCreationFormProps {
  onSuccess?: (siteId: string, slug: string) => void
  onCancel?: () => void
}

export function SiteCreationForm({ onSuccess, onCancel }: SiteCreationFormProps) {
  const router = useRouter()
  const { showSuccess, showError } = useToast()
  const [formData, setFormData] = useState<SiteCreationFormData>({
    brief: '',
    brandName: '',
    styleKeywords: ''
  })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [isLoading, setIsLoading] = useState(false)

  const handleInputChange = (field: keyof SiteCreationFormData, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }))
    // Clear field error when user starts typing
    if (errors[field]) {
      setErrors(prev => ({ ...prev, [field]: '' }))
    }
  }

  const validateForm = (): boolean => {
    try {
      SiteCreationSchema.parse(formData)
      setErrors({})
      return true
    } catch (error) {
      if (error instanceof z.ZodError) {
        const newErrors: Record<string, string> = {}
        error.issues.forEach(issue => {
          if (issue.path[0]) {
            newErrors[issue.path[0] as string] = issue.message
          }
        })
        setErrors(newErrors)
      }
      return false
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!validateForm()) {
      return
    }

    setIsLoading(true)

    try {
      const data = await apiCall('/api/generate-site', {
        method: 'POST',
        body: JSON.stringify(formData),
      })

      showSuccess('사이트 생성 완료', '새로운 쇼핑몰이 성공적으로 생성되었습니다!')

      // Success - call onSuccess callback or navigate
      if (onSuccess) {
        const siteData = data as { site: { id: string; slug: string } }
        onSuccess(siteData.site.id, siteData.site.slug)
      } else {
        const siteData = data as { site: { id: string; slug: string } }
        router.push(`/site/${siteData.site.slug}`)
      }
    } catch (error) {
      console.error('Site creation error:', error)
      const { title, message } = ApiErrorHandler.createUserFriendlyMessage(error)
      showError(title, message)
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="max-w-2xl mx-auto">
      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Site Description */}
        <div>
          <label htmlFor="brief" className="block text-sm font-medium text-gray-700 mb-2">
            사이트 설명 *
          </label>
          <textarea
            id="brief"
            rows={4}
            value={formData.brief}
            onChange={(e) => handleInputChange('brief', e.target.value)}
            placeholder="어떤 쇼핑몰을 만들고 싶으신가요? 예: 친환경 생활용품을 판매하는 온라인 스토어"
            className={`w-full px-3 py-2 border rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 ${
              errors.brief ? 'border-red-300' : 'border-gray-300'
            }`}
            disabled={isLoading}
          />
          {errors.brief && (
            <p className="mt-1 text-sm text-red-600">{errors.brief}</p>
          )}
        </div>   
     {/* Brand Name */}
        <div>
          <label htmlFor="brandName" className="block text-sm font-medium text-gray-700 mb-2">
            브랜드명 (선택사항)
          </label>
          <input
            type="text"
            id="brandName"
            value={formData.brandName}
            onChange={(e) => handleInputChange('brandName', e.target.value)}
            placeholder="브랜드명을 입력하세요 (예: EcoLife)"
            className={`w-full px-3 py-2 border rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 ${
              errors.brandName ? 'border-red-300' : 'border-gray-300'
            }`}
            disabled={isLoading}
          />
          {errors.brandName && (
            <p className="mt-1 text-sm text-red-600">{errors.brandName}</p>
          )}
        </div>

        {/* Style Keywords */}
        <div>
          <label htmlFor="styleKeywords" className="block text-sm font-medium text-gray-700 mb-2">
            스타일 키워드 (선택사항)
          </label>
          <input
            type="text"
            id="styleKeywords"
            value={formData.styleKeywords}
            onChange={(e) => handleInputChange('styleKeywords', e.target.value)}
            placeholder="원하는 스타일을 입력하세요 (예: 미니멀, 모던, 친환경)"
            className={`w-full px-3 py-2 border rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 ${
              errors.styleKeywords ? 'border-red-300' : 'border-gray-300'
            }`}
            disabled={isLoading}
          />
          {errors.styleKeywords && (
            <p className="mt-1 text-sm text-red-600">{errors.styleKeywords}</p>
          )}
        </div>

     
   {/* Form Actions */}
        <div className="flex justify-end space-x-3 pt-6">
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              disabled={isLoading}
              className="px-4 py-2 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 disabled:opacity-50"
            >
              취소
            </button>
          )}
          <LoadingButton
            type="submit"
            loading={isLoading}
            className="px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500"
          >
            {isLoading ? '사이트 생성 중...' : '사이트 생성하기'}
          </LoadingButton>
        </div>
      </form>
    </div>
  )
}