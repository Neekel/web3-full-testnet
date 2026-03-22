"use client"

import { useEffect, useState } from "react"
import { useAppKit } from '@reown/appkit/react'
import { useAccount, useSignMessage } from 'wagmi'
import { useRouter } from "next/navigation"

interface WalletModalProps {
  isOpen: boolean
  onClose: () => void
  onSuccess: (address: string) => void
  referralCode?: string
}

export function WalletModal({ isOpen, onClose, onSuccess, referralCode }: WalletModalProps) {
  const { open } = useAppKit()
  const { address, isConnected } = useAccount()
  const { signMessageAsync } = useSignMessage()
  const router = useRouter()
  const [isAuthenticating, setIsAuthenticating] = useState(false)

  // Auto-open Web3Modal when component mounts
  useEffect(() => {
    if (isOpen && !isConnected) {
      console.log("[WalletModal] Opening Web3Modal...")
      open()
    }
  }, [isOpen, isConnected, open])

  // Handle authentication when wallet connects
  useEffect(() => {
    if (isConnected && address && !isAuthenticating) {
      console.log("[WalletModal] Wallet connected, starting authentication...")
      handleAuthentication(address)
    }
  }, [isConnected, address])

  const handleAuthentication = async (walletAddress: string) => {
    if (isAuthenticating) {
      console.log("[WalletModal] Already authenticating, skipping...")
      return
    }

    try {
      setIsAuthenticating(true)
      console.log("[WalletModal] Authenticating wallet:", walletAddress.slice(0, 10) + "...")
      
      // Get nonce
      const nonceRes = await fetch("/api/auth/wallet", {
        method: "GET",
        credentials: "include",
      })
      
      if (!nonceRes.ok) {
        throw new Error("Failed to get nonce")
      }
      
      const { nonce } = await nonceRes.json()
      console.log("[WalletModal] Nonce received:", nonce.slice(0, 8) + "...")
      
      // Create SIWE message
      const domain = window.location.host
      const origin = window.location.origin
      const statement = "Sign in to Kabbalah Code Game"
      
      const message = `${domain} wants you to sign in with your Ethereum account:
${walletAddress}

${statement}

URI: ${origin}
Version: 1
Chain ID: 80002
Nonce: ${nonce}
Issued At: ${new Date().toISOString()}`
      
      console.log("[WalletModal] Requesting signature...")
      
      // Request signature using Wagmi
      const signature = await signMessageAsync({
        message,
        account: walletAddress as `0x${string}`
      })
      
      console.log("[WalletModal] Signature received:", signature.slice(0, 20) + "...")
      
      // Authenticate with backend
      console.log("[WalletModal] Sending authentication request...")
      const authRes = await fetch("/api/auth/wallet", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify({
          walletAddress,
          signature,
          nonce,
          referralCode,
        }),
      })
      
      if (!authRes.ok) {
        const errorData = await authRes.json()
        console.error("[WalletModal] Authentication failed:", errorData)
        throw new Error(errorData.error || "Authentication failed")
      }
      
      const { user } = await authRes.json()
      console.log("[WalletModal] ✅ Authentication successful! User:", user.id)
      
      // Save to localStorage
      localStorage.setItem("kabbalah_wallet", JSON.stringify({
        address: walletAddress,
        walletNumber: user.wallet_number || 1,
        connectedAt: Date.now()
      }))
      localStorage.setItem("kabbalah_user_id", user.id)
      
      // Notify parent and redirect
      onSuccess(walletAddress)
      
      console.log("[WalletModal] Redirecting to dashboard...")
      setTimeout(() => {
        router.push("/dashboard")
      }, 500)
      
    } catch (err) {
      console.error("[WalletModal] Authentication error:", err)
      setIsAuthenticating(false)
      
      // Show error to user
      const errorMessage = err instanceof Error ? err.message : "Authentication failed"
      alert(`Authentication failed: ${errorMessage}\n\nPlease try again.`)
      
      // Close modal on error
      onClose()
    }
  }

  // This component doesn't render any UI - it just triggers Web3Modal
  return null
}
