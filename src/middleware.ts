import { withAuth } from "next-auth/middleware"
import { NextResponse } from "next/server"
import { checkRuntimeEnvironment } from "@/lib/startup-validation"

export default withAuth(
  function middleware(req) {
    // Runtime environment validation
    if (!checkRuntimeEnvironment()) {
      console.error('Runtime environment check failed for request:', req.url)
      return NextResponse.json(
        { error: '서버 설정 오류가 발생했습니다' },
        { status: 500 }
      )
    }

    // Add security headers to all responses
    const response = NextResponse.next()
    
    // Security headers
    response.headers.set('X-Content-Type-Options', 'nosniff')
    response.headers.set('X-Frame-Options', 'DENY')
    response.headers.set('X-XSS-Protection', '1; mode=block')
    response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin')
    
    // Additional security for API routes
    if (req.nextUrl.pathname.startsWith('/api/')) {
      response.headers.set('Cache-Control', 'no-store, no-cache, must-revalidate')
      response.headers.set('Pragma', 'no-cache')
    }
    
    return response
  },
  {
    callbacks: {
      authorized: ({ token, req }) => {
        // Enhanced authorization logic
        if (!token) {
          return false
        }
        
        // Additional checks can be added here
        // For example, checking user roles, permissions, etc.
        
        return true
      }
    },
  }
)

// Protect these routes
export const config = {
  matcher: [
    "/dashboard/:path*",
    "/api/generate-site/:path*",
    "/api/sites/:path*",
    "/api/regenerate/:path*"
  ]
}