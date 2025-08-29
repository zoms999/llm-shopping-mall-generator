"use client"

import { ReactNode } from "react"

export interface Message {
  id: string
  type: 'ai' | 'user'
  content: string | ReactNode
  timestamp: Date
}

interface ChatMessageProps {
  message: Message
  className?: string
}

export function ChatMessage({ message, className = "" }: ChatMessageProps) {
  const isAI = message.type === 'ai'
  
  return (
    <div className={`flex ${isAI ? 'justify-start' : 'justify-end'} mb-4 ${className}`}>
      <div className={`flex max-w-xs lg:max-w-md ${isAI ? 'flex-row' : 'flex-row-reverse'} items-end space-x-2`}>
        {/* Avatar */}
        <div className={`flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center ${
          isAI ? 'bg-indigo-600 ml-0 mr-2' : 'bg-gray-400 mr-0 ml-2'
        }`}>
          <span className="text-white text-xs font-medium">
            {isAI ? 'Q' : 'U'}
          </span>
        </div>

        {/* Message Bubble */}
        <div className={`px-4 py-2 rounded-lg ${
          isAI 
            ? 'bg-gray-100 text-gray-900 rounded-bl-none' 
            : 'bg-indigo-600 text-white rounded-br-none'
        }`}>
          <div className="text-sm">
            {typeof message.content === 'string' ? (
              <p className="whitespace-pre-wrap">{message.content}</p>
            ) : (
              message.content
            )}
          </div>
          <div className={`text-xs mt-1 ${
            isAI ? 'text-gray-500' : 'text-indigo-200'
          }`}>
            {message.timestamp.toLocaleTimeString('ko-KR', { 
              hour: '2-digit', 
              minute: '2-digit' 
            })}
          </div>
        </div>
      </div>
    </div>
  )
}

interface TypingIndicatorProps {
  className?: string
}

export function TypingIndicator({ className = "" }: TypingIndicatorProps) {
  return (
    <div className={`flex justify-start mb-4 ${className}`}>
      <div className="flex flex-row items-end space-x-2 max-w-xs lg:max-w-md">
        {/* AI Avatar */}
        <div className="flex-shrink-0 w-8 h-8 rounded-full bg-indigo-600 flex items-center justify-center ml-0 mr-2">
          <span className="text-white text-xs font-medium">Q</span>
        </div>

        {/* Typing Bubble */}
        <div className="px-4 py-3 bg-gray-100 rounded-lg rounded-bl-none">
          <div className="flex space-x-1">
            <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce"></div>
            <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0.1s' }}></div>
            <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
          </div>
        </div>
      </div>
    </div>
  )
}