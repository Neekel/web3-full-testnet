/**
 * Milestone-Based Referral System
 * Rewards referrers when their referrals achieve specific milestones
 */

import { createAdminClient } from "@/lib/supabase/admin"
import { rewardUserWithKcode } from "@/lib/web3/backend-contracts"

// Milestone configuration
export const REFERRAL_MILESTONES = {
  L1: [
    { milestone: 'signup', reward: 1, description: 'Referral signed up' },
    { milestone: 'first_ritual', reward: 1, description: 'First daily ritual completed' },
    { milestone: 'all_socials', reward: 1, description: 'All 3 social accounts connected' },
    { milestone: '10_kcode', reward: 0.5, description: 'Earned 10 KCODE' },
    { milestone: '50_kcode', reward: 3, description: 'Earned 50 KCODE' },
    { milestone: '100_kcode', reward: 5, description: 'Earned 100 KCODE' },
    { milestone: '7_day_streak', reward: 0.5, description: '7 day streak achieved' },
    { milestone: '30_day_streak', reward: 5, description: '30 day streak achieved' },
  ],
  L2: [
    { milestone: 'signup', reward: 0.5, description: 'Indirect referral signed up' },
    { milestone: '10_kcode', reward: 0.2, description: 'Earned 10 KCODE' },
    { milestone: '50_kcode', reward: 1, description: 'Earned 50 KCODE' },
    { milestone: '100_kcode', reward: 2, description: 'Earned 100 KCODE' },
  ],
  L3: [
    { milestone: 'signup', reward: 0.25, description: 'Third level referral signed up' },
    { milestone: '50_kcode', reward: 0.5, description: 'Earned 50 KCODE' },
    { milestone: '100_kcode', reward: 1, description: 'Earned 100 KCODE' },
  ]
} as const

export type MilestoneType = 
  | 'signup'
  | 'first_ritual'
  | 'all_socials'
  | '10_kcode'
  | '50_kcode'
  | '100_kcode'
  | '7_day_streak'
  | '30_day_streak'

/**
 * Check and award milestone rewards for a user
 */
export async function checkAndAwardMilestone(
  userId: string,
  milestoneType: MilestoneType
): Promise<void> {
  try {
    const supabase = createAdminClient()

    // Get user's referral info
    const { data: user, error: userError } = await supabase
      .from("users")
      .select("id, wallet_address, referred_by_code")
      .eq("id", userId)
      .single()

    if (userError || !user || !user.referred_by_code) {
      // User wasn't referred by anyone
      return
    }

    console.log(`[Milestones] Checking ${milestoneType} for user ${userId.slice(0, 8)}...`)

    // Find the referrer chain (up to 3 levels)
    let currentReferralCode = user.referred_by_code
    const referrers = []
    
    for (let level = 1; level <= 3; level++) {
      if (!currentReferralCode) break
      
      const { data: referrer, error: referrerError } = await supabase
        .from("users")
        .select("id, wallet_address, referral_code, referred_by_code, total_kcode, tokens_minted")
        .eq("referral_code", currentReferralCode)
        .single()

      if (referrerError || !referrer) {
        console.warn(`[Milestones] Referrer not found for code: ${currentReferralCode}`)
        break
      }

      referrers.push({ ...referrer, level })
      currentReferralCode = referrer.referred_by_code
    }

    // Award milestone to each level
    for (const referrer of referrers) {
      const levelKey = `L${referrer.level}` as 'L1' | 'L2' | 'L3'
      const milestones = REFERRAL_MILESTONES[levelKey]
      
      // Find milestone config
      const milestoneConfig = milestones.find(m => m.milestone === milestoneType)
      if (!milestoneConfig) {
        // This milestone doesn't exist for this level
        continue
      }

      // Check if already awarded
      const { data: existing } = await supabase
        .from("referral_milestones")
        .select("id")
        .eq("referrer_id", referrer.id)
        .eq("referred_user_id", user.id)
        .eq("milestone_type", milestoneType)
        .maybeSingle()

      if (existing) {
        console.log(`[Milestones] Already awarded ${milestoneType} to L${referrer.level} referrer`)
        continue
      }

      const rewardAmount = milestoneConfig.reward

      // ✅ MINT TOKENS ON-CHAIN
      let txHash: string | undefined
      try {
        txHash = await rewardUserWithKcode(
          referrer.wallet_address,
          rewardAmount,
          `L${referrer.level} Milestone: ${milestoneConfig.description}`
        )
        console.log(`[Milestones] ✅ L${referrer.level} milestone reward: ${rewardAmount} KCODE to ${referrer.wallet_address.slice(0, 10)}... TX: ${txHash}`)
      } catch (contractError) {
        console.error(`[Milestones] Error minting for ${referrer.id}:`, contractError)
        continue
      }

      // Update referrer's total_kcode
      const newTotal = referrer.total_kcode + rewardAmount
      const { error: updateError } = await supabase
        .from("users")
        .update({
          total_kcode: newTotal,
          tokens_minted: referrer.tokens_minted + rewardAmount,
        })
        .eq("id", referrer.id)

      if (updateError) {
        console.error(`[Milestones] Failed to update referrer ${referrer.id}:`, updateError)
      }

      // Record milestone achievement
      const { error: milestoneError } = await supabase
        .from("referral_milestones")
        .insert({
          referrer_id: referrer.id,
          referred_user_id: user.id,
          referral_level: referrer.level,
          milestone_type: milestoneType,
          reward_amount: rewardAmount,
          paid_out: true,
          paid_at: new Date().toISOString(),
          transaction_hash: txHash,
        })

      if (milestoneError) {
        console.error(`[Milestones] Failed to record milestone:`, milestoneError)
      }

      // Log the transaction
      await supabase
        .from("kcode_transactions")
        .insert({
          user_id: referrer.id,
          amount: rewardAmount,
          type: "referral_milestone",
          description: `L${referrer.level} Milestone: ${milestoneConfig.description}`,
          tx_hash: txHash,
          metadata: {
            referred_user_id: userId,
            referred_user_wallet: user.wallet_address,
            milestone_type: milestoneType,
            level: referrer.level,
          }
        })

      // Record in blockchain_transactions
      await supabase
        .from("blockchain_transactions")
        .insert({
          user_id: referrer.id,
          wallet_address: referrer.wallet_address,
          transaction_hash: txHash,
          transaction_type: 'reward',
          amount: rewardAmount.toString(),
          status: 'confirmed',
          description: `L${referrer.level} Milestone: ${milestoneConfig.description}`,
          contract_address: process.env.NEXT_PUBLIC_KCODE_TOKEN_ADDRESS,
        })
    }

  } catch (error) {
    console.error("[Milestones] Error checking milestone:", error)
  }
}

/**
 * Check KCODE milestones (10, 50, 100)
 */
export async function checkKcodeMilestones(
  userId: string,
  newTotalKcode: number
): Promise<void> {
  const milestones: MilestoneType[] = []
  
  if (newTotalKcode >= 10) milestones.push('10_kcode')
  if (newTotalKcode >= 50) milestones.push('50_kcode')
  if (newTotalKcode >= 100) milestones.push('100_kcode')
  
  for (const milestone of milestones) {
    await checkAndAwardMilestone(userId, milestone)
  }
}

/**
 * Check streak milestones (7, 30 days)
 */
export async function checkStreakMilestones(
  userId: string,
  currentStreak: number
): Promise<void> {
  if (currentStreak >= 7) {
    await checkAndAwardMilestone(userId, '7_day_streak')
  }
  if (currentStreak >= 30) {
    await checkAndAwardMilestone(userId, '30_day_streak')
  }
}

/**
 * Check social connection milestone (all 3 connected)
 */
export async function checkSocialMilestone(userId: string): Promise<void> {
  try {
    const supabase = createAdminClient()
    
    const { data: user } = await supabase
      .from("users")
      .select("twitter_username, telegram_username, discord_username")
      .eq("id", userId)
      .single()
    
    if (user?.twitter_username && user?.telegram_username && user?.discord_username) {
      await checkAndAwardMilestone(userId, 'all_socials')
    }
  } catch (error) {
    console.error("[Milestones] Error checking social milestone:", error)
  }
}

/**
 * Get referral milestone stats for a user
 */
export async function getReferralMilestoneStats(userId: string) {
  try {
    const supabase = createAdminClient()

    // Get milestone stats
    const { data: stats } = await supabase
      .from("referral_milestone_stats")
      .select("*")
      .eq("referrer_id", userId)

    // Get detailed milestones
    const { data: milestones } = await supabase
      .from("referral_milestones")
      .select(`
        *,
        referred_user:users!referral_milestones_referred_user_id_fkey(
          wallet_address,
          twitter_username,
          total_kcode
        )
      `)
      .eq("referrer_id", userId)
      .order("achieved_at", { ascending: false })

    return {
      stats: stats || [],
      milestones: milestones || [],
      totalEarned: stats?.reduce((sum, s) => sum + Number(s.total_earned), 0) || 0,
      totalPending: stats?.reduce((sum, s) => sum + Number(s.pending_amount), 0) || 0,
    }
  } catch (error) {
    console.error("[Milestones] Error getting stats:", error)
    return {
      stats: [],
      milestones: [],
      totalEarned: 0,
      totalPending: 0,
    }
  }
}

/**
 * Get referral progress for referred users
 */
export async function getReferralProgress(referralCode: string) {
  try {
    const supabase = createAdminClient()

    const { data: referrals } = await supabase
      .from("referral_progress")
      .select("*")
      .eq("referred_by_code", referralCode)
      .order("created_at", { ascending: false })

    return referrals || []
  } catch (error) {
    console.error("[Milestones] Error getting referral progress:", error)
    return []
  }
}
