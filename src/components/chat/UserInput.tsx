"use client"

import { useState, KeyboardEvent } from "react"
import { LoadingSpinner } from "../LoadingSpinner"

interface UserInputProps {
  onSendMessage: (message: string) => void
  placeholder?: string
  disabled?: boolean
  loading?: boolean
  className?: string
}

export function UserInput({ 
  onSendMessage, 
  placeholder = "메시지를 입력하세요...", 
  disabled = false,
  loading = false,
  className = "" 
}: UserInputProps) {
  const [message, setMessage] = useState("")

  const handleSend = () => {
    const trimmedMessage = message.trim()
    if (trimmedMessage && !disabled && !loading) {
      onSendMessage(trimmedMessage)
      setMessage("")
    }
  }

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  return (
    <div className={`border-t border-gray-200 p-4 bg-white rounded-b-lg ${className}`}>
      <div className="flex items-end space-x-3">
        {/* Text Input */}
        <div className="flex-1">
          <textarea
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={placeholder}
            disabled={disabled || loading}
            rows={1}
            className={`w-full px-3 py-2 border border-gray-300 rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 ${
              disabled || loading ? 'bg-gray-50 cursor-not-allowed' : ''
            }`}
            style={{
              minHeight: '40px',
              maxHeight: '120px',
              overflowY: message.length > 100 ? 'auto' : 'hidden'
            }}
          />
        </div>

        {/* Send Button */}
        <button
          onClick={handleSend}
          disabled={!message.trim() || disabled || loading}
          className={`px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 transition-colors duration-200 flex items-center justify-center min-w-[80px] ${
            (!message.trim() || disabled || loading) ? 'opacity-50 cursor-not-allowed hover:bg-indigo-600' : ''
          }`}
        >
          {loading ? (
            <LoadingSpinner size="sm" className="text-white" />
          ) : (
            <>
              <svg 
                className="w-4 h-4 mr-1" 
                fill="none" 
                stroke="currentColor" 
                viewBox="0 0 24 24"
              >
                <path 
                  strokeLinecap="round" 
                  strokeLinejoin="round" 
                  strokeWidth={2} 
                  d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" 
                />
              </svg>
              전송
            </>
          )}
        </button>
      </div>

      {/* Helper Text */}
      <div className="mt-2 text-xs text-gray-500">
        Enter로 전송, Shift+Enter로 줄바꿈
      </div>
    </div>
  )
}