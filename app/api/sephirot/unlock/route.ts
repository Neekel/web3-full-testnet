import { NextRequest, NextResponse } from "next/server"
import { createAdminClient } from "@/lib/supabase/admin"
import { createSecureResponse } from "@/lib/security/secure-middleware"

// Sephirot data (must match frontend)
const SEPHIROT_DATA = [
  { id: 1, name: "Malkuth", required_kcode: 0, unlock_cost: 0 },
  { id: 2, name: "Yesod", required_kcode: 100, unlock_cost: 50 },
  { id: 3, name: "Hod", required_kcode: 250, unlock_cost: 100 },
  { id: 4, name: "Netzach", required_kcode: 500, unlock_cost: 150 },
  { id: 5, name: "Tiphareth", required_kcode: 1000, unlock_cost: 250 },
  { id: 6, name: "Geburah", required_kcode: 2000, unlock_cost: 400 },
  { id: 7, name: "Chesed", required_kcode: 3500, unlock_cost: 600 },
  { id: 8, name: "Binah", required_kcode: 5500, unlock_cost: 800 },
  { id: 9, name: "Chokmah", required_kcode: 8000, unlock_cost: 1000 },
  { id: 10, name: "Kether", required_kcode: 12000, unlock_cost: 1500 },
]

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { sephirotId, walletAddress } = body

    if (!sephirotId || !walletAddress) {
      return createSecureResponse({
        success: false,
        error: "Missing required fields"
      }, 400)
    }

    const sephirot = SEPHIROT_DATA.find(s => s.id === sephirotId)
    if (!sephirot) {
      return createSecureResponse({
        success: false,
        error: "Invalid Sephirot ID"
      }, 400)
    }

    const supabase = createAdminClient()

    // Get user data
    const { data: user, error: userError } = await supabase
      .from("users")
      .select("*")
      .eq("wallet_address", walletAddress)
      .single()

    if (userError || !user) {
      return createSecureResponse({
        success: false,
        error: "User not found"
      }, 404)
    }

    // Check if user has enough KCODE
    if (user.total_kcode < sephirot.required_kcode) {
      return createSecureResponse({
        success: false,
        error: `Need ${sephirot.required_kcode} KCODE to unlock (you have ${user.total_kcode})`
      }, 400)
    }

    if (user.total_kcode < sephirot.unlock_cost) {
      return createSecureResponse({
        success: false,
        error: `Need ${sephirot.unlock_cost} KCODE to pay unlock cost`
      }, 400)
    }

    // Check sequential unlocking
    const unlockedSephirot = user.sephirot_unlocked || []
    const expectedNext = unlockedSephirot.length + 1

    if (sephirotId !== expectedNext) {
      return createSecureResponse({
        success: false,
        error: `Must unlock Sephirot in order. Next: ${SEPHIROT_DATA[expectedNext - 1].name}`
      }, 400)
    }

    // Check if already unlocked
    if (unlockedSephirot.includes(sephirotId)) {
      return createSecureResponse({
        success: false,
        error: "Sephirot already unlocked"
      }, 400)
    }

    // Update user: add to unlocked array and deduct KCODE
    const newUnlocked = [...unlockedSephirot, sephirotId]
    const newKcode = user.total_kcode - sephirot.unlock_cost

    const { data: updatedUser, error: updateError } = await supabase
      .from("users")
      .update({
        sephirot_unlocked: newUnlocked,
        total_kcode: newKcode
      })
      .eq("wallet_address", walletAddress)
      .select()
      .single()

    if (updateError) {
      console.error("[SephirotUnlock] Update error:", updateError)
      return createSecureResponse({
        success: false,
        error: "Failed to unlock Sephirot"
      }, 500)
    }

    // Log transaction
    await supabase
      .from("transactions")
      .insert({
        user_id: user.id,
        amount: -sephirot.unlock_cost,
        type: "sephirot_unlock",
        description: `Unlocked ${sephirot.name}`,
        metadata: {
          sephirotId,
          sephirotName: sephirot.name
        }
      })

    // TODO: Mint NFT on blockchain
    // This would call a smart contract function to mint the Sephirot NFT
    // For now, we just track it in the database

    console.log(`[SephirotUnlock] ✅ ${walletAddress.slice(0, 10)}... unlocked ${sephirot.name}`)

    return createSecureResponse({
      success: true,
      data: {
        sephirotId,
        sephirotName: sephirot.name,
        newKcode,
        unlockedSephirot: newUnlocked
      }
    })

  } catch (error) {
    console.error("[SephirotUnlock] Error:", error)
    return createSecureResponse({
      success: false,
      error: "Internal server error"
    }, 500)
  }
}
