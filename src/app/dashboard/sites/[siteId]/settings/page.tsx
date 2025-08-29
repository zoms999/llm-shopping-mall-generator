"use client"

import { useSession } from "next-auth/react"
import { useRouter } from "next/navigation"
import { useEffect, useState, useCallback, use } from "react"
import { useToast } from "@/hooks/useToast"
import { LoadingSpinner } from "@/components/LoadingSpinner"
import { ApiErrorHandler } from "@/lib/api-error-handler"
import { SiteSettingsTabs } from "@/components/settings/SiteSettingsTabs"
import { SiteWithCounts } from "@/types/database"

interface SiteSettingsPageProps {
  params: Promise<{
    siteId: string
  }>
}

export default function SiteSettingsPage({ params }: SiteSettingsPageProps) {
  const resolvedParams = use(params)
  const { data: session, status } = useSession()
  const router = useRouter()
  const { showError } = useToast()
  const [site, setSite] = useState<SiteWithCounts | null>(null)
  const [loading, setLoading] = useState(true)

  const fetchSite = useCallback(async () => {
    try {
      const response = await fetch(`/api/sites/${resolvedParams.siteId}`)
      
      if (!response.ok) {
        if (response.status === 404) {
          router.push("/dashboard")
          return
        }
        throw new Error(`HTTP ${response.status}`)
      }

      const siteData = await response.json()
      setSite(siteData)
    } catch (error) {
      console.error('Failed to fetch site:', error)
      const { title, message } = ApiErrorHandler.createUserFriendlyMessage(error)
      showError(title, message)
      router.push("/dashboard")
    } finally {
      setLoading(false)
    }
  }, [resolvedParams.siteId, router, showError])

  useEffect(() => {
    if (status === "loading") return
    
    if (!session) {
      router.push("/login")
      return
    }

    fetchSite()
  }, [session, status, fetchSite, router])

  if (status === "loading" || loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="flex flex-col items-center">
          <LoadingSpinner size="lg" />
          <p className="mt-4 text-lg text-gray-600">로딩 중...</p>
        </div>
      </div>
    )
  }

  if (!session || !site) {
    return null
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Navigation */}
      <nav className="bg-white shadow">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16">
            <div className="flex items-center">
              <button
                onClick={() => router.push("/dashboard")}
                className="text-indigo-600 hover:text-indigo-800 font-medium mr-4"
              >
                ← 대시보드
              </button>
              <h1 className="text-xl font-semibold text-gray-900">
                {site.name} 설정
              </h1>
            </div>
            <div className="flex items-center space-x-4">
              <span className="text-sm text-gray-700">
                {session.user?.email}
              </span>
            </div>
          </div>
        </div>
      </nav>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto py-6 sm:px-6 lg:px-8">
        <div className="px-4 py-6 sm:px-0">
          <SiteSettingsTabs site={site} onSiteUpdate={setSite} />
        </div>
      </main>
    </div>
  )
}