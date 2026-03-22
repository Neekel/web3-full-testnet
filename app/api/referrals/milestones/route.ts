import { NextRequest, NextResponse } from 'next/server'
import { getReferralMilestoneStats, getReferralProgress } from '@/lib/referrals/milestones'

/**
 * GET /api/referrals/milestones
 * Get milestone stats and progress for a user
 */
export async function GET(request: NextRequest) {
  try {
    const userId = request.headers.get('x-user-id')
    const walletAddress = request.headers.get('x-wallet-address')
    
    if (!userId || !walletAddress) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized' },
        { status: 401 }
      )
    }

    console.log('[Milestones API] Getting stats for user:', userId.slice(0, 8) + '...')

    // Get milestone stats
    const stats = await getReferralMilestoneStats(userId)

    // Get referral progress
    const { createAdminClient } = await import('@/lib/supabase/admin')
    const supabase = createAdminClient()
    
    const { data: user } = await supabase
      .from('users')
      .select('referral_code')
      .eq('id', userId)
      .single()

    let progress = []
    if (user?.referral_code) {
      progress = await getReferralProgress(user.referral_code)
    }

    return NextResponse.json({
      success: true,
      data: {
        stats,
        progress,
        summary: {
          totalEarned: stats.totalEarned,
          totalPending: stats.totalPending,
          totalReferrals: progress.length,
          totalMilestones: stats.milestones?.length || 0,
        }
      }
    })

  } catch (error) {
    console.error('[Milestones API] Error:', error)
    return NextResponse.json(
      { 
        success: false, 
        error: 'Failed to get milestone stats' 
      },
      { status: 500 }
    )
  }
}
