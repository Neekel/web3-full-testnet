"use client"

import { useState, useEffect, useRef } from "react"
import { useSearchParams, useRouter } from "next/navigation"
import { useAppKit } from '@reown/appkit/react'
import { useAccount, useDisconnect } from 'wagmi'
import { HeroSection } from "./sections/hero-section"
import { ProblemSection } from "./sections/problem-section"
import { SolutionSection } from "./sections/solution-section"
import { JourneySection } from "./sections/journey-section"
import { RoadmapSection } from "./sections/roadmap-section"
import { WaitlistSection } from "./sections/waitlist-section"
import { FaqSection } from "./sections/faq-section"
import { CtaSection } from "./sections/cta-section"
import { Navigation } from "./ui/navigation"
import { WaitlistFormModal } from "./waitlist/waitlist-form-modal"
import { getCsrfToken } from "@/lib/security/csrf-client"

export default function KabbalahLanding() {
  const [isWaitlistModalOpen, setIsWaitlistModalOpen] = useState(false)
  const [showReconnectMessage, setShowReconnectMessage] = useState(false)
  const [isAuthenticating, setIsAuthenticating] = useState(false)
  const hasAuthenticatedRef = useRef(false)
  const searchParams = useSearchParams()
  const referralCode = searchParams.get("ref") || undefined
  const reconnect = searchParams.get("reconnect")
  const router = useRouter()
  
  // Reown AppKit hooks
  const { open } = useAppKit()
  const { address, isConnected } = useAccount()
  const { disconnect } = useDisconnect()
  
  // Check if waitlist mode is enabled
  const isWaitlistEnabled = process.env.NEXT_PUBLIC_WAITLIST_ENABLED === 'true'

  // Check for existing wallet connection and handle reconnect
  useEffect(() => {
    if (reconnect === "true") {
      setShowReconnectMessage(true)
      // Auto-open wallet modal for reconnection
      if (!isWaitlistEnabled) {
        open()
      }
      // Clear the URL parameter
      window.history.replaceState({}, "", "/")
    }
  }, [reconnect, isWaitlistEnabled, open])

  // Handle authentication when wallet connects
  useEffect(() => {
    if (isConnected && address && !isAuthenticating && !hasAuthenticatedRef.current && !isWaitlistEnabled) {
      console.log("[Landing] Wallet connected, starting authentication...")
      handleAuthentication(address)
    }
  }, [isConnected, address, isAuthenticating, isWaitlistEnabled])

  const handleAuthentication = async (walletAddress: string) => {
    if (hasAuthenticatedRef.current) {
      console.log("[Landing] Already authenticated, skipping...")
      return
    }

    try {
      setIsAuthenticating(true)
      hasAuthenticatedRef.current = true
      console.log("[Landing] Authenticating wallet:", walletAddress.slice(0, 10) + "...")
      
      // Get nonce
      const nonceRes = await fetch("/api/auth/wallet", {
        method: "GET",
        credentials: "include",
      })
      
      if (!nonceRes.ok) {
        throw new Error("Failed to get nonce")
      }
      
      const { nonce } = await nonceRes.json()
      console.log("[Landing] Nonce received:", nonce.slice(0, 8) + "...")
      
      // Create SIWE (EIP-4361) message that matches backend expectation
      const domain = window.location.host
      const origin = window.location.origin
      const statement = "Sign in to Kabbalah Code Game"
      const issuedAt = new Date().toISOString()
      
      const message = `${domain} wants you to sign in with your Ethereum account:
${walletAddress}

${statement}

URI: ${origin}
Version: 1
Chain ID: 80002
Nonce: ${nonce}
Issued At: ${issuedAt}`
      
      console.log("[Landing] SIWE message to sign:")
      console.log(message)
      console.log("[Landing] Requesting signature...")
      
      // Request signature directly from wallet provider
      const provider = (window as any).ethereum
      if (!provider) {
        throw new Error("No wallet provider found")
      }
      
      const signature = await provider.request({
        method: 'personal_sign',
        params: [message, walletAddress],
      })
      
      console.log("[Landing] Signature received:", signature.slice(0, 20) + "...")
      
      // Authenticate with backend
      console.log("[Landing] Sending authentication request...")
      console.log("[Landing] Request data:", {
        walletAddress: walletAddress.slice(0, 10) + "...",
        nonce: nonce.slice(0, 8) + "...",
        issuedAt: issuedAt,
        messageLength: message.length,
        hasSignature: !!signature,
        hasReferral: !!referralCode
      })
      
      const csrfToken = getCsrfToken()
      console.log("[Landing] CSRF token:", csrfToken ? csrfToken.slice(0, 10) + "..." : "not found")
      
      const authRes = await fetch("/api/auth/wallet", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(csrfToken && { "x-csrf-token": csrfToken }),
        },
        credentials: "include",
        body: JSON.stringify({
          walletAddress,
          signature,
          nonce,
          message,  // Send the exact message that was signed
          referralCode,
        }),
      })
      
      if (!authRes.ok) {
        const errorData = await authRes.json()
        console.error("[Landing] Authentication failed:", errorData)
        throw new Error(errorData.error || "Authentication failed")
      }
      
      const { user } = await authRes.json()
      console.log("[Landing] ✅ Authentication successful! User:", user.id)
      
      // Save to localStorage
      localStorage.setItem("kabbalah_wallet", JSON.stringify({
        address: walletAddress,
        walletNumber: user.wallet_number || 1,
        connectedAt: Date.now()
      }))
      localStorage.setItem("kabbalah_user_id", user.id)
      
      // Redirect to dashboard
      console.log("[Landing] Redirecting to dashboard...")
      setTimeout(() => {
        router.push("/dashboard")
      }, 500)
      
    } catch (err) {
      console.error("[Landing] Authentication error:", err)
      hasAuthenticatedRef.current = false
      setIsAuthenticating(false)
      
      // Show error to user
      const errorMessage = err instanceof Error ? err.message : "Authentication failed"
      
      if (!errorMessage.includes("User rejected") && !errorMessage.includes("User denied")) {
        alert(`Authentication failed: ${errorMessage}\n\nPlease try again.`)
      }
      
      // Disconnect on error
      disconnect()
    }
  }

  const handleDisconnect = () => {
    disconnect()
    localStorage.removeItem("kabbalah_wallet")
    localStorage.removeItem("kabbalah_user_id")
    hasAuthenticatedRef.current = false
    setIsAuthenticating(false)
  }

  const handleConnectClick = () => {
    if (isWaitlistEnabled) {
      setIsWaitlistModalOpen(true)
    } else {
      hasAuthenticatedRef.current = false
      setIsAuthenticating(false)
      open()
    }
  }

  return (
    <div className="relative min-h-screen bg-black">
      <Navigation
        walletAddress={address || null}
        onConnectClick={handleConnectClick}
        onDisconnect={handleDisconnect}
      />

      {/* Reconnect Message */}
      {showReconnectMessage && (
        <div className="fixed top-20 left-1/2 transform -translate-x-1/2 z-50 bg-[#FF9500] text-black px-6 py-3 rounded-lg shadow-lg border border-[#FF9500]/30">
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 bg-black rounded-full animate-pulse"></div>
            <span className="font-medium">Session expired. Please reconnect your wallet to continue.</span>
          </div>
        </div>
      )}

      {/* Authenticating Message */}
      {isAuthenticating && (
        <div className="fixed top-20 left-1/2 transform -translate-x-1/2 z-50 bg-[#FF9500] text-black px-6 py-3 rounded-lg shadow-lg border border-[#FF9500]/30">
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 bg-black rounded-full animate-pulse"></div>
            <span className="font-medium">Authenticating... Please sign the message in your wallet.</span>
          </div>
        </div>
      )}

      <HeroSection onConnectClick={handleConnectClick} />
      <ProblemSection />
      <SolutionSection />
      <JourneySection />
      {isWaitlistEnabled && (
        <WaitlistSection onJoinClick={() => setIsWaitlistModalOpen(true)} />
      )}
      <RoadmapSection />
      <FaqSection />
      <CtaSection onConnectClick={handleConnectClick} />

      {/* Waitlist Modal (when enabled) */}
      {isWaitlistEnabled && (
        <WaitlistFormModal
          isOpen={isWaitlistModalOpen}
          onClose={() => setIsWaitlistModalOpen(false)}
          referralCode={referralCode}
        />
      )}
    </div>
  )
}
