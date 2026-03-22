/**
 * CSRF Protection
 * Zero-cost solution using double-submit cookie pattern
 * Edge Runtime compatible (uses Web Crypto API)
 */

import { NextRequest, NextResponse } from 'next/server'

const CSRF_TOKEN_LENGTH = 32
const CSRF_COOKIE_NAME = 'csrf_token'
const CSRF_HEADER_NAME = 'x-csrf-token'

/**
 * Generate CSRF token (Edge Runtime compatible)
 */
export function generateCsrfToken(): string {
  // Use Web Crypto API (available in Edge Runtime)
  const array = new Uint8Array(CSRF_TOKEN_LENGTH)
  crypto.getRandomValues(array)
  return Array.from(array, byte => byte.toString(16).padStart(2, '0')).join('')
}

/**
 * Set CSRF token in cookie
 */
export function setCsrfCookie(response: NextResponse, token?: string): NextResponse {
  const csrfToken = token || generateCsrfToken()
  
  response.cookies.set(CSRF_COOKIE_NAME, csrfToken, {
    httpOnly: false,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax', // Changed from 'strict' to 'lax' for better compatibility
    path: '/',
    maxAge: 60 * 60 * 24, // 24 hours
  })
  
  return response
}

/**
 * Verify CSRF token (double-submit cookie pattern)
 */
export function verifyCsrfToken(request: NextRequest): boolean {
  // GET, HEAD, OPTIONS are safe methods - no CSRF check needed
  if (['GET', 'HEAD', 'OPTIONS'].includes(request.method)) {
    return true
  }

  const cookieToken = request.cookies.get(CSRF_COOKIE_NAME)?.value
  const headerToken = request.headers.get(CSRF_HEADER_NAME)

  if (!cookieToken || !headerToken) {
    console.log('[CSRF] Missing token:', { hasCookie: !!cookieToken, hasHeader: !!headerToken })
    return false
  }

  // Simple string comparison (constant-time not critical for CSRF)
  const isValid = cookieToken === headerToken
  
  if (!isValid) {
    console.log('[CSRF] Token mismatch:', {
      cookieToken: cookieToken.slice(0, 10) + '...',
      headerToken: headerToken.slice(0, 10) + '...',
      cookieLength: cookieToken.length,
      headerLength: headerToken.length,
      match: isValid
    })
  }
  
  return isValid
}

/**
 * Get CSRF token from request
 */
export function getCsrfToken(request: NextRequest): string | null {
  return request.cookies.get(CSRF_COOKIE_NAME)?.value || null
}

/**
 * CSRF middleware wrapper
 */
export function withCsrfProtection(
  handler: (request: NextRequest) => Promise<NextResponse>
) {
  return async (request: NextRequest): Promise<NextResponse> => {
    // Verify CSRF token for state-changing methods
    if (!verifyCsrfToken(request)) {
      return NextResponse.json(
        { 
          success: false, 
          error: 'CSRF token validation failed. Please refresh the page and try again.' 
        },
        { status: 403 }
      )
    }

    // Call the actual handler
    const response = await handler(request)
    
    // Set/refresh CSRF token in response
    return setCsrfCookie(response)
  }
}
