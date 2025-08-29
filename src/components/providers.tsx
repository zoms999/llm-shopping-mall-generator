"use client"

import { SessionProvider } from "next-auth/react"
import { ReactNode } from "react"
import { ErrorBoundary } from "./ErrorBoundary"
import { ToastProvider } from "@/hooks/useToast"

interface ProvidersProps {
  children: ReactNode
}

export function Providers({ children }: ProvidersProps) {
  return (
    <ErrorBoundary>
      <SessionProvider>
        <ToastProvider>
          {children}
        </ToastProvider>
      </SessionProvider>
    </ErrorBoundary>
  )
}