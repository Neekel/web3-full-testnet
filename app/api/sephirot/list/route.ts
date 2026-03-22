import { NextRequest, NextResponse } from "next/server"
import { createAdminClient } from "@/lib/supabase/admin"
import { createSecureResponse } from "@/lib/security/secure-middleware"

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const walletAddress = searchParams.get("wallet")

    if (!walletAddress) {
      return createSecureResponse({
        success: false,
        error: "Wallet address required"
      }, 400)
    }

    const supabase = createAdminClient()

    // Get user's unlocked sephirot
    const { data: user, error: userError } = await supabase
      .from("users")
      .select("sephirot_unlocked, total_kcode")
      .eq("wallet_address", walletAddress)
      .single()

    if (userError || !user) {
      return createSecureResponse({
        success: false,
        error: "User not found"
      }, 404)
    }

    return createSecureResponse({
      success: true,
      data: {
        unlockedSephirot: user.sephirot_unlocked || [],
        totalKcode: user.total_kcode || 0
      }
    })

  } catch (error) {
    console.error("[SephirotList] Error:", error)
    return createSecureResponse({
      success: false,
      error: "Internal server error"
    }, 500)
  }
}
