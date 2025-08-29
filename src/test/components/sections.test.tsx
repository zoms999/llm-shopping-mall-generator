import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import HeroSection from '@/components/sections/HeroSection'
import ProductGridSection from '@/components/sections/ProductGridSection'
import CategoryGridSection from '@/components/sections/CategoryGridSection'
import BannerSection from '@/components/sections/BannerSection'
import FooterSection from '@/components/sections/FooterSection'
import {
  HeroSectionData,
  ProductGridSectionData,
  CategoryGridSectionData,
  BannerSectionData,
  FooterSectionData,
  Product,
} from '@/types/database'

// Mock window.open for CTA button tests
Object.defineProperty(window, 'open', {
  writable: true,
  value: vi.fn(),
})

describe('Section Components', () => {
  describe('HeroSection', () => {
    const mockHeroData: HeroSectionData = {
      headline: 'Welcome to Our Store',
      subtext: 'Find amazing products at great prices',
      ctaText: 'Shop Now',
      ctaLink: 'https://example.com/shop',
    }

    it('should render hero section with all content', () => {
      render(<HeroSection data={mockHeroData} />)

      expect(screen.getByText('Welcome to Our Store')).toBeInTheDocument()
      expect(screen.getByText('Find amazing products at great prices')).toBeInTheDocument()
      expect(screen.getByText('Shop Now')).toBeInTheDocument()
    })

    it('should render hero section without optional content', () => {
      const minimalData: HeroSectionData = {
        headline: 'Welcome',
        subtext: '',
        ctaText: '',
      }

      render(<HeroSection data={minimalData} />)

      expect(screen.getByText('Welcome')).toBeInTheDocument()
      expect(screen.queryByText('Find amazing products at great prices')).not.toBeInTheDocument()
      expect(screen.queryByText('Shop Now')).not.toBeInTheDocument()
    })

    it('should handle CTA button click', () => {
      render(<HeroSection data={mockHeroData} />)

      const ctaButton = screen.getByText('Shop Now')
      fireEvent.click(ctaButton)

      expect(window.open).toHaveBeenCalledWith('https://example.com/shop', '_blank')
    })

    it('should render with background image', () => {
      const dataWithBg: HeroSectionData = {
        ...mockHeroData,
        backgroundImage: 'https://example.com/bg.jpg',
      }

      const { container } = render(<HeroSection data={dataWithBg} />)
      const section = container.querySelector('section')

      expect(section).toHaveStyle({
        backgroundImage: 'linear-gradient(rgba(0,0,0,0.4), rgba(0,0,0,0.4)), url(https://example.com/bg.jpg)',
      })
    })
  })

  describe('ProductGridSection', () => {
    const mockProducts: Product[] = [
      {
        id: 'product1',
        siteId: 'site1',
        title: 'Test Product 1',
        price: 29.99,
        category: 'Electronics',
        imageUrl: 'https://example.com/product1.jpg',
        tags: ['new', 'popular'],
        createdAt: new Date(),
      },
      {
        id: 'product2',
        siteId: 'site1',
        title: 'Test Product 2',
        price: 49.99,
        category: 'Clothing',
        imageUrl: null,
        tags: ['sale'],
        createdAt: new Date(),
      },
    ]

    const mockProductGridData: ProductGridSectionData = {
      title: 'Featured Products',
      subtitle: 'Check out our best sellers',
      productIds: ['product1', 'product2'],
      columns: 3,
    }

    it('should render product grid with products', () => {
      render(<ProductGridSection data={mockProductGridData} products={mockProducts} />)

      expect(screen.getByText('Featured Products')).toBeInTheDocument()
      expect(screen.getByText('Check out our best sellers')).toBeInTheDocument()
      expect(screen.getByText('Test Product 1')).toBeInTheDocument()
      expect(screen.getByText('Test Product 2')).toBeInTheDocument()
      expect(screen.getByText('$29.99')).toBeInTheDocument()
      expect(screen.getByText('$49.99')).toBeInTheDocument()
    })

    it('should filter products by productIds', () => {
      const filteredData: ProductGridSectionData = {
        ...mockProductGridData,
        productIds: ['product1'], // Only include first product
      }

      render(<ProductGridSection data={filteredData} products={mockProducts} />)

      expect(screen.getByText('Test Product 1')).toBeInTheDocument()
      expect(screen.queryByText('Test Product 2')).not.toBeInTheDocument()
    })

    it('should render product without image', () => {
      const noImageData: ProductGridSectionData = {
        ...mockProductGridData,
        productIds: ['product2'], // Product without image
      }

      render(<ProductGridSection data={noImageData} products={mockProducts} />)

      expect(screen.getByText('No Image')).toBeInTheDocument()
    })

    it('should render product tags', () => {
      render(<ProductGridSection data={mockProductGridData} products={mockProducts} />)

      expect(screen.getByText('new')).toBeInTheDocument()
      expect(screen.getByText('popular')).toBeInTheDocument()
      expect(screen.getByText('sale')).toBeInTheDocument()
    })

    it('should show empty state when no products match', () => {
      const emptyData: ProductGridSectionData = {
        ...mockProductGridData,
        productIds: ['nonexistent'],
      }

      render(<ProductGridSection data={emptyData} products={mockProducts} />)

      expect(screen.getByText('No products to display')).toBeInTheDocument()
    })

    it('should apply correct grid columns class', () => {
      const { container } = render(<ProductGridSection data={mockProductGridData} products={mockProducts} />)
      const gridContainer = container.querySelector('.grid')

      expect(gridContainer).toHaveClass('grid-cols-1', 'md:grid-cols-2', 'lg:grid-cols-3')
    })
  })

  describe('CategoryGridSection', () => {
    const mockCategoryData: CategoryGridSectionData = {
      title: 'Shop by Category',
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
      ],
    }

    it('should render category grid with categories', () => {
      render(<CategoryGridSection data={mockCategoryData} />)

      expect(screen.getByText('Shop by Category')).toBeInTheDocument()
      expect(screen.getByText('Electronics')).toBeInTheDocument()
      expect(screen.getByText('Clothing')).toBeInTheDocument()
      expect(screen.getByText('25 products')).toBeInTheDocument()
      expect(screen.getByText('15 products')).toBeInTheDocument()
    })

    it('should render category with image', () => {
      render(<CategoryGridSection data={mockCategoryData} />)

      const electronicsImage = screen.getByAltText('Electronics')
      expect(electronicsImage).toBeInTheDocument()
      expect(electronicsImage).toHaveAttribute('src', 'https://example.com/electronics.jpg')
    })

    it('should render category without image', () => {
      render(<CategoryGridSection data={mockCategoryData} />)

      // Clothing category doesn't have an image, should show placeholder
      expect(screen.getByText('Category Image')).toBeInTheDocument()
    })
  })

  describe('BannerSection', () => {
    const mockBannerData: BannerSectionData = {
      title: 'Special Offer',
      subtitle: 'Get 50% off on all items',
      image: 'https://example.com/banner.jpg',
      ctaText: 'Shop Sale',
      ctaLink: 'https://example.com/sale',
      backgroundColor: '#ff6b6b',
    }

    it('should render banner with all content', () => {
      render(<BannerSection data={mockBannerData} />)

      expect(screen.getByText('Special Offer')).toBeInTheDocument()
      expect(screen.getByText('Get 50% off on all items')).toBeInTheDocument()
      expect(screen.getByText('Shop Sale')).toBeInTheDocument()
    })

    it('should render banner with background color', () => {
      const { container } = render(<BannerSection data={mockBannerData} />)
      const section = container.querySelector('section')

      expect(section).toHaveStyle({ backgroundColor: '#ff6b6b' })
    })

    it('should handle CTA button click', () => {
      render(<BannerSection data={mockBannerData} />)

      const ctaButton = screen.getByText('Shop Sale')
      fireEvent.click(ctaButton)

      expect(window.open).toHaveBeenCalledWith('https://example.com/sale', '_blank')
    })

    it('should render minimal banner', () => {
      const minimalData: BannerSectionData = {
        title: 'Simple Banner',
      }

      render(<BannerSection data={minimalData} />)

      expect(screen.getByText('Simple Banner')).toBeInTheDocument()
      expect(screen.queryByText('Get 50% off on all items')).not.toBeInTheDocument()
    })
  })

  describe('FooterSection', () => {
    const mockFooterData: FooterSectionData = {
      companyName: 'Test Company',
      description: 'We sell amazing products',
      links: [
        { title: 'About Us', url: '/about' },
        { title: 'Contact', url: '/contact' },
      ],
      socialLinks: [
        { platform: 'Facebook', url: 'https://facebook.com/test' },
        { platform: 'Twitter', url: 'https://twitter.com/test' },
      ],
    }

    it('should render footer with all content', () => {
      render(<FooterSection data={mockFooterData} />)

      expect(screen.getByText('Test Company')).toBeInTheDocument()
      expect(screen.getByText('We sell amazing products')).toBeInTheDocument()
      expect(screen.getByText('About Us')).toBeInTheDocument()
      expect(screen.getByText('Contact')).toBeInTheDocument()
      expect(screen.getByText('Facebook')).toBeInTheDocument()
      expect(screen.getByText('Twitter')).toBeInTheDocument()
    })

    it('should render footer links with correct hrefs', () => {
      render(<FooterSection data={mockFooterData} />)

      const aboutLink = screen.getByText('About Us').closest('a')
      const contactLink = screen.getByText('Contact').closest('a')

      expect(aboutLink).toHaveAttribute('href', '/about')
      expect(contactLink).toHaveAttribute('href', '/contact')
    })

    it('should render social links with correct hrefs', () => {
      render(<FooterSection data={mockFooterData} />)

      const facebookLink = screen.getByText('Facebook').closest('a')
      const twitterLink = screen.getByText('Twitter').closest('a')

      expect(facebookLink).toHaveAttribute('href', 'https://facebook.com/test')
      expect(twitterLink).toHaveAttribute('href', 'https://twitter.com/test')
    })

    it('should render minimal footer', () => {
      const minimalData: FooterSectionData = {
        companyName: 'Minimal Company',
        links: [],
      }

      render(<FooterSection data={minimalData} />)

      expect(screen.getByText('Minimal Company')).toBeInTheDocument()
      expect(screen.queryByText('We sell amazing products')).not.toBeInTheDocument()
    })
  })
})