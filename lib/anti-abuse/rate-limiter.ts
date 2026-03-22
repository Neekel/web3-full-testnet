/**
 * Rate limiting utilities for anti-abuse measures
 * Uses Supabase for persistence (zero-cost solution)
 */

import { createAdminClient } from '@/lib/supabase/admin'

interface RateLimitResult {
  allowed: boolean
  remaining: number
  resetIn: number // milliseconds until reset
}

interface RateLimitConfig {
  maxRequests: number
  windowMs: number // time window in milliseconds
}

// Rate limit configurations
const RATE_LIMITS: Record<string, RateLimitConfig> = {
  DAILY_RITUAL: {
    maxRequests: 3, // 3 attempts per day
    windowMs: 24 * 60 * 60 * 1000, // 24 hours
  },
  WHEEL_SPIN: {
    maxRequests: 10, // 10 spins per hour
    windowMs: 60 * 60 * 1000, // 1 hour
  },
  TASK_COMPLETION: {
    maxRequests: 20, // 20 task completions per hour
    windowMs: 60 * 60 * 1000, // 1 hour
  },
  API_GENERAL: {
    maxRequests: 100, // 100 requests per 15 minutes
    windowMs: 15 * 60 * 1000, // 15 minutes
  },
  TWITTER_VERIFY: {
    maxRequests: 5, // 5 verification attempts per hour
    windowMs: 60 * 60 * 1000, // 1 hour
  },
}

/**
 * Check if a request is within rate limits (Supabase-based)
 */
export async function checkRateLimit(identifier: string, type: keyof typeof RATE_LIMITS): Promise<RateLimitResult> {
  const config = RATE_LIMITS[type]
  if (!config) {
    // If no config found, allow the request
    return {
      allowed: true,
      remaining: 999,
      resetIn: 0,
    }
  }

  try {
    const supabase = createAdminClient()
    const now = Date.now()
    const windowStart = now - config.windowMs

    // Get or create rate limit record
    const { data: existing, error: fetchError } = await supabase
      .from('rate_limits')
      .select('*')
      .eq('identifier', identifier)
      .eq('type', type)
      .gte('reset_time', new Date(now).toISOString())
      .maybeSingle()

    if (fetchError && fetchError.code !== 'PGRST116') {
      console.error('[RateLimit] Error fetching:', fetchError)
      // On error, allow request (fail open)
      return { allowed: true, remaining: config.maxRequests, resetIn: config.windowMs }
    }

    // If no existing record or window expired, create new
    if (!existing) {
      const resetTime = new Date(now + config.windowMs)
      
      await supabase
        .from('rate_limits')
        .upsert({
          identifier,
          type,
          count: 1,
          reset_time: resetTime.toISOString(),
          updated_at: new Date().toISOString(),
        }, {
          onConflict: 'identifier,type',
        })

      return {
        allowed: true,
        remaining: config.maxRequests - 1,
        resetIn: config.windowMs,
      }
    }

    // Check if limit exceeded
    if (existing.count >= config.maxRequests) {
      const resetIn = new Date(existing.reset_time).getTime() - now
      return {
        allowed: false,
        remaining: 0,
        resetIn: Math.max(0, resetIn),
      }
    }

    // Increment count
    await supabase
      .from('rate_limits')
      .update({
        count: existing.count + 1,
        updated_at: new Date().toISOString(),
      })
      .eq('identifier', identifier)
      .eq('type', type)

    const resetIn = new Date(existing.reset_time).getTime() - now

    return {
      allowed: true,
      remaining: config.maxRequests - existing.count - 1,
      resetIn: Math.max(0, resetIn),
    }

  } catch (error) {
    console.error('[RateLimit] Unexpected error:', error)
    // On error, allow request (fail open)
    return { allowed: true, remaining: config.maxRequests, resetIn: config.windowMs }
  }
}

/**
 * Reset rate limit for a specific identifier and type
 */
export async function resetRateLimit(identifier: string, type: keyof typeof RATE_LIMITS): Promise<void> {
  try {
    const supabase = createAdminClient()
    await supabase
      .from('rate_limits')
      .delete()
      .eq('identifier', identifier)
      .eq('type', type)
  } catch (error) {
    console.error('[RateLimit] Error resetting:', error)
  }
}

/**
 * Get current rate limit status without incrementing
 */
export async function getRateLimitStatus(identifier: string, type: keyof typeof RATE_LIMITS): Promise<RateLimitResult> {
  const config = RATE_LIMITS[type]
  if (!config) {
    return {
      allowed: true,
      remaining: 999,
      resetIn: 0,
    }
  }

  try {
    const supabase = createAdminClient()
    const now = Date.now()

    const { data: existing } = await supabase
      .from('rate_limits')
      .select('*')
      .eq('identifier', identifier)
      .eq('type', type)
      .gte('reset_time', new Date(now).toISOString())
      .maybeSingle()

    if (!existing) {
      return {
        allowed: true,
        remaining: config.maxRequests,
        resetIn: 0,
      }
    }

    const resetIn = new Date(existing.reset_time).getTime() - now

    return {
      allowed: existing.count < config.maxRequests,
      remaining: Math.max(0, config.maxRequests - existing.count),
      resetIn: Math.max(0, resetIn),
    }

  } catch (error) {
    console.error('[RateLimit] Error getting status:', error)
    return { allowed: true, remaining: config.maxRequests, resetIn: 0 }
  }
}

/**
 * Clean up expired rate limit entries (call via cron)
 */
export async function cleanupExpiredRateLimits(): Promise<void> {
  try {
    const supabase = createAdminClient()
    const now = new Date().toISOString()

    await supabase
      .from('rate_limits')
      .delete()
      .lt('reset_time', now)

  } catch (error) {
    console.error('[RateLimit] Error cleaning up:', error)
  }
}