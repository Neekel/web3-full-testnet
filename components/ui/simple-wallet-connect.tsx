"use client"

import { useState } from "react"
import { useAccount, useSignMessage, useDisconnect } from 'wagmi'
import { useRouter } from "next/navigation"

export function SimpleWalletConnect() {
  const { address, isConnected } = useAccount()
  const { signMessageAsync } = useSignMessage()
  const { disconnect } = useDisconnect()
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")

  const handleDirectConnect = async () => {
    try {
      setLoading(true)
      setError("")
      
      console.log("[SimpleConnect] Checking for MetaMask...")
      
      if (!window.ethereum) {
        throw new Error("MetaMask not installed. Please install MetaMask extension.")
      }
      
      console.log("[SimpleConnect] Requesting accounts...")
      const accounts = await window.ethereum.request({ 
        method: 'eth_requestAccounts' 
      }) as string[]
      
      const walletAddress = accounts[0]
      console.log("[SimpleConnect] Connected:", walletAddress)
      
      // Wait for wagmi to pick up the connection
      await new Promise(resolve => setTimeout(resolve, 1000))
      
      // Get nonce
      console.log("[SimpleConnect] Getting nonce...")
      const nonceRes = await fetch("/api/auth/wallet", {
        method: "GET",
        credentials: "include",
      })
      
      if (!nonceRes.ok) {
        throw new Error("Failed to get nonce")
      }
      
      const { nonce } = await nonceRes.json()
      console.log("[SimpleConnect] Nonce:", nonce.slice(0, 8) + "...")
      
      // Create message
      const message = `Welcome to Kabbalah Code Game!

Click "Sign" to authenticate your wallet.

Wallet: ${walletAddress}
Nonce: ${nonce}

This request will not trigger a blockchain transaction or cost any gas fees.`
      
      console.log("[SimpleConnect] Requesting signature...")
      
      // Sign with MetaMask directly
      const signature = await window.ethereum.request({
        method: 'personal_sign',
        params: [message, walletAddress],
      }) as string
      
      console.log("[SimpleConnect] Signature received:", signature.slice(0, 20) + "...")
      
      // Authenticate
      console.log("[SimpleConnect] Authenticating...")
      const authRes = await fetch("/api/auth/wallet", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          walletAddress,
          signature,
          nonce,
        }),
      })
      
      if (!authRes.ok) {
        const errorData = await authRes.json()
        throw new Error(errorData.error || "Authentication failed")
      }
      
      const { user } = await authRes.json()
      console.log("[SimpleConnect] Success! User:", user.id)
      
      // Save to localStorage
      localStorage.setItem("kabbalah_wallet", JSON.stringify({
        address: walletAddress,
        walletNumber: user.wallet_number || 1,
        connectedAt: Date.now()
      }))
      localStorage.setItem("kabbalah_user_id", user.id)
      
      // Redirect to dashboard
      router.push("/dashboard")
      
    } catch (err) {
      console.error("[SimpleConnect] Error:", err)
      setError(err instanceof Error ? err.message : "Connection failed")
    } finally {
      setLoading(false)
    }
  }

  const handleDisconnect = () => {
    disconnect()
    localStorage.removeItem("kabbalah_wallet")
    localStorage.removeItem("kabbalah_user_id")
  }

  if (isConnected && address) {
    return (
      <div className="flex items-center gap-4">
        <span className="text-white/70 text-sm">
          {address.slice(0, 6)}...{address.slice(-4)}
        </span>
        <button
          onClick={handleDisconnect}
          className="px-4 py-2 bg-red-500/20 text-red-400 hover:bg-red-500/30 transition-colors text-sm"
        >
          Disconnect
        </button>
      </div>
    )
  }

  return (
    <div className="space-y-2">
      <button
        onClick={handleDirectConnect}
        disabled={loading}
        className="px-6 py-3 bg-gradient-to-r from-[#FF9500] to-orange-500 hover:from-[#FF9500]/80 hover:to-orange-400 text-black font-bold disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {loading ? "Connecting..." : "Connect MetaMask"}
      </button>
      
      {error && (
        <p className="text-red-400 text-sm">{error}</p>
      )}
    </div>
  )
}
