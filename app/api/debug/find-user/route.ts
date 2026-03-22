import { NextRequest, NextResponse } from "next/server"
import { createAdminClient } from "@/lib/supabase/admin"

/**
 * Debug endpoint to find user by wallet or referral code
 * GET /api/debug/find-user?wallet=0x...
 * GET /api/debug/find-user?referral=12B22348
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const walletAddress = searchParams.get('wallet')
    const referralCode = searchParams.get('referral')
    
    if (!walletAddress && !referralCode) {
      return NextResponse.json({
        success: false,
        error: "Wallet address or referral code required. Use ?wallet=0x... or ?referral=CODE"
      }, { status: 400 })
    }
    
    const supabase = createAdminClient()
    
    let query = supabase.from("users").select("*")
    
    if (walletAddress) {
      query = query.eq("wallet_address", walletAddress)
    } else if (referralCode) {
      query = query.eq("referral_code", referralCode.toUpperCase())
    }
    
    const { data: users, error } = await query
    
    if (error) {
      console.error("[Debug] Error finding user:", error)
      return NextResponse.json({
        success: false,
        error: "Database query failed",
        details: error
      }, { status: 500 })
    }
    
    if (!users || users.length === 0) {
      return NextResponse.json({
        success: false,
        message: "No users found",
        searchedFor: walletAddress || referralCode
      })
    }
    
    return NextResponse.json({
      success: true,
      message: `Found ${users.length} user(s)`,
      users: users.map(u => ({
        id: u.id,
        wallet_address: u.wallet_address,
        wallet_number: u.wallet_number,
        referral_code: u.referral_code,
        total_kcode: u.total_kcode,
        twitter_username: u.twitter_username,
        telegram_username: u.telegram_username,
        discord_username: u.discord_username,
        created_at: u.created_at
      }))
    })
    
  } catch (error) {
    console.error("[Debug] Error:", error)
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : "Unknown error"
    }, { status: 500 })
  }
}
