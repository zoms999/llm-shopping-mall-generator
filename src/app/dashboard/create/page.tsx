"use client"

import { useSession } from "next-auth/react"
import { useRouter } from "next/navigation"
import { useEffect } from "react"
import { ConversationalChat } from "@/components/chat"
import { LoadingSpinner } from "@/components/LoadingSpinner"

export default function CreateSitePage() {
  const { data: session, status } = useSession()
  const router = useRouter()

  useEffect(() => {
    if (status === "loading") return // Still loading
    
    if (!session) {
      router.push("/login")
    }
  }, [session, status, router])

  if (status === "loading") {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="flex flex-col items-center">
          <LoadingSpinner size="lg" />
          <p className="mt-4 text-lg text-gray-600">로딩 중...</p>
        </div>
      </div>
    )
  }

  if (!session) {
    return null // Will redirect to login
  }

  const handleSiteGenerated = (siteId: string, siteSlug: string) => {
    // Navigate to the generated site
    router.push(`/site/${siteSlug}`)
  }

  const handleBackToDashboard = () => {
    router.push('/dashboard')
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <nav className="bg-white shadow">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16">
            <div className="flex items-center space-x-4">
              <button
                onClick={handleBackToDashboard}
                className="inline-flex items-center text-sm text-gray-500 hover:text-gray-700"
              >
                <svg className="w-5 h-5 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                </svg>
                대시보드로 돌아가기
              </button>
              <div className="h-6 border-l border-gray-300"></div>
              <h1 className="text-xl font-semibold text-gray-900">
                새 쇼핑몰 만들기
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
      <main className="max-w-4xl mx-auto py-6 px-4 sm:px-6 lg:px-8">
        <div className="mb-6">
          <h2 className="text-2xl font-bold text-gray-900 mb-2">AI와 함께 쇼핑몰 만들기</h2>
          <p className="text-gray-600">
            q.shop AI가 몇 가지 질문을 통해 맞춤형 쇼핑몰을 생성해드립니다. 
            자연스러운 대화를 통해 원하는 쇼핑몰을 만들어보세요!
          </p>
        </div>

        {/* Chat Interface */}
        <div className="h-[600px]">
          <ConversationalChat
            onSiteGenerated={handleSiteGenerated}
            onGenerationStart={() => {
              // Optional: Show additional UI feedback when generation starts
              console.log('Site generation started')
            }}
          />
        </div>

        {/* Help Section */}
        <div className="mt-8 bg-blue-50 border border-blue-200 rounded-lg p-4">
          <div className="flex">
            <div className="flex-shrink-0">
              <svg className="h-5 w-5 text-blue-400" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
              </svg>
            </div>
            <div className="ml-3">
              <h3 className="text-sm font-medium text-blue-800">
                💡 도움말
              </h3>
              <div className="mt-2 text-sm text-blue-700">
                <ul className="list-disc list-inside space-y-1">
                  <li>구체적인 사이트 설명을 제공할수록 더 좋은 결과를 얻을 수 있습니다</li>
                  <li>브랜드명이 없다면 &quot;없음&quot; 또는 &quot;건너뛰기&quot;라고 입력하세요</li>
                  <li>여러 스타일 키워드를 선택하여 원하는 분위기를 만들어보세요</li>
                  <li>생성 과정은 보통 30-60초 정도 소요됩니다</li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  )
}