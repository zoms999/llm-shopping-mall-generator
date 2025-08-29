import { notFound } from 'next/navigation'
import { prisma } from '@/lib/prisma'
import SiteRenderer from '@/components/SiteRenderer'
import { SiteStatus } from '@/types/database'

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
        }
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

  return (
    <div className="min-h-screen">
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
      title: 'Site Not Found'
    }
  }

  const homePage = site.pages.find(page => page.path === '/')
  
  return {
    title: homePage?.title || site.name,
    description: site.brief,
  }
}