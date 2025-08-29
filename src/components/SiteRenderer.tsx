import { 
  Section, 
  Product, 
  SectionType,
  HeroSectionData,
  ProductGridSectionData,
  CategoryGridSectionData,
  BannerSectionData,
  FooterSectionData
} from '@/types/database'
import {
  HeroSection,
  ProductGridSection,
  CategoryGridSection,
  BannerSection,
  FooterSection
} from './sections'

interface SiteRendererProps {
  sections: Section[]
  products: Product[]
}

export default function SiteRenderer({ sections, products }: SiteRendererProps) {
  // Sort sections by order
  const sortedSections = [...sections].sort((a, b) => a.order - b.order)

  const renderSection = (section: Section) => {
    const { type, data } = section

    switch (type) {
      case SectionType.HERO:
        return (
          <HeroSection 
            key={section.id}
            data={data as unknown as HeroSectionData} 
          />
        )
      
      case SectionType.PRODUCT_GRID:
        return (
          <ProductGridSection 
            key={section.id}
            data={data as unknown as ProductGridSectionData}
            products={products}
          />
        )
      
      case SectionType.CATEGORY_GRID:
        return (
          <CategoryGridSection 
            key={section.id}
            data={data as unknown as CategoryGridSectionData}
          />
        )
      
      case SectionType.BANNER:
        return (
          <BannerSection 
            key={section.id}
            data={data as unknown as BannerSectionData} 
          />
        )
      
      case SectionType.FOOTER:
        return (
          <FooterSection 
            key={section.id}
            data={data as unknown as FooterSectionData} 
          />
        )
      
      default:
        console.warn(`Unknown section type: ${type}`)
        return null
    }
  }

  return (
    <div className="min-h-screen">
      {sortedSections.map(renderSection)}
    </div>
  )
}