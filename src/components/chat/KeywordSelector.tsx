"use client"

interface KeywordOption {
  id: string
  label: string
  category: 'color' | 'style' | 'mood'
}

interface KeywordSelectorProps {
  keywords: KeywordOption[]
  selectedKeywords: string[]
  onKeywordToggle: (keywordId: string) => void
  onConfirm: () => void
  disabled?: boolean
  className?: string
}

const PREDEFINED_KEYWORDS: KeywordOption[] = [
  // Colors
  { id: 'warm', label: '따뜻한 색감', category: 'color' },
  { id: 'cool', label: '차가운 색감', category: 'color' },
  { id: 'neutral', label: '중성 색감', category: 'color' },
  { id: 'vibrant', label: '생동감 있는', category: 'color' },
  { id: 'pastel', label: '파스텔', category: 'color' },
  
  // Styles
  { id: 'minimal', label: '미니멀', category: 'style' },
  { id: 'modern', label: '모던', category: 'style' },
  { id: 'classic', label: '클래식', category: 'style' },
  { id: 'luxury', label: '럭셔리', category: 'style' },
  { id: 'casual', label: '캐주얼', category: 'style' },
  { id: 'vintage', label: '빈티지', category: 'style' },
  
  // Moods
  { id: 'professional', label: '전문적인', category: 'mood' },
  { id: 'friendly', label: '친근한', category: 'mood' },
  { id: 'elegant', label: '우아한', category: 'mood' },
  { id: 'energetic', label: '활기찬', category: 'mood' },
  { id: 'calm', label: '차분한', category: 'mood' },
  { id: 'playful', label: '재미있는', category: 'mood' }
]

export function KeywordSelector({ 
  keywords = PREDEFINED_KEYWORDS,
  selectedKeywords, 
  onKeywordToggle, 
  onConfirm,
  disabled = false,
  className = "" 
}: KeywordSelectorProps) {
  const categories = {
    color: '색감',
    style: '스타일',
    mood: '분위기'
  }

  const groupedKeywords = keywords.reduce((acc, keyword) => {
    if (!acc[keyword.category]) {
      acc[keyword.category] = []
    }
    acc[keyword.category].push(keyword)
    return acc
  }, {} as Record<string, KeywordOption[]>)

  return (
    <div className={`space-y-4 ${className}`}>
      <div className="text-sm text-gray-600 mb-3">
        원하는 스타일을 선택해주세요 (여러 개 선택 가능)
      </div>

      {Object.entries(groupedKeywords).map(([category, categoryKeywords]) => (
        <div key={category} className="space-y-2">
          <h4 className="text-sm font-medium text-gray-700">
            {categories[category as keyof typeof categories]}
          </h4>
          <div className="flex flex-wrap gap-2">
            {categoryKeywords.map((keyword) => {
              const isSelected = selectedKeywords.includes(keyword.id)
              return (
                <button
                  key={keyword.id}
                  onClick={() => !disabled && onKeywordToggle(keyword.id)}
                  disabled={disabled}
                  className={`px-3 py-1.5 text-sm rounded-full border transition-all duration-200 ${
                    isSelected
                      ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                      : 'bg-white text-gray-700 border-gray-300 hover:border-indigo-300 hover:bg-indigo-50'
                  } ${
                    disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'
                  }`}
                >
                  {keyword.label}
                </button>
              )
            })}
          </div>
        </div>
      ))}

      {/* Selection Summary */}
      {selectedKeywords.length > 0 && (
        <div className="mt-4 p-3 bg-indigo-50 rounded-lg">
          <div className="text-sm text-indigo-800">
            <span className="font-medium">선택된 키워드:</span>
            <div className="mt-1 flex flex-wrap gap-1">
              {selectedKeywords.map((keywordId) => {
                const keyword = keywords.find(k => k.id === keywordId)
                return keyword ? (
                  <span key={keywordId} className="inline-block px-2 py-0.5 bg-indigo-200 text-indigo-800 text-xs rounded">
                    {keyword.label}
                  </span>
                ) : null
              })}
            </div>
          </div>
        </div>
      )}

      {/* Confirm Button */}
      <div className="flex justify-end pt-4 mt-4 border-t border-gray-200">
        <button
          onClick={onConfirm}
          disabled={disabled || selectedKeywords.length === 0}
          className={`px-6 py-3 bg-indigo-600 text-white text-sm font-medium rounded-lg hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 transition-colors duration-200 shadow-sm ${
            (disabled || selectedKeywords.length === 0) ? 'opacity-50 cursor-not-allowed hover:bg-indigo-600' : ''
          }`}
        >
          {selectedKeywords.length === 0 ? '키워드를 선택해주세요' : '선택 완료'}
        </button>
      </div>
    </div>
  )
}

// Export predefined keywords for use in other components
export { PREDEFINED_KEYWORDS }
export type { KeywordOption }