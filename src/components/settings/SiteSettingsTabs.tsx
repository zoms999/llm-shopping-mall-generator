"use client"

import { useState } from "react"
import { SiteWithCounts } from "@/types/database"
import { BasicInfoTab } from "./BasicInfoTab"
import { BusinessInfoTab } from "./BusinessInfoTab"
import { AdminTab } from "./AdminTab"
import { AddressTab } from "./AddressTab"

interface SiteSettingsTabsProps {
  site: SiteWithCounts
  onSiteUpdate: (site: SiteWithCounts) => void
}

type TabType = 'basic' | 'business' | 'admin' | 'address'

const tabs = [
  { id: 'basic' as TabType, name: '기본 정보', description: '사이트 이름, 설명, 이미지' },
  { id: 'business' as TabType, name: '사업자 정보', description: '사업자등록번호, 상호명, 주소' },
  { id: 'admin' as TabType, name: '관리자', description: '부관리자 초대 및 권한 관리' },
  { id: 'address' as TabType, name: '주소', description: '출고지 및 반품지 주소 관리' },
]

export function SiteSettingsTabs({ site, onSiteUpdate }: SiteSettingsTabsProps) {
  const [activeTab, setActiveTab] = useState<TabType>('basic')

  const renderTabContent = () => {
    switch (activeTab) {
      case 'basic':
        return <BasicInfoTab site={site} onSiteUpdate={onSiteUpdate} />
      case 'business':
        return <BusinessInfoTab site={site} onSiteUpdate={onSiteUpdate} />
      case 'admin':
        return <AdminTab site={site} onSiteUpdate={onSiteUpdate} />
      case 'address':
        return <AddressTab site={site} onSiteUpdate={onSiteUpdate} />
      default:
        return <BasicInfoTab site={site} onSiteUpdate={onSiteUpdate} />
    }
  }

  return (
    <div className="bg-white shadow rounded-lg">
      {/* Tab Navigation */}
      <div className="border-b border-gray-200">
        <nav className="-mb-px flex space-x-8 px-6" aria-label="Tabs">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`${
                activeTab === tab.id
                  ? 'border-indigo-500 text-indigo-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              } whitespace-nowrap py-4 px-1 border-b-2 font-medium text-sm transition-colors`}
            >
              <div className="flex flex-col items-center">
                <span>{tab.name}</span>
                <span className="text-xs text-gray-400 mt-1">{tab.description}</span>
              </div>
            </button>
          ))}
        </nav>
      </div>

      {/* Tab Content */}
      <div className="p-6">
        {renderTabContent()}
      </div>
    </div>
  )
}