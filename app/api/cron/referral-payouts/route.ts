import { NextRequest, NextResponse } from 'next/server'
import { processBatchReferralPayouts } from '@/lib/referrals/system'

/**
 * Cron job endpoint for processing batch referral payouts
 * Should be called daily/weekly by Vercel Cron or external scheduler
 * 
 * Security: Verify cron secret to prevent unauthorized access
 */
export async function GET(request: NextRequest) {
  try {
    // Verify cron secret
    const authHeader = request.headers.get('authorization')
    const cronSecret = process.env.CRON_SECRET
    
    if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
      console.error('[Cron] Unauthorized access attempt')
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      )
    }

    console.log('[Cron] Starting referral batch payout job...')

    const result = await processBatchReferralPayouts()

    console.log('[Cron] Batch payout complete:', result)

    return NextResponse.json({
      success: result.success,
      processed: result.processed,
      totalKcode: result.totalKcode,
      errors: result.errors,
      timestamp: new Date().toISOString()
    })

  } catch (error) {
    console.error('[Cron] Unexpected error:', error)
    return NextResponse.json(
      { 
        error: 'Internal server error',
        message: error instanceof Error ? error.message : String(error)
      },
      { status: 500 }
    )
  }
}
