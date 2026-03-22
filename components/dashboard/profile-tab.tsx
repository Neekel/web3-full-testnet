"use client"

import { formatAddress } from "@/lib/web3/ethereum"
import {
  User,
  Calendar,
  Flame,
  Trophy,
  Sparkles,
  Twitter,
  Send,
  Copy,
  Check,
  ExternalLink,
} from "lucide-react"
import { useState } from "react"
import { TelegramBotConnect } from "./telegram-bot-connect"
import { TwitterVerification } from "./twitter-verification"
import { getCsrfToken } from "@/lib/security/csrf-client"

interface UserData {
  id?: string
  wallet_address: string
  wallet_number: number
  twitter_username: string | null
  telegram_username: string | null
  discord_username: string | null
  level: number
  total_kcode: number  // Changed from total_points
  tokens_minted: number  // New field for on-chain tracking
  current_streak: number
  longest_streak: number
  referral_code: string
  created_at: string
}

interface Transaction {
  id: string
  amount: number
  type: string
  description: string
  tx_hash?: string  // New field for blockchain tracking
  created_at: string
}

interface ProfileTabProps {
  user: UserData
  transactions: Transaction[]
  referralCount: number
  onConnectTwitter?: () => void
  onConnectTelegram?: () => void
  onTelegramConnected?: (username: string) => void
}

export function ProfileTab({
  user,
  transactions,
  referralCount,
  onConnectTwitter,
  onConnectTelegram,
  onTelegramConnected,
}: ProfileTabProps) {
  const [copied, setCopied] = useState(false)
  const [showTelegramConnect, setShowTelegramConnect] = useState(false)
  const [showTwitterConnect, setShowTwitterConnect] = useState(false)

  const copyReferral = () => {
    navigator.clipboard.writeText(`${window.location.origin}?ref=${user.referral_code}`)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const memberSince = new Date(user.created_at).toLocaleDateString("en-US", {
    month: "short",
    year: "numeric",
  })

  return (
    <div className="space-y-6">
      {/* Profile Header - removed progress bar, it's in Tree of Life */}
      <div className="p-6 border border-[#FF9500]/30 bg-[#0a0a0a]">
        <div className="flex items-start gap-6">
          <div className="w-20 h-20 bg-[#FF9500] flex items-center justify-center text-black text-3xl font-bold flex-shrink-0">
            {user.wallet_number}
          </div>
          <div className="flex-1 min-w-0">
            <h2 className="text-2xl font-bold text-white mb-1">Seeker #{user.wallet_number}</h2>
            <p className="text-white/50 font-mono text-sm truncate">{formatAddress(user.wallet_address)}</p>
            <div className="flex flex-wrap gap-4 mt-4 text-sm">
              <div className="flex items-center gap-2 text-white/70">
                <Calendar size={16} className="text-[#FF9500]" />
                <span>Joined {memberSince}</span>
              </div>
              <div className="flex items-center gap-2 text-white/70">
                <User size={16} className="text-[#FF9500]" />
                <span>Level {user.level}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Stats Grid - added streak milestones */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 border border-[#FF9500]/20 bg-[#0a0a0a] text-center">
          <Calendar className="w-6 h-6 text-[#FF9500] mx-auto mb-2" />
          <p className="text-2xl font-bold text-white">
            {transactions.filter(tx => tx.type === 'daily_ritual').length}
          </p>
          <p className="text-white/50 text-xs uppercase">Rituals Done</p>
        </div>
        <div className="p-4 border border-[#FF9500]/20 bg-[#0a0a0a] text-center">
          <Flame className="w-6 h-6 text-[#FF9500] mx-auto mb-2" />
          <p className="text-2xl font-bold text-white">{user.current_streak}</p>
          <p className="text-white/50 text-xs uppercase">Current Streak</p>
          {/* Mini progress to next milestone */}
          <div className="mt-2">
            <div className="h-1 bg-black/50 overflow-hidden">
              <div
                className="h-full bg-[#FF9500]"
                style={{ width: `${Math.min(((user.current_streak % 7) / 7) * 100, 100)}%` }}
              />
            </div>
            <p className="text-white/30 text-[10px] mt-1">{7 - (user.current_streak % 7)} to bonus</p>
          </div>
        </div>
        <div className="p-4 border border-[#FF9500]/20 bg-[#0a0a0a] text-center">
          <Trophy className="w-6 h-6 text-[#FF9500] mx-auto mb-2" />
          <p className="text-2xl font-bold text-white">{user.longest_streak}</p>
          <p className="text-white/50 text-xs uppercase">Best Streak</p>
        </div>
        <div className="p-4 border border-[#FF9500]/20 bg-[#0a0a0a] text-center">
          <User className="w-6 h-6 text-[#FF9500] mx-auto mb-2" />
          <p className="text-2xl font-bold text-white">{referralCount}</p>
          <p className="text-white/50 text-xs uppercase">Referrals</p>
        </div>
      </div>

      {/* Connected Accounts - real connect buttons */}
      <div className="p-6 border border-[#FF9500]/30 bg-[#0a0a0a]">
        <h3 className="text-lg font-bold text-white mb-4">Connected Accounts</h3>
        <div className="space-y-3">
          {/* Twitter */}
          <div className="flex items-center justify-between p-3 bg-black/50 border border-[#FF9500]/10">
            <div className="flex items-center gap-3">
              <Twitter size={20} className={user.twitter_username ? "text-[#1DA1F2]" : "text-white/30"} />
              <span className={user.twitter_username ? "text-white" : "text-white/50"}>
                {user.twitter_username ? `@${user.twitter_username}` : "Twitter"}
              </span>
            </div>
            {user.twitter_username ? (
              <div className="flex items-center gap-2">
                <span className="text-xs text-green-400">+5 KCODE</span>
                <Check size={18} className="text-green-500" />
              </div>
            ) : (
              <button
                onClick={() => setShowTwitterConnect(true)}
                className="px-3 py-1 bg-[#1DA1F2] text-white text-sm font-bold hover:bg-[#1a8cd8] transition-colors flex items-center gap-1"
              >
                Connect Twitter <ExternalLink size={12} />
              </button>
            )}
          </div>

          {/* Telegram */}
          <div className="flex items-center justify-between p-3 bg-black/50 border border-[#FF9500]/10">
            <div className="flex items-center gap-3">
              <Send size={20} className={user.telegram_username ? "text-[#0088cc]" : "text-white/30"} />
              <span className={user.telegram_username ? "text-white" : "text-white/50"}>
                {user.telegram_username ? user.telegram_username : "Telegram"}
              </span>
            </div>
            {user.telegram_username ? (
              <div className="flex items-center gap-2">
                <span className="text-xs text-green-400">+5 KCODE</span>
                <Check size={18} className="text-green-500" />
              </div>
            ) : (
              <button
                onClick={() => setShowTelegramConnect(true)}
                className="px-3 py-1 bg-[#0088cc] text-white text-sm font-bold hover:bg-[#0099dd] transition-colors flex items-center gap-1"
              >
                Connect Telegram <ExternalLink size={12} />
              </button>
            )}
          </div>

          {/* Discord */}
          <div className="flex items-center justify-between p-3 bg-black/50 border border-[#FF9500]/10">
            <div className="flex items-center gap-3">
              {/* Discord logo SVG */}
              <svg 
                width="20" 
                height="20" 
                viewBox="0 0 71 55" 
                fill="none" 
                xmlns="http://www.w3.org/2000/svg"
                className={user.discord_username ? "text-[#5865F2]" : "text-white/30"}
              >
                <g clipPath="url(#clip0)">
                  <path 
                    d="M60.1045 4.8978C55.5792 2.8214 50.7265 1.2916 45.6527 0.41542C45.5603 0.39851 45.468 0.440769 45.4204 0.525289C44.7963 1.6353 44.105 3.0834 43.6209 4.2216C38.1637 3.4046 32.7345 3.4046 27.3892 4.2216C26.905 3.0581 26.1886 1.6353 25.5617 0.525289C25.5141 0.443589 25.4218 0.40133 25.3294 0.41542C20.2584 1.2888 15.4057 2.8186 10.8776 4.8978C10.8384 4.9147 10.8048 4.9429 10.7825 4.9795C1.57795 18.7309 -0.943561 32.1443 0.293408 45.3914C0.299005 45.4562 0.335386 45.5182 0.385761 45.5576C6.45866 50.0174 12.3413 52.7249 18.1147 54.5195C18.2071 54.5477 18.305 54.5139 18.3638 54.4378C19.7295 52.5728 20.9469 50.6063 21.9907 48.5383C22.0523 48.4172 21.9935 48.2735 21.8676 48.2256C19.9366 47.4931 18.0979 46.6 16.3292 45.5858C16.1893 45.5041 16.1781 45.304 16.3068 45.2082C16.679 44.9293 17.0513 44.6391 17.4067 44.3461C17.471 44.2926 17.5606 44.2813 17.6362 44.3151C29.2558 49.6202 41.8354 49.6202 53.3179 44.3151C53.3935 44.2785 53.4831 44.2898 53.5502 44.3433C53.9057 44.6363 54.2779 44.9293 54.6529 45.2082C54.7816 45.304 54.7732 45.5041 54.6333 45.5858C52.8646 46.6197 51.0259 47.4931 49.0921 48.2228C48.9662 48.2707 48.9102 48.4172 48.9718 48.5383C50.038 50.6034 51.2554 52.5699 52.5959 54.435C52.6519 54.5139 52.7526 54.5477 52.845 54.5195C58.6464 52.7249 64.529 50.0174 70.6019 45.5576C70.6551 45.5182 70.6887 45.459 70.6943 45.3942C72.1747 30.0791 68.2147 16.7757 60.1968 4.9823C60.1772 4.9429 60.1437 4.9147 60.1045 4.8978ZM23.7259 37.3253C20.2276 37.3253 17.3451 34.1136 17.3451 30.1693C17.3451 26.225 20.1717 23.0133 23.7259 23.0133C27.308 23.0133 30.1626 26.2532 30.1066 30.1693C30.1066 34.1136 27.28 37.3253 23.7259 37.3253ZM47.3178 37.3253C43.8196 37.3253 40.9371 34.1136 40.9371 30.1693C40.9371 26.225 43.7636 23.0133 47.3178 23.0133C50.9 23.0133 53.7545 26.2532 53.6986 30.1693C53.6986 34.1136 50.9 37.3253 47.3178 37.3253Z" 
                    fill="currentColor"
                  />
                </g>
                <defs>
                  <clipPath id="clip0">
                    <rect width="71" height="55" fill="white"/>
                  </clipPath>
                </defs>
              </svg>
              <span className={user.discord_username ? "text-white" : "text-white/50"}>
                {user.discord_username || "Discord"}
              </span>
            </div>
            {user.discord_username ? (
              <div className="flex items-center gap-2">
                <span className="text-xs text-green-400">+5 KCODE</span>
                <Check size={18} className="text-green-500" />
              </div>
            ) : (
              <button
                onClick={async () => {
                  try {
                    const csrfToken = getCsrfToken()
                    if (!csrfToken) {
                      console.error('[Discord] No CSRF token found - please refresh the page')
                      alert('Session expired. Please refresh the page and try again.')
                      return
                    }
                    
                    console.log('[Discord] Using CSRF token:', csrfToken.slice(0, 10) + '...')
                    
                    const response = await fetch('/api/auth/discord/oauth', {
                      method: 'POST',
                      headers: {
                        'Content-Type': 'application/json',
                        'x-csrf-token': csrfToken,
                      },
                      body: JSON.stringify({ walletAddress: user.wallet_address })
                    })
                    const data = await response.json()
                    if (data.success) {
                      window.location.href = data.authUrl
                    } else {
                      console.error('Discord OAuth error:', data.error)
                      alert(`Discord connection failed: ${data.error}`)
                    }
                  } catch (error) {
                    console.error('Discord OAuth error:', error)
                    alert('Failed to connect Discord. Please try again.')
                  }
                }}
                className="px-3 py-1 bg-[#5865F2] text-white text-sm font-bold hover:bg-[#4752C4] transition-colors flex items-center gap-1"
              >
                Connect Discord <ExternalLink size={12} />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Referral Link */}
      <div className="p-6 border border-[#FF9500]/30 bg-[#0a0a0a]">
        <h3 className="text-lg font-bold text-white mb-4">Your Referral Link</h3>
        <div className="flex gap-2">
          <input
            type="text"
            readOnly
            value={`${typeof window !== "undefined" ? window.location.origin : ""}?ref=${user.referral_code}`}
            className="flex-1 bg-black/50 border border-[#FF9500]/20 px-4 py-3 text-white/70 font-mono text-sm"
          />
          <button
            onClick={copyReferral}
            className="px-4 py-3 bg-[#FF9500] text-black hover:bg-[#FFB340] transition-colors"
          >
            {copied ? <Check size={20} /> : <Copy size={20} />}
          </button>
        </div>
        <p className="text-white/40 text-sm mt-3">
          Earn KCODE when your referrals reach milestones (signup, first ritual, 10/50/100 KCODE, streaks)
        </p>
      </div>

      {/* Transaction History - Hidden to avoid duplication with TokenHistory component */}
      {false && (
      <div className="p-6 border border-[#FF9500]/30 bg-[#0a0a0a]">
        <h3 className="text-lg font-bold text-white mb-4">KCODE History</h3>
        {transactions.length === 0 ? (
          <p className="text-white/50 text-center py-8">No transactions yet</p>
        ) : (
          <div className="space-y-2 max-h-64 overflow-y-auto">
            {transactions.map((tx) => {
              // Convert points to KCODE for display (100 points = 1 KCODE)
              const kcodeAmount = tx.amount / 100
              
              // Smart formatting: integers without decimals, fractions with up to 2 decimals
              let displayAmount: string
              if (kcodeAmount === Math.floor(kcodeAmount)) {
                displayAmount = Math.abs(kcodeAmount).toString()
              } else {
                displayAmount = Math.abs(kcodeAmount).toFixed(2).replace(/\.?0+$/, '')
              }
              
              return (
                <div key={tx.id} className="flex items-center justify-between p-3 bg-black/30 border border-[#FF9500]/10">
                  <div>
                    <p className="text-white text-sm">{tx.description || tx.type}</p>
                    <p className="text-white/40 text-xs">{new Date(tx.created_at).toLocaleDateString()}</p>
                  </div>
                  <span className={`font-bold ${tx.amount >= 0 ? "text-green-400" : "text-red-400"}`}>
                    {tx.amount >= 0 ? "+" : "-"}
                    {displayAmount} KCODE
                  </span>
                </div>
              )
            })}
          </div>
        )}
      </div>
      )}

      {/* Telegram Connect Modal */}
      {showTelegramConnect && (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4">
          <div className="max-w-md w-full">
            <TelegramBotConnect
              walletAddress={user.wallet_address}
              onConnected={(username) => {
                setShowTelegramConnect(false)
                if (onTelegramConnected) {
                  onTelegramConnected(username)
                }
              }}
              onClose={() => setShowTelegramConnect(false)}
            />
          </div>
        </div>
      )}

      {/* Twitter Connect Modal */}
      {showTwitterConnect && (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4">
          <div className="max-w-md w-full">
            <TwitterVerification
              walletAddress={user.wallet_address}
              onVerified={(username, bonusPoints) => {
                setShowTwitterConnect(false)
                // Reload page to show connected account
                window.location.reload()
              }}
            />
            <button
              onClick={() => setShowTwitterConnect(false)}
              className="mt-4 w-full py-2 bg-white/10 hover:bg-white/20 text-white transition-colors"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
