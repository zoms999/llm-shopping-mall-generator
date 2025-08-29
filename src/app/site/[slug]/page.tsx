import { notFound } from 'next/navigation'
import { prisma } from '@/lib/prisma'
import SiteRenderer from '@/components/SiteRenderer'
import { SiteStatus } from '@/types/database'
import { generateComprehensiveMetadata, generateStructuredData, type SiteMetaData } from '@/lib/meta-generator'

interface PublicSitePageProps {
  params: Promise<{
    slug: string
  }>
}

async function getSiteBySlug(slug: string) {
  try {
    const site = await prisma.site.findUnique({
      where: {
        slug: slug,
        status: SiteStatus.PUBLISHED // Only show published sites
      },
      include: {
        pages: {
          include: {
            sections: {
              orderBy: {
                order: 'asc'
              }
            }
          },
          orderBy: {
            order: 'asc'
          }
        },
        products: {
          orderBy: {
            createdAt: 'asc'
          }
        },
        settings: true // Include site settings for meta tags
      }
    })

    return site
  } catch (error) {
    console.error('Error fetching site:', error)
    return null
  }
}

export default async function PublicSitePage({ params }: PublicSitePageProps) {
  const { slug } = await params
  
  // Decode URL-encoded slug (for Korean characters)
  const decodedSlug = decodeURIComponent(slug)
  
  // Fetch site data from database
  const site = await getSiteBySlug(decodedSlug)
  
  // Return 404 if site doesn't exist or is not published
  if (!site) {
    notFound()
  }

  // Get the home page (path = "/")
  const homePage = site.pages.find(page => page.path === '/')
  
  // If no home page exists, return 404
  if (!homePage) {
    notFound()
  }

  // Generate structured data for SEO
  const siteMetaData: SiteMetaData = {
    id: site.id,
    name: site.name,
    brief: site.brief,
    slug: site.slug,
    settings: site.settings ? {
      faviconUrl: site.settings.faviconUrl || undefined,
      ogImageUrl: site.settings.ogImageUrl || undefined,
      businessInfo: site.settings.businessInfo || undefined,
    } : undefined,
    pages: site.pages.map(page => ({
      title: page.title,
      path: page.path,
      sections: page.sections.map(section => ({
        type: section.type,
        data: section.data,
      })),
    })),
    products: site.products.map(product => ({
      title: product.title,
      price: product.price,
      imageUrl: product.imageUrl || undefined,
      category: product.category || undefined,
    })),
  };

  const structuredData = generateStructuredData(siteMetaData, {
    canonicalUrl: `${process.env.NEXTAUTH_URL}/site/${site.slug}`,
    businessInfo: site.settings?.businessInfo as any,
  });

  return (
    <div className="min-h-screen">
      {/* JSON-LD 구조화된 데이터 */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(structuredData),
        }}
      />
      
      <SiteRenderer 
        sections={homePage.sections}
        products={site.products}
      />
    </div>
  )
}

// Generate metadata for SEO
export async function generateMetadata({ params }: PublicSitePageProps) {
  const { slug } = await params
  
  // Decode URL-encoded slug (for Korean characters)
  const decodedSlug = decodeURIComponent(slug)
  const site = await getSiteBySlug(decodedSlug)
  
  if (!site) {
    return {
      title: 'Site Not Found',
      description: 'The requested site could not be found.',
    }
  }

  const homePage = site.pages.find(page => page.path === '/')
  
  // Prepare site metadata
  const siteMetaData: SiteMetaData = {
    id: site.id,
    name: site.name,
    brief: site.brief,
    slug: site.slug,
    settings: site.settings ? {
      faviconUrl: site.settings.faviconUrl || undefined,
      ogImageUrl: site.settings.ogImageUrl || undefined,
      businessInfo: site.settings.businessInfo || undefined,
    } : undefined,
    pages: site.pages.map(page => ({
      title: page.title,
      path: page.path,
      sections: page.sections.map(section => ({
        type: section.type,
        data: section.data,
      })),
    })),
    products: site.products.map(product => ({
      title: product.title,
      price: product.price,
      imageUrl: product.imageUrl || undefined,
      category: product.category || undefined,
    })),
  };

  // Generate comprehensive metadata with all optimizations
  return generateComprehensiveMetadata(siteMetaData, 'home', null, {
    siteName: homePage?.title || site.name,
    canonicalUrl: `${process.env.NEXTAUTH_URL}/site/${site.slug}`,
    businessInfo: site.settings?.businessInfo as any,
    socialMedia: {
      twitterHandle: process.env.TWITTER_HANDLE,
      facebookAppId: process.env.FACEBOOK_APP_ID,
    },
    language: 'ko',
    searchEngineOptions: {
      googleSiteVerification: process.env.GOOGLE_SITE_VERIFICATION,
      naverSiteVerification: process.env.NAVER_SITE_VERIFICATION,
      bingSiteVerification: process.env.BING_SITE_VERIFICATION,
    },
    ecommerceOptions: {
      currency: 'KRW',
      priceRange: site.products.length > 0 ? {
        min: Math.min(...site.products.map(p => p.price)),
        max: Math.max(...site.products.map(p => p.price)),
      } : undefined,
      paymentMethods: ['신용카드', '계좌이체', '무통장입금'],
      shippingMethods: ['택배배송', '직접수령'],
    },
  });
}