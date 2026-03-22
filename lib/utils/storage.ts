/**
 * Safe localStorage utilities with error handling
 */

export interface WalletData {
  address: string
  userId: string
}

/**
 * Safely get wallet data from localStorage
 */
export function getWalletData(): WalletData | null {
  if (typeof window === 'undefined') {
    return null
  }

  try {
    const walletStr = localStorage.getItem('kabbalah_wallet')
    const userId = localStorage.getItem('kabbalah_user_id')

    if (!walletStr || !userId) {
      console.log('[Storage] Missing wallet or userId')
      return null
    }

    // Try to parse as JSON first
    let address: string
    try {
      const parsed = JSON.parse(walletStr)
      address = parsed.address || parsed
    } catch {
      // If not JSON, treat as plain string
      address = walletStr
    }

    // Validate address format
    if (!address || !address.startsWith('0x') || address.length !== 42) {
      console.error('[Storage] Invalid wallet address format:', address)
      return null
    }

    return {
      address: address.toLowerCase(),
      userId
    }
  } catch (error) {
    console.error('[Storage] Error reading wallet data:', error)
    return null
  }
}

/**
 * Safely set wallet data in localStorage
 */
export function setWalletData(address: string, userId: string): void {
  if (typeof window === 'undefined') {
    return
  }

  try {
    localStorage.setItem('kabbalah_wallet', JSON.stringify({ address }))
    localStorage.setItem('kabbalah_user_id', userId)
  } catch (error) {
    console.error('[Storage] Error saving wallet data:', error)
  }
}

/**
 * Clear wallet data from localStorage
 */
export function clearWalletData(): void {
  if (typeof window === 'undefined') {
    return
  }

  try {
    localStorage.removeItem('kabbalah_wallet')
    localStorage.removeItem('kabbalah_user_id')
  } catch (error) {
    console.error('[Storage] Error clearing wallet data:', error)
  }
}

/**
 * Check if user is authenticated
 */
export function isAuthenticated(): boolean {
  return getWalletData() !== null
}
