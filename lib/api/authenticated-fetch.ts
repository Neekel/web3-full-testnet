/**
 * Authenticated Fetch - NUCLEAR VERSION
 * Гарантированно работающая версия с CSRF защитой
 */

import { getWalletData } from '@/lib/utils/storage'

interface AuthenticatedFetchOptions extends RequestInit {
  walletAddress?: string
  userId?: string
}

/**
 * Get CSRF token from cookie (set by middleware)
 */
function getCsrfTokenFromCookie(): string | null {
  if (typeof document === 'undefined') return null
  
  const cookies = document.cookie.split(';')
  for (const cookie of cookies) {
    const [name, value] = cookie.trim().split('=')
    // Check both csrf_token and csrf-token (middleware uses csrf_token)
    if (name === 'csrf_token' || name === 'csrf-token') {
      return value
    }
  }
  return null
}

export async function authenticatedFetch(
  url: string, 
  options: AuthenticatedFetchOptions = {}
): Promise<Response> {
  const { walletAddress, userId, headers = {}, ...fetchOptions } = options
  
  const authHeaders: Record<string, string> = {
    ...headers as Record<string, string>
  }
  
  if (walletAddress && userId) {
    authHeaders["x-wallet-address"] = walletAddress
    authHeaders["x-user-id-storage"] = userId
  }
  
  // Add CSRF token for state-changing methods
  if (['POST', 'PUT', 'DELETE', 'PATCH'].includes(options.method?.toUpperCase() || 'GET')) {
    // ALWAYS use token from cookie (set by middleware)
    const csrfToken = getCsrfTokenFromCookie()
    
    console.log('[AuthFetch] CSRF token check:', { 
      hasToken: !!csrfToken, 
      tokenLength: csrfToken?.length || 0,
      method: options.method?.toUpperCase(),
      source: 'cookie'
    })
    
    if (csrfToken) {
      authHeaders["x-csrf-token"] = csrfToken
      console.log('[AuthFetch] ✅ Added CSRF token to header:', csrfToken.slice(0, 10) + '...')
    } else {
      console.warn('[AuthFetch] ⚠️ No CSRF token found in cookie - request may fail')
    }
  }
  
  const finalOptions = {
    ...fetchOptions,
    headers: authHeaders,
    credentials: 'include' as RequestCredentials
  }
  
  console.log('[AuthFetch] 🚀 Making request to:', url)
  console.log('[AuthFetch] 📥 Headers:', Object.fromEntries(Object.entries(authHeaders).filter(([k]) => k.startsWith('x-'))))
  
  const response = await fetch(url, finalOptions)
  
  console.log('[AuthFetch] 📨 Response received:', {
    status: response.status,
    ok: response.ok
  })
  
  return response
}

export function getStoredAuthData(): { walletAddress: string; userId: string } | null {
  const walletData = getWalletData()
  
  console.log('[AuthFetch] Getting stored auth data:', {
    hasWalletData: !!walletData,
    address: walletData?.address?.slice(0, 10) + '...' || 'none',
    userId: walletData?.userId?.slice(0, 8) + '...' || 'none'
  })
  
  if (!walletData) {
    console.warn('[AuthFetch] ⚠️ No wallet data in localStorage')
    return null
  }
  
  return {
    walletAddress: walletData.address,
    userId: walletData.userId
  }
}

export async function apiCall(
  url: string,
  options: RequestInit = {}
): Promise<Response> {
  const authData = getStoredAuthData()
  
  if (!authData) {
    console.error("[AuthFetch] No auth data available")
    throw new Error("Authentication required. Please connect your wallet.")
  }
  
  return authenticatedFetch(url, {
    ...options,
    walletAddress: authData.walletAddress,
    userId: authData.userId
  })
}