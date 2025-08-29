"use client"

import { ReactNode } from "react"

interface ChatContainerProps {
  children: ReactNode
  className?: string
}

export function ChatContainer({ children, className = "" }: ChatContainerProps) {
  return (
    <div className={`flex flex-col h-full max-w-4xl mx-auto bg-white rounded-lg shadow-sm border border-gray-200 ${className}`}>
      {/* Chat Header */}
      <div className="flex items-center justify-between p-4 border-b border-gray-200 bg-gray-50 rounded-t-lg">
        <div className="flex items-center space-x-3">
          <div className="w-8 h-8 bg-indigo-600 rounded-full flex items-center justify-center">
            <span className="text-white text-sm font-medium">Q</span>
          </div>
          <div>
            <h3 className="text-sm font-medium text-gray-900">q.shop AI</h3>
            <p className="text-xs text-gray-500">쇼핑몰 생성 도우미</p>
          </div>
        </div>
        <div className="flex items-center space-x-1">
          <div className="w-2 h-2 bg-green-400 rounded-full"></div>
          <span className="text-xs text-gray-500">온라인</span>
        </div>
      </div>

      {/* Chat Messages Area */}
      <div className="flex-1 overflow-hidden">
        {children}
      </div>
    </div>
  )
}