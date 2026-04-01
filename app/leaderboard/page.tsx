"use client"

import { useState, useEffect } from "react"
import { Trophy, Users, Flame, Activity, Crown, Medal, Award } from "lucide-react"
import { formatAddress } from "@/lib/web3/ethereum"

type LeaderboardType = "earners" | "referrals" | "streaks" | "activity"

interface LeaderboardEntry {
  id: string
  wallet_address: string
  total_kcode?: number
  referral_count?: number
  current_streak?: number
  activity_count?: number
  rituals_count?: number
  meditations_count?: number
}

interface LeaderboardData {
  type: LeaderboardType
  data: LeaderboardEntry[]
  totalUsers: number
  userRank: number | null
  userValue: number | null
}

const tabs = [
  { id: "earners" as LeaderboardType, label: "Top Earners", icon: Trophy, color: "#FFD700" },
  { id: "referrals" as LeaderboardType, label: "Top Referrers", icon: Users, color: "#FF9500" },
  { id: "streaks" as LeaderboardType, label: "Longest Streaks", icon: Flame, color: "#FF4500" },
  { id: "activity" as LeaderboardType, label: "Most Active", icon: Activity, color: "#00CED1" },
]

export default function LeaderboardPage() {
  const [activeTab, setActiveTab] = useState<LeaderboardType>("earners")
  const [leaderboardData, setLeaderboardData] = useState<LeaderboardData | null>(null)
  const [loading, setLoading] = useState(true)
  const [userId, setUserId] = useState<string | null>(null)

  useEffect(() => {
    // Get user ID from localStorage
    const storedUserId = localStorage.getItem("userId")
    setUserId(storedUserId)
  }, [])

  useEffect(() => {
    fetchLeaderboard()
  }, [activeTab, userId])

  const fetchLeaderboard = async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams({
        type: activeTab,
        limit: "100"
      })
      
      if (userId) {
        params.append("userId", userId)
      }
      
      const response = await fetch(`/api/leaderboard?${params}`)
      const data = await response.json()
      
      if (data.success) {
        setLeaderboardData(data)
      }
    } catch (error) {
      console.error("Error fetching leaderboard:", error)
    } finally {
      setLoading(false)
    }
  }

  const getRankBadge = (rank: number) => {
    switch (rank) {
      case 1:
        return <Crown className="w-5 h-5 text-yellow-400" />
      case 2:
        return <Medal className="w-5 h-5 text-gray-400" />
      case 3:
        return <Award className="w-5 h-5 text-amber-600" />
      default:
        return null
    }
  }

  const getValue = (entry: LeaderboardEntry) => {
    switch (activeTab) {
      case "earners":
        return `${entry.total_kcode?.toFixed(2) || 0} KCODE`
      case "referrals":
        return `${entry.referral_count || 0} referrals`
      case "streaks":
        return `${entry.current_streak || 0} days`
      case "activity":
        return `${entry.activity_count || 0} activities`
    }
  }

  const getSubValue = (entry: LeaderboardEntry) => {
    if (activeTab === "activity") {
      return `${entry.rituals_count || 0} rituals, ${entry.meditations_count || 0} meditations`
    }
    return null
  }

  return (
    <div className="min-h-screen bg-black text-white">
      {/* Header */}
      <div className="border-b border-[#FF9500]/20 bg-gradient-to-b from-[#FF9500]/10 to-transparent">
        <div className="max-w-6xl mx-auto px-4 py-8">
          <div className="flex items-center gap-3 mb-2">
            <Trophy className="w-8 h-8 text-[#FF9500]" />
            <h1 className="text-3xl md:text-4xl font-bold">Leaderboard</h1>
          </div>
          <p className="text-white/60">Compete with the community and climb the ranks</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="border-b border-[#FF9500]/20 bg-black/50 sticky top-0 z-10">
        <div className="max-w-6xl mx-auto px-4">
          <div className="flex overflow-x-auto no-scrollbar">
            {tabs.map((tab) => {
              const Icon = tab.icon
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center gap-2 px-4 md:px-6 py-4 border-b-2 transition-colors whitespace-nowrap ${
                    activeTab === tab.id
                      ? "border-[#FF9500] text-[#FF9500]"
                      : "border-transparent text-white/50 hover:text-white/80"
                  }`}
                >
                  <Icon className="w-4 h-4" style={{ color: activeTab === tab.id ? tab.color : undefined }} />
                  <span className="text-sm md:text-base font-medium">{tab.label}</span>
                </button>
              )
            })}
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="max-w-6xl mx-auto px-4 py-8">
        {/* User's Rank Card */}
        {leaderboardData?.userRank && (
          <div className="mb-6 p-4 bg-[#FF9500]/10 border border-[#FF9500]/30 rounded">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-sm text-white/60 mb-1">Your Rank</div>
                <div className="text-2xl font-bold text-[#FF9500]">
                  #{leaderboardData.userRank} <span className="text-sm text-white/60">of {leaderboardData.totalUsers}</span>
                </div>
              </div>
              <div className="text-right">
                <div className="text-sm text-white/60 mb-1">Your Score</div>
                <div className="text-xl font-bold">{leaderboardData.userValue}</div>
              </div>
            </div>
          </div>
        )}

        {/* Leaderboard Table */}
        {loading ? (
          <div className="text-center py-12">
            <div className="inline-block h-8 w-8 animate-spin rounded-full border-4 border-solid border-[#FF9500] border-r-transparent"></div>
            <p className="mt-4 text-white/60">Loading leaderboard...</p>
          </div>
        ) : leaderboardData?.data.length === 0 ? (
          <div className="text-center py-12">
            <Trophy className="w-16 h-16 text-white/20 mx-auto mb-4" />
            <p className="text-white/60">No data available yet</p>
          </div>
        ) : (
          <div className="space-y-2">
            {leaderboardData?.data.map((entry, index) => {
              const rank = index + 1
              const isUser = entry.id === userId
              
              return (
                <div
                  key={entry.id}
                  className={`flex items-center gap-4 p-4 rounded transition-colors ${
                    isUser
                      ? "bg-[#FF9500]/20 border border-[#FF9500]/50"
                      : "bg-white/5 hover:bg-white/10"
                  }`}
                >
                  {/* Rank */}
                  <div className="flex items-center justify-center w-12 h-12 rounded-full bg-black/50 border border-[#FF9500]/30">
                    {getRankBadge(rank) || (
                      <span className="text-lg font-bold text-[#FF9500]">#{rank}</span>
                    )}
                  </div>

                  {/* Wallet */}
                  <div className="flex-1 min-w-0">
                    <div className="font-mono text-sm md:text-base">
                      {isUser ? (
                        <span className="text-[#FF9500] font-bold">YOU</span>
                      ) : (
                        formatAddress(entry.wallet_address)
                      )}
                    </div>
                    {getSubValue(entry) && (
                      <div className="text-xs text-white/50 mt-1">{getSubValue(entry)}</div>
                    )}
                  </div>

                  {/* Value */}
                  <div className="text-right">
                    <div className="text-lg md:text-xl font-bold text-[#FF9500]">
                      {getValue(entry)}
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
