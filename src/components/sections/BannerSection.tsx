'use client'

import { BannerSectionData } from '@/types/database'

interface BannerSectionProps {
  data: BannerSectionData
}

export default function BannerSection({ data }: BannerSectionProps) {
  const { title, subtitle, image, ctaText, ctaLink, backgroundColor } = data

  return (
    <section 
      className="py-16 px-4"
      style={{ backgroundColor: backgroundColor || '#f3f4f6' }}
    >
      <div className="max-w-6xl mx-auto">
        <div className="bg-white rounded-lg shadow-lg overflow-hidden">
          <div className="grid md:grid-cols-2 gap-0">
            {/* Content Side */}
            <div className="p-8 md:p-12 flex flex-col justify-center">
              <h2 className="text-3xl md:text-4xl font-bold text-gray-900 mb-4">
                {title}
              </h2>
              
              {subtitle && (
                <p className="text-lg text-gray-600 mb-6">
                  {subtitle}
                </p>
              )}
              
              {ctaText && (
                <button 
                  className="bg-blue-600 text-white px-6 py-3 rounded-lg font-semibold hover:bg-blue-700 transition-colors w-fit"
                  onClick={() => ctaLink && window.open(ctaLink, '_blank')}
                >
                  {ctaText}
                </button>
              )}
            </div>
            
            {/* Image Side */}
            <div className="aspect-square md:aspect-auto bg-gray-200 flex items-center justify-center">
              {image ? (
                <img 
                  src={image} 
                  alt={title}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="text-gray-400 text-center">
                  <div className="w-24 h-24 mx-auto mb-4 bg-gray-300 rounded-lg"></div>
                  <span>Banner Image</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}