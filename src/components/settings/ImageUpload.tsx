"use client"

import { useState, useRef, useCallback } from "react"
import { useToast } from "@/hooks/useToast"
import { ApiErrorHandler } from "@/lib/api-error-handler"
import { LoadingSpinner } from "@/components/LoadingSpinner"
// Removed heroicons dependency

interface ImageUploadProps {
  siteId: string
  type: 'favicon' | 'og-image'
  currentImageUrl?: string
  onUploadSuccess: (imageUrl: string) => void
  title: string
  description: string
  acceptedTypes?: string
  maxSize?: number // in MB
  recommendedSize?: string
}

export function ImageUpload({
  siteId,
  type,
  currentImageUrl,
  onUploadSuccess,
  title,
  description,
  acceptedTypes = "image/*",
  maxSize = 5,
  recommendedSize
}: ImageUploadProps) {
  const { showSuccess, showError } = useToast()
  const [isDragging, setIsDragging] = useState(false)
  const [isUploading, setIsUploading] = useState(false)
  const [uploadProgress, setUploadProgress] = useState(0)
  const [previewUrl, setPreviewUrl] = useState<string | null>(currentImageUrl || null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const validateFile = useCallback((file: File): string | null => {
    // Check file type
    if (!file.type.startsWith('image/')) {
      return '이미지 파일만 업로드할 수 있습니다.'
    }

    // Check file size
    const fileSizeMB = file.size / (1024 * 1024)
    if (fileSizeMB > maxSize) {
      return `파일 크기는 ${maxSize}MB 이하여야 합니다.`
    }

    return null
  }, [maxSize])

  const uploadFile = useCallback(async (file: File) => {
    const validationError = validateFile(file)
    if (validationError) {
      showError('업로드 실패', validationError)
      return
    }

    setIsUploading(true)
    setUploadProgress(0)

    try {
      const formData = new FormData()
      formData.append('file', file)

      // Simulate progress for better UX
      const progressInterval = setInterval(() => {
        setUploadProgress(prev => Math.min(prev + 10, 90))
      }, 100)

      const response = await fetch(`/api/sites/${siteId}/upload/${type}`, {
        method: 'POST',
        body: formData,
      })

      clearInterval(progressInterval)
      setUploadProgress(100)

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`)
      }

      const result = await response.json()
      
      if (!result.data?.imageUrl) {
        throw new Error('업로드된 이미지 URL을 받을 수 없습니다')
      }
      
      setPreviewUrl(result.data.imageUrl)
      onUploadSuccess(result.data.imageUrl)
      showSuccess('업로드 완료', '이미지가 성공적으로 업로드되었습니다.')
    } catch (error) {
      console.error('Upload failed:', error)
      const { title, message } = ApiErrorHandler.createUserFriendlyMessage(error)
      showError(title, message)
    } finally {
      setIsUploading(false)
      setUploadProgress(0)
    }
  }, [siteId, type, validateFile, showError, showSuccess, onUploadSuccess])

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(true)
  }, [])

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(false)
  }, [])

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(false)

    const files = Array.from(e.dataTransfer.files)
    if (files.length > 0) {
      uploadFile(files[0])
    }
  }, [uploadFile])

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files
    if (files && files.length > 0) {
      uploadFile(files[0])
    }
  }

  const handleRemoveImage = () => {
    setPreviewUrl(null)
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  const handleRetry = () => {
    if (fileInputRef.current?.files?.[0]) {
      uploadFile(fileInputRef.current.files[0])
    } else {
      fileInputRef.current?.click()
    }
  }

  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-lg font-medium text-gray-900">{title}</h3>
        <p className="text-sm text-gray-600">{description}</p>
        {recommendedSize && (
          <p className="text-xs text-gray-500 mt-1">권장 크기: {recommendedSize}</p>
        )}
      </div>

      {/* Upload Area */}
      <div
        className={`relative border-2 border-dashed rounded-lg p-6 transition-colors ${
          isDragging
            ? 'border-indigo-500 bg-indigo-50'
            : 'border-gray-300 hover:border-gray-400'
        } ${isUploading ? 'pointer-events-none' : 'cursor-pointer'}`}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={() => !isUploading && fileInputRef.current?.click()}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept={acceptedTypes}
          onChange={handleFileSelect}
          className="hidden"
          disabled={isUploading}
        />

        {isUploading ? (
          <div className="text-center">
            <LoadingSpinner size="lg" />
            <p className="mt-2 text-sm text-gray-600">업로드 중...</p>
            <div className="mt-2 w-full bg-gray-200 rounded-full h-2">
              <div
                className="bg-indigo-600 h-2 rounded-full transition-all duration-300"
                style={{ width: `${uploadProgress}%` }}
              />
            </div>
            <p className="mt-1 text-xs text-gray-500">{uploadProgress}%</p>
          </div>
        ) : previewUrl ? (
          <div className="text-center">
            <div className="relative inline-block">
              <img
                src={previewUrl}
                alt="Preview"
                className={`max-h-32 rounded-lg shadow-sm ${
                  type === 'favicon' ? 'w-16 h-16 object-cover' : 'max-w-full'
                }`}
              />
              <button
                onClick={(e) => {
                  e.stopPropagation()
                  handleRemoveImage()
                }}
                className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full p-1 hover:bg-red-600 transition-colors"
              >
                <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            <p className="mt-2 text-sm text-gray-600">
              클릭하거나 드래그하여 이미지 변경
            </p>
          </div>
        ) : (
          <div className="text-center">
            <svg className="mx-auto h-12 w-12 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
            <div className="mt-4">
              <p className="text-sm text-gray-600">
                <span className="font-medium text-indigo-600">클릭하여 업로드</span>
                {' '}또는 드래그 앤 드롭
              </p>
              <p className="text-xs text-gray-500 mt-1">
                PNG, JPG, GIF 최대 {maxSize}MB
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Retry Button */}
      {!isUploading && !previewUrl && (
        <div className="text-center">
          <button
            onClick={handleRetry}
            className="text-sm text-indigo-600 hover:text-indigo-800 font-medium"
          >
            다시 시도
          </button>
        </div>
      )}
    </div>
  )
}