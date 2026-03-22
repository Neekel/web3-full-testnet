import { NextRequest, NextResponse } from "next/server"
import { createAdminClient } from "@/lib/supabase/admin"

/**
 * Debug endpoint to check user table schema
 * GET /api/debug/check-schema
 */
export async function GET(request: NextRequest) {
  try {
    const supabase = createAdminClient()
    
    // Get one user to see all fields
    const { data: user, error } = await supabase
      .from("users")
      .select("*")
      .limit(1)
      .single()
    
    if (error) {
      return NextResponse.json({
        success: false,
        error: "Failed to query users table",
        details: error
      }, { status: 500 })
    }
    
    if (!user) {
      return NextResponse.json({
        success: false,
        message: "No users in database"
      })
    }
    
    return NextResponse.json({
      success: true,
      message: "User table schema",
      fields: Object.keys(user),
      sampleUser: {
        id: user.id,
        wallet_address: user.wallet_address,
        hasPoints: 'total_points' in user,
        hasKcode: 'total_kcode' in user,
        hasAvailablePoints: 'available_points' in user,
        allFields: Object.keys(user)
      }
    })
    
  } catch (error) {
    console.error("[Debug] Error:", error)
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : "Unknown error"
    }, { status: 500 })
  }
}
