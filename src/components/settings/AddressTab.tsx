"use client"

import { SiteWithCounts } from "@/types/database"

interface AddressTabProps {
  site: SiteWithCounts
  onSiteUpdate: (site: SiteWithCounts) => void
}

export function AddressTab({ site, onSiteUpdate }: AddressTabProps) {
  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-lg font-medium text-gray-900 mb-2">주소 관리</h3>
        <p className="text-sm text-gray-600 mb-6">
          상품 출고지와 반품지 주소를 관리할 수 있습니다.
        </p>
      </div>

      <div className="bg-yellow-50 border border-yellow-200 rounded-md p-4">
        <div className="flex">
          <div className="flex-shrink-0">
            <svg className="h-5 w-5 text-yellow-400" viewBox="0 0 20 20" fill="currentColor">
              <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
            </svg>
          </div>
          <div className="ml-3">
            <h3 className="text-sm font-medium text-yellow-800">
              개발 중인 기능
            </h3>
            <div className="mt-2 text-sm text-yellow-700">
              <p>주소 관리 기능은 현재 개발 중입니다. 곧 사용할 수 있습니다.</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}