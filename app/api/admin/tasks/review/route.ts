import { type NextRequest, NextResponse } from "next/server"
import { createAdminClient } from "@/lib/supabase/admin"
import { calculateLevel } from "@/lib/db/users"
import { rewardUserWithKcode } from "@/lib/web3/backend-contracts"

/**
 * GET /api/admin/tasks/review
 * Get pending manual reviews
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const wallet = searchParams.get("wallet")

    if (!wallet) {
      return NextResponse.json({ success: false, error: "Wallet address required" }, { status: 400 })
    }

    const supabase = createAdminClient()

    // Check if user is admin
    const { data: adminUser } = await supabase
      .from("users")
      .select("is_admin")
      .eq("wallet_address", wallet)
      .single()

    if (!adminUser?.is_admin) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 403 })
    }

    // Get pending reviews using the view
    const { data: reviews, error } = await supabase
      .from("pending_task_reviews")
      .select("*")
      .order("created_at", { ascending: true })

    if (error) {
      console.error("[Admin] Error fetching reviews:", error)
      return NextResponse.json({ success: false, error: "Failed to fetch reviews" }, { status: 500 })
    }

    return NextResponse.json({
      success: true,
      reviews: reviews || []
    })

  } catch (error) {
    console.error("[Admin] Error in GET /api/admin/tasks/review:", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}

/**
 * POST /api/admin/tasks/review
 * Approve or reject a manual review
 */
export async function POST(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const wallet = searchParams.get("wallet")

    if (!wallet) {
      return NextResponse.json({ success: false, error: "Wallet address required" }, { status: 400 })
    }

    const body = await request.json()
    const { reviewId, action, adminNotes } = body

    if (!reviewId || !action || !["approve", "reject"].includes(action)) {
      return NextResponse.json({ 
        success: false, 
        error: "Invalid request. Required: reviewId, action (approve/reject)" 
      }, { status: 400 })
    }

    const supabase = createAdminClient()

    // Check if user is admin
    const { data: adminUser } = await supabase
      .from("users")
      .select("id, is_admin")
      .eq("wallet_address", wallet)
      .single()

    if (!adminUser?.is_admin) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 403 })
    }

    // Get review details
    const { data: review, error: reviewError } = await supabase
      .from("task_manual_review")
      .select("*")
      .eq("id", reviewId)
      .single()

    if (reviewError || !review) {
      return NextResponse.json({ success: false, error: "Review not found" }, { status: 404 })
    }

    if (review.status !== "pending") {
      return NextResponse.json({ success: false, error: "Review already processed" }, { status: 400 })
    }

    // Update review status
    const { error: updateError } = await supabase
      .from("task_manual_review")
      .update({
        status: action === "approve" ? "approved" : "rejected",
        reviewed_by: adminUser.id,
        reviewed_at: new Date().toISOString(),
        admin_notes: adminNotes || null
      })
      .eq("id", reviewId)

    if (updateError) {
      console.error("[Admin] Error updating review:", updateError)
      return NextResponse.json({ success: false, error: "Failed to update review" }, { status: 500 })
    }

    // If approved, reward user
    if (action === "approve") {
      // Get task details
      const { data: task } = await supabase
        .from("tasks")
        .select("id, title, tokens, task_type")
        .eq("id", review.task_id)
        .single()

      if (!task) {
        return NextResponse.json({ success: false, error: "Task not found" }, { status: 404 })
      }

      // Get user details
      const { data: user } = await supabase
        .from("users")
        .select("*")
        .eq("id", review.user_id)
        .single()

      if (!user) {
        return NextResponse.json({ success: false, error: "User not found" }, { status: 404 })
      }

      const kcodeReward = task.tokens || 0

      // Mint tokens on-chain
      let txHash: string | undefined
      try {
        txHash = await rewardUserWithKcode(
          user.wallet_address,
          kcodeReward,
          `Task: ${task.title} (Manual Review)`
        )
        console.log(`[Admin] ✅ Rewarded ${kcodeReward} KCODE to ${user.wallet_address}. TX: ${txHash}`)
      } catch (contractError) {
        console.error("[Admin] Error rewarding KCODE:", contractError)
        return NextResponse.json(
          { success: false, error: "Failed to mint tokens on blockchain" },
          { status: 500 }
        )
      }

      // Update user balance
      const newTotal = user.total_kcode + kcodeReward
      const newLevel = calculateLevel(newTotal)

      await supabase
        .from("users")
        .update({
          total_kcode: newTotal,
          level: newLevel,
          tokens_minted: user.tokens_minted + kcodeReward,
        })
        .eq("id", user.id)

      // Record task completion
      await supabase
        .from("tasks_completion")
        .insert({
          user_id: user.id,
          task_id: review.task_id,
          task_type: task.task_type,
          kcode_earned: kcodeReward,
          tx_hash: txHash,
          task_data: {
            tweetUrl: review.tweet_url,
            evidence: review.evidence,
            manualReview: true,
            reviewedBy: adminUser.id
          }
        })

      // Record KCODE transaction
      await supabase
        .from("kcode_transactions")
        .insert({
          user_id: user.id,
          amount: kcodeReward,
          type: "task_completion",
          description: `Task: ${task.title} (Manual Review)`,
          tx_hash: txHash,
          metadata: {
            task_id: review.task_id,
            task_type: task.task_type,
            manual_review: true,
            review_id: reviewId
          },
        })

      // Record blockchain transaction
      await supabase.from("blockchain_transactions").insert({
        user_id: user.id,
        wallet_address: user.wallet_address,
        transaction_hash: txHash,
        transaction_type: 'reward',
        amount: kcodeReward.toString(),
        status: 'confirmed',
        description: `Task: ${task.title} (Manual Review)`,
        contract_address: process.env.NEXT_PUBLIC_KCODE_TOKEN_ADDRESS,
      })

      // Check KCODE milestones
      try {
        const { checkKcodeMilestones } = await import('@/lib/referrals/milestones')
        await checkKcodeMilestones(user.id, newTotal)
      } catch (milestoneError) {
        console.error('[Admin] Error checking milestones:', milestoneError)
      }

      return NextResponse.json({
        success: true,
        action: "approved",
        message: `Task approved! User rewarded ${kcodeReward} KCODE`,
        txHash
      })
    }

    // If rejected
    return NextResponse.json({
      success: true,
      action: "rejected",
      message: "Task rejected"
    })

  } catch (error) {
    console.error("[Admin] Error in POST /api/admin/tasks/review:", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}
