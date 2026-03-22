import { NextRequest, NextResponse } from "next/server"
import { createAdminClient } from "@/lib/supabase/admin"
import { calculateWalletNumber } from "@/lib/web3/ethereum"

/**
 * Debug endpoint to test user creation
 * GET /api/debug/test-user-creation?wallet=0x...
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const walletAddress = searchParams.get('wallet')
    
    if (!walletAddress) {
      return NextResponse.json({
        success: false,
        error: "Wallet address required. Use ?wallet=0x..."
      }, { status: 400 })
    }
    
    console.log("[Debug] Testing user creation for:", walletAddress)
    
    // Test admin client
    const supabase = createAdminClient()
    console.log("[Debug] ✅ Admin client created")
    
    // Check if user exists
    const { data: existingUser, error: checkError } = await supabase
      .from("users")
      .select("*")
      .eq("wallet_address", walletAddress)
      .maybeSingle()
    
    if (checkError) {
      console.error("[Debug] Error checking user:", checkError)
      return NextResponse.json({
        success: false,
        error: "Database query failed",
        details: checkError
      }, { status: 500 })
    }
    
    if (existingUser) {
      console.log("[Debug] User already exists:", existingUser.id)
      return NextResponse.json({
        success: true,
        message: "User already exists",
        user: existingUser
      })
    }
    
    // Create test user
    console.log("[Debug] Creating new user...")
    
    const walletNumber = calculateWalletNumber(walletAddress)
    
    const userData = {
      wallet_address: walletAddress,
      wallet_number: walletNumber,
      total_kcode: 0,
      tokens_minted: 0,
      current_streak: 0,
      longest_streak: 0,
      free_spins: 1,
      referral_code: walletAddress.slice(2, 10).toUpperCase()
    }
    
    console.log("[Debug] User data:", userData)
    
    const { data: newUser, error: createError } = await supabase
      .from("users")
      .insert(userData)
      .select()
      .single()
    
    if (createError) {
      console.error("[Debug] Failed to create user:", createError)
      return NextResponse.json({
        success: false,
        error: "User creation failed",
        details: {
          code: createError.code,
          message: createError.message,
          details: createError.details,
          hint: createError.hint
        }
      }, { status: 500 })
    }
    
    console.log("[Debug] ✅ User created:", newUser.id)
    
    return NextResponse.json({
      success: true,
      message: "User created successfully",
      user: newUser
    })
    
  } catch (error) {
    console.error("[Debug] Error:", error)
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : "Unknown error"
    }, { status: 500 })
  }
}
