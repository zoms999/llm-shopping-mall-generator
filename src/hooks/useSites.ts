import { useState, useEffect } from 'react'
import { SiteWithCounts, SiteStatus } from '@/types/database'
import { ApiErrorHandler, apiCall } from '@/lib/api-error-handler'

interface UseSitesReturn {
  sites: SiteWithCounts[]
  loading: boolean
  error: string | null
  refetch: () => void
  updateSiteStatus: (siteId: string, status: SiteStatus) => Promise<void>
  regenerateSite: (siteId: string) => Promise<void>
  deleteSite: (siteId: string) => Promise<void>
}

export function useSites(): UseSitesReturn {
  const [sites, setSites] = useState<SiteWithCounts[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchSites = async () => {
    try {
      setLoading(true)
      setError(null)
      
      const data = await apiCall<{ sites: SiteWithCounts[] }>('/api/sites')
      setSites(data.sites)
    } catch (err) {
      setError(ApiErrorHandler.getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  const updateSiteStatus = async (siteId: string, status: SiteStatus) => {
    try {
      await apiCall(`/api/sites/${siteId}/publish`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      })

      // Update the site in the local state
      setSites(prevSites => 
        prevSites.map(site => 
          site.id === siteId ? { ...site, status } : site
        )
      )
    } catch (err) {
      throw err // Re-throw to let the calling component handle it
    }
  }

  const regenerateSite = async (siteId: string) => {
    try {
      await apiCall(`/api/regenerate/${siteId}`, {
        method: 'POST',
      })

      // Refresh the sites list to get updated data
      await fetchSites()
    } catch (err) {
      throw err // Re-throw to let the calling component handle it
    }
  }

  const deleteSite = async (siteId: string) => {
    try {
      await apiCall(`/api/sites/${siteId}`, {
        method: 'DELETE',
      })

      // Remove the site from the local state immediately
      setSites(prevSites => prevSites.filter(site => site.id !== siteId))
    } catch (err) {
      throw err // Re-throw to let the calling component handle it
    }
  }

  useEffect(() => {
    fetchSites()
  }, [])

  return {
    sites,
    loading,
    error,
    refetch: fetchSites,
    updateSiteStatus,
    regenerateSite,
    deleteSite
  }
}