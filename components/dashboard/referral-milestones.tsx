"use client"

import React, { useState, useEffect } from "react"
import { Trophy, Users, TrendingUp, CheckCircle, Clock, Sparkles } from "lucide-react"
import { apiCall } from "@/lib/api/authenticated-fetch"

interface MilestoneStats {
  totalEarned: number
  totalPending: number
  totalReferrals: number
  totalMilestones: number
}

interface Milestone {
  id: string
  milestone_type: string
  reward_amount: number
  achieved_at: string
  paid_out: boolean
  referral_level: number
  referred_user: {
    wallet_address: string
    twitter_username: string | null
    total_kcode: number
  }
}

interface ReferralProgress {
  user_id: string
  wallet_address: string
  total_kcode: number
  current_streak: number
  twitter_username: string | null
  telegram_username: string | null
  discord_username: string | null
  milestones_completed: number
  rewards_generated: number
}

const MILESTONE_LABELS: Record<string, string> = {
  'signup': '🎉 Signed Up',
  'first_ritual': '🔮 First Ritual',
  'all_socials': '🌐 All Socials Connected',
  '10_kcode': '💎 Earned 10 KCODE',
  '50_kcode': '💰 Earned 50 KCODE',
  '100_kcode': '🏆 Earned 100 KCODE',
  '7_day_streak': '🔥 7 Day Streak',
  '30_day_streak': '⚡ 30 Day Streak',
}

export function ReferralMilestones() {
  const [stats, setStats] = useState<MilestoneStats | null>(null)
  const [milestones, setMilestones] = useState<Milestone[]>([])
  const [progress, setProgress] = useState<ReferralProgress[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [activeTab, setActiveTab] = useState<'milestones' | 'referrals'>('milestones')

  useEffect(() => {
    loadMilestoneData()
  }, [])

  const loadMilestoneData = async () => {
    try {
      setIsLoading(true)
      const response = await apiCall('/api/referrals/milestones')
      const data = await response.json()

      if (data.success) {
        setStats(data.data.summary)
        setMilestones(data.data.stats.milestones || [])
        setProgress(data.data.progress || [])
      }
    } catch (error) {
      console.error('[ReferralMilestones] Error loading data:', error)
    } finally {
      setIsLoading(false)
    }
  }

  if (isLoading) {
    return (
      <div className="p-6 border border-[#FF9500]/30 bg-[#0a0a0a]">
        <div className="flex items-center justify-center py-8">
          <div className="w-8 h-8 border-2 border-[#FF9500] border-t-transparent rounded-full animate-spin" />
        </div>
      </div>
    )
  }

  if (!stats) {
    return null
  }

  return (
    <div className="p-6 border border-[#FF9500]/30 bg-[#0a0a0a]">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-xl font-bold text-white font-serif">Referral Milestones</h2>
        <Trophy className="w-6 h-6 text-[#FF9500]" />
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <div className="p-4 bg-black/50 border border-[#FF9500]/20">
          <div className="flex items-center gap-2 mb-2">
            <Sparkles className="w-4 h-4 text-[#FF9500]" />
            <span className="text-white/50 text-xs uppercase">Total Earned</span>
          </div>
          <p className="text-2xl font-bold text-[#FF9500] tabular-nums">
            {stats.totalEarned.toFixed(2)}
          </p>
          <p className="text-white/30 text-xs mt-1">KCODE</p>
        </div>

        <div className="p-4 bg-black/50 border border-[#FF9500]/20">
          <div className="flex items-center gap-2 mb-2">
            <Clock className="w-4 h-4 text-yellow-500" />
            <span className="text-white/50 text-xs uppercase">Pending</span>
          </div>
          <p className="text-2xl font-bold text-yellow-500 tabular-nums">
            {stats.totalPending.toFixed(2)}
          </p>
          <p className="text-white/30 text-xs mt-1">KCODE</p>
        </div>

        <div className="p-4 bg-black/50 border border-[#FF9500]/20">
          <div className="flex items-center gap-2 mb-2">
            <Users className="w-4 h-4 text-green-500" />
            <span className="text-white/50 text-xs uppercase">Referrals</span>
          </div>
          <p className="text-2xl font-bold text-green-500 tabular-nums">
            {stats.totalReferrals}
          </p>
          <p className="text-white/30 text-xs mt-1">Active</p>
        </div>

        <div className="p-4 bg-black/50 border border-[#FF9500]/20">
          <div className="flex items-center gap-2 mb-2">
            <TrendingUp className="w-4 h-4 text-blue-500" />
            <span className="text-white/50 text-xs uppercase">Milestones</span>
          </div>
          <p className="text-2xl font-bold text-blue-500 tabular-nums">
            {stats.totalMilestones}
          </p>
          <p className="text-white/30 text-xs mt-1">Achieved</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 mb-4 border-b border-[#FF9500]/10">
        <button
          onClick={() => setActiveTab('milestones')}
          className={`px-4 py-2 text-sm font-medium transition-colors border-b-2 -mb-px ${
            activeTab === 'milestones'
              ? 'text-[#FF9500] border-[#FF9500]'
              : 'text-white/50 border-transparent hover:text-white/70'
          }`}
        >
          Recent Milestones
        </button>
        <button
          onClick={() => setActiveTab('referrals')}
          className={`px-4 py-2 text-sm font-medium transition-colors border-b-2 -mb-px ${
            activeTab === 'referrals'
              ? 'text-[#FF9500] border-[#FF9500]'
              : 'text-white/50 border-transparent hover:text-white/70'
          }`}
        >
          Referral Progress
        </button>
      </div>

      {/* Content */}
      {activeTab === 'milestones' && (
        <div className="space-y-3">
          {milestones.length === 0 ? (
            <p className="text-white/50 text-center py-8">
              No milestones yet. Invite friends to start earning!
            </p>
          ) : (
            milestones.slice(0, 10).map((milestone) => (
              <div
                key={milestone.id}
                className="p-4 bg-black/30 border border-[#FF9500]/10 hover:border-[#FF9500]/30 transition-colors"
              >
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-white font-medium">
                        {MILESTONE_LABELS[milestone.milestone_type] || milestone.milestone_type}
                      </span>
                      <span className="px-2 py-0.5 bg-[#FF9500]/20 text-[#FF9500] text-xs">
                        L{milestone.referral_level}
                      </span>
                    </div>
                    <p className="text-white/50 text-sm">
                      {milestone.referred_user.twitter_username 
                        ? `@${milestone.referred_user.twitter_username}`
                        : milestone.referred_user.wallet_address.slice(0, 10) + '...'}
                      {' • '}
                      {milestone.referred_user.total_kcode.toFixed(1)} KCODE earned
                    </p>
                    <p className="text-white/30 text-xs mt-1">
                      {new Date(milestone.achieved_at).toLocaleDateString()}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-[#FF9500] font-bold">
                      +{milestone.reward_amount}
                    </span>
                    {milestone.paid_out && (
                      <CheckCircle className="w-4 h-4 text-green-500" />
                    )}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {activeTab === 'referrals' && (
        <div className="space-y-3">
          {progress.length === 0 ? (
            <p className="text-white/50 text-center py-8">
              No referrals yet. Share your referral code to get started!
            </p>
          ) : (
            progress.map((referral) => (
              <div
                key={referral.user_id}
                className="p-4 bg-black/30 border border-[#FF9500]/10"
              >
                <div className="flex items-start justify-between mb-2">
                  <div className="flex-1">
                    <p className="text-white font-medium">
                      {referral.twitter_username 
                        ? `@${referral.twitter_username}`
                        : referral.wallet_address.slice(0, 10) + '...'}
                    </p>
                    <div className="flex items-center gap-3 mt-1 text-xs text-white/50">
                      <span>💎 {referral.total_kcode.toFixed(1)} KCODE</span>
                      <span>🔥 {referral.current_streak} days</span>
                      <span>
                        {referral.twitter_username && '🐦'}
                        {referral.telegram_username && '✈️'}
                        {referral.discord_username && '💬'}
                      </span>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-[#FF9500] font-bold">
                      {referral.milestones_completed} / 8
                    </p>
                    <p className="text-white/30 text-xs">milestones</p>
                  </div>
                </div>
                
                {/* Progress Bar */}
                <div className="mt-3">
                  <div className="h-1 bg-black/50 overflow-hidden rounded-full">
                    <div
                      className="h-full bg-[#FF9500]"
                      style={{ width: `${(referral.milestones_completed / 8) * 100}%` }}
                    />
                  </div>
                  <p className="text-white/30 text-xs mt-1">
                    +{referral.rewards_generated.toFixed(2)} KCODE generated
                  </p>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  )
}
