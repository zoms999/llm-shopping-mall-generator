"use client"

import { useState, useEffect, useCallback } from "react"
import { SiteWithCounts } from "@/types/database"
import { useToast } from "@/hooks/useToast"
import { ApiErrorHandler } from "@/lib/api-error-handler"
import { LoadingSpinner } from "@/components/LoadingSpinner"

interface BusinessInfoTabProps {
  site: SiteWithCounts
  onSiteUpdate: (site: SiteWithCounts) => void
}

interface BusinessInfo {
  businessNumber: string
  companyName: string
  address: string
  ecommerceNumber: string
  representativeName: string
  phone: string
  email: string
}

export function BusinessInfoTab({ site, onSiteUpdate }: BusinessInfoTabProps) {
  const { showSuccess, showError } = useToast()
  const [isUpdating, setIsUpdating] = useState(false)
  const [formData, setFormData] = useState<BusinessInfo>({
    businessNumber: '',
    companyName: '',
    address: '',
    ecommerceNumber: '',
    representativeName: '',
    phone: '',
    email: ''
  })
  const [footerPreview, setFooterPreview] = useState('')

  // Generate footer preview function
  const generateFooterPreview = useCallback(() => {
    const { companyName, businessNumber, address, ecommerceNumber, representativeName, phone, email } = formData
    
    let preview = ''
    if (companyName) preview += `상호명: ${companyName}\n`
    if (representativeName) preview += `대표자: ${representativeName}\n`
    if (businessNumber) preview += `사업자등록번호: ${businessNumber}\n`
    if (address) preview += `주소: ${address}\n`
    if (phone) preview += `전화번호: ${phone}\n`
    if (email) preview += `이메일: ${email}\n`
    if (ecommerceNumber) preview += `통신판매업신고번호: ${ecommerceNumber}\n`
    
    setFooterPreview(preview.trim())
  }, [formData])

  // Load existing business info
  useEffect(() => {
    if (site.settings?.businessInfo && typeof site.settings.businessInfo === 'object' && !Array.isArray(site.settings.businessInfo)) {
      const businessInfo = site.settings.businessInfo as unknown as BusinessInfo
      setFormData(businessInfo)
    }
  }, [site.settings])

  // Update footer preview when form data changes
  useEffect(() => {
    generateFooterPreview()
  }, [formData, generateFooterPreview])

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target
    setFormData(prev => ({
      ...prev,
      [name]: value
    }))
  }

  const validateBusinessNumber = (businessNumber: string): boolean => {
    // Remove hyphens and check if it's 10 digits
    const cleaned = businessNumber.replace(/-/g, '')
    return /^\d{10}$/.test(cleaned)
  }

  const validateEcommerceNumber = (ecommerceNumber: string): boolean => {
    // Basic validation for Korean e-commerce registration number
    return ecommerceNumber.length > 0 && ecommerceNumber.includes('-')
  }

  const validateEmail = (email: string): boolean => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    return emailRegex.test(email)
  }

  const validatePhone = (phone: string): boolean => {
    // Korean phone number validation
    const phoneRegex = /^(\d{2,3}-\d{3,4}-\d{4}|\d{10,11})$/
    return phoneRegex.test(phone.replace(/\s/g, ''))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    // Validation
    const errors: string[] = []
    
    if (formData.businessNumber && !validateBusinessNumber(formData.businessNumber)) {
      errors.push('사업자등록번호는 10자리 숫자여야 합니다.')
    }
    
    if (formData.email && !validateEmail(formData.email)) {
      errors.push('올바른 이메일 주소를 입력해주세요.')
    }
    
    if (formData.phone && !validatePhone(formData.phone)) {
      errors.push('올바른 전화번호를 입력해주세요.')
    }
    
    if (formData.ecommerceNumber && !validateEcommerceNumber(formData.ecommerceNumber)) {
      errors.push('올바른 통신판매업신고번호를 입력해주세요.')
    }

    if (errors.length > 0) {
      showError('입력 오류', errors.join('\n'))
      return
    }

    setIsUpdating(true)
    try {
      const response = await fetch(`/api/sites/${site.id}/business-info`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(formData),
      })

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`)
      }

      const result = await response.json()
      
      // Update site with new business info
      const updatedSite: SiteWithCounts = {
        ...site,
        settings: site.settings ? {
          ...site.settings,
          businessInfo: formData as any
        } : null
      }
      onSiteUpdate(updatedSite)
      
      showSuccess('저장 완료', '사업자 정보가 업데이트되었습니다. 푸터에 자동으로 반영됩니다.')
    } catch (error) {
      console.error('Failed to update business info:', error)
      const { title, message } = ApiErrorHandler.createUserFriendlyMessage(error)
      showError(title, message)
    } finally {
      setIsUpdating(false)
    }
  }

  const formatBusinessNumber = (value: string) => {
    const cleaned = value.replace(/\D/g, '')
    if (cleaned.length <= 3) return cleaned
    if (cleaned.length <= 5) return `${cleaned.slice(0, 3)}-${cleaned.slice(3)}`
    return `${cleaned.slice(0, 3)}-${cleaned.slice(3, 5)}-${cleaned.slice(5, 10)}`
  }

  const formatPhone = (value: string) => {
    const cleaned = value.replace(/\D/g, '')
    if (cleaned.length <= 3) return cleaned
    if (cleaned.length <= 7) return `${cleaned.slice(0, 3)}-${cleaned.slice(3)}`
    if (cleaned.length <= 11) return `${cleaned.slice(0, 3)}-${cleaned.slice(3, 7)}-${cleaned.slice(7)}`
    return `${cleaned.slice(0, 3)}-${cleaned.slice(3, 7)}-${cleaned.slice(7, 11)}`
  }

  const handleBusinessNumberChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const formatted = formatBusinessNumber(e.target.value)
    setFormData(prev => ({ ...prev, businessNumber: formatted }))
  }

  const handlePhoneChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const formatted = formatPhone(e.target.value)
    setFormData(prev => ({ ...prev, phone: formatted }))
  }

  return (
    <div className="space-y-8">
      <div>
        <h3 className="text-lg font-medium text-gray-900 mb-2">사업자 정보</h3>
        <p className="text-sm text-gray-600 mb-6">
          입력한 사업자 정보는 사이트 푸터에 자동으로 표시됩니다. 전자상거래법에 따라 필수 정보를 정확히 입력해주세요.
        </p>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
            <div>
              <label htmlFor="companyName" className="block text-sm font-medium text-gray-700">
                상호명 *
              </label>
              <input
                type="text"
                id="companyName"
                name="companyName"
                value={formData.companyName}
                onChange={handleInputChange}
                className="mt-1 block w-full border-gray-300 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
                placeholder="회사명 또는 상호명"
                required
              />
            </div>

            <div>
              <label htmlFor="representativeName" className="block text-sm font-medium text-gray-700">
                대표자명 *
              </label>
              <input
                type="text"
                id="representativeName"
                name="representativeName"
                value={formData.representativeName}
                onChange={handleInputChange}
                className="mt-1 block w-full border-gray-300 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
                placeholder="대표자 성명"
                required
              />
            </div>

            <div>
              <label htmlFor="businessNumber" className="block text-sm font-medium text-gray-700">
                사업자등록번호 *
              </label>
              <input
                type="text"
                id="businessNumber"
                name="businessNumber"
                value={formData.businessNumber}
                onChange={handleBusinessNumberChange}
                className="mt-1 block w-full border-gray-300 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
                placeholder="000-00-00000"
                maxLength={12}
                required
              />
            </div>

            <div>
              <label htmlFor="ecommerceNumber" className="block text-sm font-medium text-gray-700">
                통신판매업신고번호 *
              </label>
              <input
                type="text"
                id="ecommerceNumber"
                name="ecommerceNumber"
                value={formData.ecommerceNumber}
                onChange={handleInputChange}
                className="mt-1 block w-full border-gray-300 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
                placeholder="제0000-서울강남-0000호"
                required
              />
            </div>

            <div>
              <label htmlFor="phone" className="block text-sm font-medium text-gray-700">
                전화번호 *
              </label>
              <input
                type="tel"
                id="phone"
                name="phone"
                value={formData.phone}
                onChange={handlePhoneChange}
                className="mt-1 block w-full border-gray-300 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
                placeholder="000-0000-0000"
                required
              />
            </div>

            <div>
              <label htmlFor="email" className="block text-sm font-medium text-gray-700">
                이메일 *
              </label>
              <input
                type="email"
                id="email"
                name="email"
                value={formData.email}
                onChange={handleInputChange}
                className="mt-1 block w-full border-gray-300 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
                placeholder="contact@example.com"
                required
              />
            </div>
          </div>

          <div>
            <label htmlFor="address" className="block text-sm font-medium text-gray-700">
              사업장 주소 *
            </label>
            <textarea
              id="address"
              name="address"
              rows={2}
              value={formData.address}
              onChange={handleInputChange}
              className="mt-1 block w-full border-gray-300 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
              placeholder="사업장 전체 주소를 입력하세요"
              required
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={isUpdating}
              className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isUpdating && <LoadingSpinner size="sm" className="mr-2" />}
              {isUpdating ? '저장 중...' : '저장'}
            </button>
          </div>
        </form>
      </div>

      {/* Footer Preview */}
      {footerPreview && (
        <>
          <div className="border-t border-gray-200" />
          <div className="bg-gray-50 rounded-lg p-6">
            <h4 className="text-md font-medium text-gray-900 mb-4">푸터 미리보기</h4>
            <div className="bg-gray-800 text-white p-4 rounded text-sm">
              <div className="whitespace-pre-line">{footerPreview}</div>
            </div>
            <p className="text-xs text-gray-500 mt-2">
              * 실제 사이트 푸터에는 이 정보가 자동으로 표시됩니다.
            </p>
          </div>
        </>
      )}
    </div>
  )
}