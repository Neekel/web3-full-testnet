import { type NextRequest, NextResponse } from "next/server"
import { createAdminClient } from "@/lib/supabase/admin"
import { calculateLevel } from "@/lib/db/users"
import { rewardUserWithKcode } from "@/lib/web3/backend-contracts"
import { SimplifiedTaskVerification } from "@/lib/tasks/simplified-verification"

/**
 * POST /api/tasks/verify-direct
 * Direct task verification endpoint with real verification
 */
export async function POST(request: NextRequest) {
  try {
    console.log("[API] POST /api/tasks/verify-direct")

    // Get request body
    const body = await request.json()
    const { taskId, taskType, tweetUrl, walletAddress, userId } = body
    
    console.log("[API] Request:", { 
      taskId, 
      taskType, 
      hasWallet: !!walletAddress,
      hasUserId: !!userId,
      hasTweetUrl: !!tweetUrl
    })

    // Validate required fields
    if (!taskId || !walletAddress || !userId) {
      return NextResponse.json({ 
        success: false, 
        error: "Missing required fields: taskId, walletAddress, userId" 
      }, { status: 400 })
    }

    // ✅ Use admin client to bypass RLS
    const supabase = createAdminClient()
    console.log("[Tasks Verify Direct] ✅ Using admin client to bypass RLS")

    // Get user by ID
    const { data: user, error: userError } = await supabase
      .from("users")
      .select("*")
      .eq("id", userId)
      .single()

    if (userError || !user) {
      console.error("[API] User lookup error:", userError)
      return NextResponse.json({ 
        success: false, 
        error: "User not found: " + (userError?.message || "No user data")
      }, { status: 404 })
    }

    // Verify wallet matches
    if (user.wallet_address.toLowerCase() !== walletAddress.toLowerCase()) {
      return NextResponse.json({ 
        success: false, 
        error: "Wallet address mismatch" 
      }, { status: 401 })
    }

    console.log("[API] User verified:", user.id)

    // Get task
    const { data: task, error: taskError } = await supabase
      .from("tasks")
      .select("id, title, tokens, task_type, is_active")
      .eq("id", taskId)
      .single()

    if (taskError || !task) {
      console.error("[API] Task lookup error:", taskError)
      return NextResponse.json({ 
        success: false, 
        error: "Task not found" 
      }, { status: 404 })
    }

    if (!task.is_active) {
      return NextResponse.json({ 
        success: false, 
        error: "Task is not active" 
      }, { status: 400 })
    }

    console.log("[API] Task found:", task.title)

    // ✅ REAL VERIFICATION
    const verificationSystem = new SimplifiedTaskVerification()
    const verificationResult = await verificationSystem.verifyTask({
      taskId,
      taskType: task.task_type,
      userId,
      walletAddress,
      tweetUrl,
      userAgent: request.headers.get('user-agent') || undefined,
      ipAddress: request.headers.get('x-forwarded-for')?.split(',')[0] || undefined,
    })

    console.log("[API] Verification result:", verificationResult)

    // If verification failed, return error
    if (!verificationResult.success) {
      return NextResponse.json({ 
        success: false, 
        error: verificationResult.error || "Verification failed"
      }, { status: 400 })
    }

    // If needs manual review, create review request
    if (verificationResult.needsManualReview) {
      const { error: reviewError } = await supabase
        .from("task_manual_review")
        .insert({
          user_id: userId,
          task_id: taskId,
          task_type: task.task_type,
          tweet_url: tweetUrl,
          evidence: verificationResult.evidence,
          review_reason: verificationResult.reviewReason,
          status: 'pending'
        })

      if (reviewError) {
        console.error("[API] Error creating review request:", reviewError)
      }

      return NextResponse.json({
        success: true,
        needsReview: true,
        message: "Your task has been submitted for manual review. You will receive your reward once approved by an admin."
      })
    }

    const kcodeReward = task.tokens || 0

    if (kcodeReward <= 0) {
      return NextResponse.json({ 
        success: false, 
        error: "Task has no reward" 
      }, { status: 400 })
    }

    console.log("[API] Awarding KCODE:", kcodeReward)

    // ✅ REWARD USER WITH KCODE TOKENS ON-CHAIN!
    let txHash: string | undefined
    try {
      txHash = await rewardUserWithKcode(
        user.wallet_address,
        kcodeReward,
        `Task: ${task.title}`
      )
      console.log(`[API] ✅ Rewarded ${kcodeReward} KCODE to ${user.wallet_address}. TX: ${txHash}`)
    } catch (contractError) {
      console.error("[API] Error rewarding KCODE on-chain:", contractError)
      return NextResponse.json(
        { success: false, error: "Failed to mint tokens on blockchain" },
        { status: 500 }
      )
    }

    // Update user total_kcode and level
    const newTotal = user.total_kcode + kcodeReward
    const newLevel = calculateLevel(newTotal)

    const { error: updateError } = await supabase
      .from("users")
      .update({
        total_kcode: newTotal,
        level: newLevel,
        tokens_minted: user.tokens_minted + kcodeReward,
      })
      .eq("id", user.id)

    if (updateError) {
      console.error("[API] User update error:", updateError)
      // Don't fail - tokens already minted
    }

    // Record task completion
    const { error: completionError } = await supabase
      .from("tasks_completion")
      .insert({
        user_id: user.id,
        task_id: taskId,
        task_type: task.task_type,
        kcode_earned: kcodeReward,
        tx_hash: txHash,
        task_data: {
          tweetUrl,
          evidence: verificationResult.evidence
        }
      })

    if (completionError) {
      console.error("[API] Completion record error:", completionError)
      
      // Rollback user KCODE (tokens already minted on-chain, but we can adjust database)
      await supabase
        .from("users")
        .update({
          total_kcode: user.total_kcode,
          level: user.level,
          tokens_minted: user.tokens_minted,
        })
        .eq("id", user.id)
      
      return NextResponse.json({ 
        success: false, 
        error: "Failed to record task completion" 
      }, { status: 500 })
    }

    // Record KCODE transaction
    const { error: transactionError } = await supabase
      .from("kcode_transactions")
      .insert({
        user_id: user.id,
        amount: kcodeReward,
        type: "task_completion",
        description: `Task: ${task.title}`,
        tx_hash: txHash,
        metadata: {
          task_id: taskId,
          task_type: task.task_type,
          tweet_url: tweetUrl,
          evidence: verificationResult.evidence
        },
      })

    if (transactionError) {
      console.error("[API] Transaction record error:", transactionError)
    }

    // ✅ Record in blockchain_transactions for AllTransactionsHistory component
    // Convert KCODE to wei (multiply by 10^18) for bigint storage
    const amountInWei = BigInt(Math.floor(kcodeReward * 1e18)).toString()
    
    const { error: blockchainTxError } = await supabase.from("blockchain_transactions").insert({
      user_id: user.id,
      wallet_address: user.wallet_address,
      transaction_hash: txHash,
      transaction_type: 'reward',
      amount: amountInWei,
      status: 'confirmed',
      description: `Task: ${task.title}`,
      contract_address: process.env.NEXT_PUBLIC_KCODE_TOKEN_ADDRESS,
    })

    if (blockchainTxError) {
      console.error("[API] Error recording blockchain transaction:", blockchainTxError)
    } else {
      console.log("[API] ✅ Blockchain transaction recorded for AllTransactionsHistory")
    }

    // Check KCODE milestones
    try {
      const { checkKcodeMilestones } = await import('@/lib/referrals/milestones')
      await checkKcodeMilestones(user.id, newTotal)
    } catch (milestoneError) {
      console.error('[API] Error checking milestones:', milestoneError)
    }

    console.log("[API] Success!")

    return NextResponse.json({
      success: true,
      kcode: kcodeReward,
      newTotal,
      newLevel,
      transactionHash: txHash,
      message: `Task completed! You earned ${kcodeReward} KCODE`
    })

  } catch (error) {
    console.error("[API] Unexpected error:", error)
    return NextResponse.json({ 
      success: false, 
      error: "Internal server error: " + (error instanceof Error ? error.message : "Unknown error")
    }, { status: 500 })
  }
}
