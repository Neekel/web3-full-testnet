/**
 * CSRF Client Utilities
 * Helper functions for handling CSRF tokens on the client side
 */

/**
 * Get CSRF token from cookie
 */
export function getCsrfToken(): string | null {
  if (typeof document === 'undefined') return null
  
  const cookies = document.cookie.split(';')
  const csrfCookie = cookies.find(cookie => cookie.trim().startsWith('csrf_token='))
  
  if (!csrfCookie) return null
  
  return csrfCookie.split('=')[1]
}

/**
 * Create fetch options with CSRF token
 */
export function withCsrfToken(options: RequestInit = {}): RequestInit {
  const csrfToken = getCsrfToken()
  
  if (!csrfToken) {
    console.warn('[CSRF] No CSRF token found in cookies')
    return options
  }
  
  return {
    ...options,
    headers: {
      ...options.headers,
      'x-csrf-token': csrfToken,
    },
  }
}

/**
 * Fetch with automatic CSRF token
 */
export async function fetchWithCsrf(
  url: string,
  options: RequestInit = {}
): Promise<Response> {
  return fetch(url, withCsrfToken(options))
}
