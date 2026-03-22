import { type NextRequest, NextResponse } from "next/server"
import { cleanupExpiredRateLimits } from "@/lib/anti-abuse/rate-limiter"

/**
 * Cron job to cleanup expired rate limit entries
 * Configure in vercel.json to run every hour
 */
export async function GET(request: NextRequest) {
  try {
    // Verify cron secret (Vercel Cron Jobs send this header)
    const authHeader = request.headers.get('authorization')
    const cronSecret = process.env.CRON_SECRET
    
    if (cronSecret && authHeader !== `Bearer ${cronSecret}`) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    console.log('[Cron] Starting rate limits cleanup...')
    
    await cleanupExpiredRateLimits()
    
    console.log('[Cron] Rate limits cleanup completed')
    
    return NextResponse.json({ 
      success: true,
      message: 'Rate limits cleanup completed',
      timestamp: new Date().toISOString()
    })

  } catch (error) {
    console.error('[Cron] Error cleaning up rate limits:', error)
    return NextResponse.json({ 
      success: false, 
      error: 'Cleanup failed' 
    }, { status: 500 })
  }
}
