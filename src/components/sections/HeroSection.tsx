'use client'

import { HeroSectionData } from '@/types/database'

interface HeroSectionProps {
  data: HeroSectionData
}

export default function HeroSection({ data }: HeroSectionProps) {
  const { headline, subtext, ctaText, ctaLink, backgroundImage } = data

  return (
    <section 
      className="relative bg-gradient-to-r from-blue-600 to-purple-600 text-white py-20 px-4"
      style={backgroundImage ? { 
        backgroundImage: `linear-gradient(rgba(0,0,0,0.4), rgba(0,0,0,0.4)), url(${backgroundImage})`,
        backgroundSize: 'cover',
        backgroundPosition: 'center'
      } : undefined}
    >
      <div className="max-w-6xl mx-auto text-center">
        <h1 className="text-4xl md:text-6xl font-bold mb-6">
          {headline}
        </h1>
        
        {subtext && (
          <p className="text-xl md:text-2xl mb-8 max-w-3xl mx-auto opacity-90">
            {subtext}
          </p>
        )}
        
        {ctaText && (
          <button 
            className="bg-white text-blue-600 px-8 py-4 rounded-lg text-lg font-semibold hover:bg-gray-100 transition-colors"
            onClick={() => ctaLink && window.open(ctaLink, '_blank')}
          >
            {ctaText}
          </button>
        )}
      </div>
    </section>
  )
}