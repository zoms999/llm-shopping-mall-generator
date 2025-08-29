import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import SiteRenderer from '@/components/SiteRenderer'
import {
  Section,
  Product,
  SectionType,
  HeroSectionData,
  ProductGridSectionData,
  CategoryGridSectionData,
  BannerSectionData,
  FooterSectionData,
} from '@/types/database'

// Mock the section components
vi.mock('@/components/sections', () => ({
  HeroSection: ({ data }: { data: HeroSectionData }) => (
    <div data-testid="hero-section">Hero: {data.headline}</div>
  ),
  ProductGridSection: ({ data, products }: { data: ProductGridSectionData; products: Product[] }) => (
    <div data-testid="product-grid-section">
      ProductGrid: {data.title} ({products.length} products)
    </div>
  ),
  CategoryGridSection: ({ data }: { data: CategoryGridSectionData }) => (
    <div data-testid="category-grid-section">CategoryGrid: {data.title}</div>
  ),
  BannerSection: ({ data }: { data: BannerSectionData }) => (
    <div data-testid="banner-section">Banner: {data.title}</div>
  ),
  FooterSection: ({ data }: { data: FooterSectionData }) => (
    <div data-testid="footer-section">Footer: {data.companyName}</div>
  ),
}))

describe('SiteRenderer', () => {
  const mockProducts: Product[] = [
    {
      id: 'product1',
      siteId: 'site1',
      title: 'Test Product 1',
      price: 29.99,
      category: 'Electronics',
      imageUrl: 'https://example.com/product1.jpg',
      tags: ['new'],
      createdAt: new Date(),
    },
    {
      id: 'product2',
      siteId: 'site1',
      title: 'Test Product 2',
      price: 49.99,
      category: 'Clothing',
      imageUrl: null,
      tags: [],
      createdAt: new Date(),
    },
  ]

  const mockSections: Section[] = [
    {
      id: 'section1',
      pageId: 'page1',
      type: SectionType.HERO,
      order: 0,
      data: {
        headline: 'Welcome to Our Store',
        subtext: 'Find amazing products',
        ctaText: 'Shop Now',
      } as HeroSectionData,
    },
    {
      id: 'section2',
      pageId: 'page1',
      type: SectionType.PRODUCT_GRID,
      order: 1,
      data: {
        title: 'Featured Products',
        subtitle: 'Our best sellers',
        productIds: ['product1', 'product2'],
        columns: 3,
      } as ProductGridSectionData,
    },
    {
      id: 'section3',
      pageId: 'page1',
      type: SectionType.CATEGORY_GRID,
      order: 2,
      data: {
        title: 'Shop by Category',
        categories: [
          { name: 'Electronics', productCount: 10 },
          { name: 'Clothing', productCount: 5 },
        ],
      } as CategoryGridSectionData,
    },
    {
      id: 'section4',
      pageId: 'page1',
      type: SectionType.BANNER,
      order: 3,
      data: {
        title: 'Special Offer',
        subtitle: '50% off everything',
        ctaText: 'Shop Sale',
      } as BannerSectionData,
    },
    {
      id: 'section5',
      pageId: 'page1',
      type: SectionType.FOOTER,
      order: 4,
      data: {
        companyName: 'Test Company',
        description: 'We sell great products',
        links: [
          { title: 'About', url: '/about' },
          { title: 'Contact', url: '/contact' },
        ],
      } as FooterSectionData,
    },
  ]

  it('should render all section types in correct order', () => {
    render(<SiteRenderer sections={mockSections} products={mockProducts} />)

    // Check that all sections are rendered
    expect(screen.getByTestId('hero-section')).toBeInTheDocument()
    expect(screen.getByTestId('product-grid-section')).toBeInTheDocument()
    expect(screen.getByTestId('category-grid-section')).toBeInTheDocument()
    expect(screen.getByTestId('banner-section')).toBeInTheDocument()
    expect(screen.getByTestId('footer-section')).toBeInTheDocument()

    // Check content is passed correctly
    expect(screen.getByText('Hero: Welcome to Our Store')).toBeInTheDocument()
    expect(screen.getByText('ProductGrid: Featured Products (2 products)')).toBeInTheDocument()
    expect(screen.getByText('CategoryGrid: Shop by Category')).toBeInTheDocument()
    expect(screen.getByText('Banner: Special Offer')).toBeInTheDocument()
    expect(screen.getByText('Footer: Test Company')).toBeInTheDocument()
  })

  it('should render sections in correct order even when provided out of order', () => {
    const unorderedSections = [
      mockSections[4], // Footer (order: 4)
      mockSections[1], // ProductGrid (order: 1)
      mockSections[0], // Hero (order: 0)
      mockSections[3], // Banner (order: 3)
      mockSections[2], // CategoryGrid (order: 2)
    ]

    const { container } = render(<SiteRenderer sections={unorderedSections} products={mockProducts} />)

    // Get all section elements in DOM order
    const sectionElements = container.querySelectorAll('[data-testid*="-section"]')
    
    // Check they are in the correct order based on their order property
    expect(sectionElements[0]).toHaveAttribute('data-testid', 'hero-section')
    expect(sectionElements[1]).toHaveAttribute('data-testid', 'product-grid-section')
    expect(sectionElements[2]).toHaveAttribute('data-testid', 'category-grid-section')
    expect(sectionElements[3]).toHaveAttribute('data-testid', 'banner-section')
    expect(sectionElements[4]).toHaveAttribute('data-testid', 'footer-section')
  })

  it('should render empty site when no sections provided', () => {
    const { container } = render(<SiteRenderer sections={[]} products={mockProducts} />)

    expect(container.querySelector('.min-h-screen')).toBeInTheDocument()
    expect(container.querySelectorAll('[data-testid*="-section"]')).toHaveLength(0)
  })

  it('should pass products to ProductGridSection', () => {
    const productGridOnly: Section[] = [mockSections[1]] // Only ProductGrid section

    render(<SiteRenderer sections={productGridOnly} products={mockProducts} />)

    expect(screen.getByText('ProductGrid: Featured Products (2 products)')).toBeInTheDocument()
  })

  it('should handle sections with empty products array', () => {
    const productGridOnly: Section[] = [mockSections[1]] // Only ProductGrid section

    render(<SiteRenderer sections={productGridOnly} products={[]} />)

    expect(screen.getByText('ProductGrid: Featured Products (0 products)')).toBeInTheDocument()
  })

  it('should handle unknown section types gracefully', () => {
    const consoleSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    
    const unknownSection: Section = {
      id: 'unknown',
      pageId: 'page1',
      type: 'UNKNOWN_TYPE' as SectionType,
      order: 0,
      data: {},
    }

    render(<SiteRenderer sections={[unknownSection]} products={mockProducts} />)

    expect(consoleSpy).toHaveBeenCalledWith('Unknown section type: UNKNOWN_TYPE')
    
    consoleSpy.mockRestore()
  })

  it('should render multiple sections of the same type', () => {
    const multipleBanners: Section[] = [
      {
        id: 'banner1',
        pageId: 'page1',
        type: SectionType.BANNER,
        order: 0,
        data: {
          title: 'First Banner',
        } as BannerSectionData,
      },
      {
        id: 'banner2',
        pageId: 'page1',
        type: SectionType.BANNER,
        order: 1,
        data: {
          title: 'Second Banner',
        } as BannerSectionData,
      },
    ]

    render(<SiteRenderer sections={multipleBanners} products={mockProducts} />)

    expect(screen.getByText('Banner: First Banner')).toBeInTheDocument()
    expect(screen.getByText('Banner: Second Banner')).toBeInTheDocument()
  })

  it('should maintain section keys for React rendering', () => {
    const { container } = render(<SiteRenderer sections={mockSections} products={mockProducts} />)

    // Each section should have a unique key (React will use the section.id)
    const sectionElements = container.querySelectorAll('[data-testid*="-section"]')
    expect(sectionElements).toHaveLength(5)
  })

  it('should handle sections with complex data structures', () => {
    const complexCategorySection: Section = {
      id: 'complex-category',
      pageId: 'page1',
      type: SectionType.CATEGORY_GRID,
      order: 0,
      data: {
        title: 'Complex Categories',
        categories: [
          {
            name: 'Electronics',
            image: 'https://example.com/electronics.jpg',
            productCount: 25,
          },
          {
            name: 'Clothing',
            productCount: 15,
          },
          {
            name: 'Books',
            image: 'https://example.com/books.jpg',
            productCount: 8,
          },
        ],
      } as CategoryGridSectionData,
    }

    render(<SiteRenderer sections={[complexCategorySection]} products={mockProducts} />)

    expect(screen.getByText('CategoryGrid: Complex Categories')).toBeInTheDocument()
  })
})