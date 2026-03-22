import { type NextRequest, NextResponse } from "next/server"
import { extractTweetId } from "@/lib/twitter/verification"
import { fetchTweetSyndication, verifyTweetContent, verifyTweetAge } from "@/lib/twitter/syndication"
import { createAdminClient } from "@/lib/supabase/admin"
import { isValidTwitterUrl } from "@/lib/anti-abuse/validators"
import { checkRateLimit } from "@/lib/anti-abuse/rate-limiter"
import { distributeReferralRewards } from "@/lib/referrals/system"
import { checkAndAwardAchievements } from "@/lib/achievements/checker"

export async function POST(request: NextRequest) {
  try {
    // ✅ КРИТИЧНО: Берём userId из headers (установлен middleware)
    // Fallback to x-user-id-storage if x-user-id not set
    let userId = request.headers.get('x-user-id') || request.headers.get('x-user-id-storage')
    
    console.log("[Twitter Verify] Request received:", {
      hasUserId: !!userId,
      userId: userId?.slice(0, 8) + "...",
      headers: {
        'x-user-id': request.headers.get('x-user-id'),
        'x-user-id-storage': request.headers.get('x-user-id-storage'),
        'x-wallet-address': request.headers.get('x-wallet-address')?.slice(0, 10) + "..."
      }
    })
    
    if (!userId) {
      console.error("[Twitter Verify] No userId in headers")
      return NextResponse.json(
        { success: false, error: 'Unauthorized' },
        { status: 401 }
      )
    }

    const { tweetUrl } = await request.json()

    // ✅ Валидация входных данных
    if (!tweetUrl) {
      return NextResponse.json(
        { success: false, error: "Tweet URL is required" },
        { status: 400 }
      )
    }

    if (!isValidTwitterUrl(tweetUrl)) {
      return NextResponse.json(
        { success: false, error: "Invalid Twitter/X URL format" },
        { status: 400 }
      )
    }

    // Extract Twitter username and check uniqueness
    const extractedTweetId = extractTweetId(tweetUrl)
    if (extractedTweetId) {
      try {
        const tweetData = await fetchTweetSyndication(extractedTweetId)
        if (tweetData?.user?.screen_name) {
          const supabase = createAdminClient()
          const { data: existingUser } = await supabase
            .from("users")
            .select("id")
            .eq("twitter_username", tweetData.user.screen_name)
            .neq("id", userId)
            .maybeSingle()

          if (existingUser) {
            return NextResponse.json({ 
              success: false, 
              error: "This Twitter account is already linked to another user" 
            }, { status: 400 })
          }
        }
      } catch (err) {
        console.log("[Twitter Verify] Could not check username uniqueness:", err)
      }
    }

    // ✅ Rate limiting по userId
    const rateLimit = await checkRateLimit(userId, "TWITTER_VERIFY")
    if (!rateLimit.allowed) {
      return NextResponse.json(
        {
          success: false,
          error: "Rate limit exceeded",
          retryAfter: Math.ceil(rateLimit.resetIn / 1000),
        },
        {
          status: 429,
          headers: {
            "Retry-After": Math.ceil(rateLimit.resetIn / 1000).toString(),
            "X-RateLimit-Limit": "5",
            "X-RateLimit-Remaining": rateLimit.remaining.toString(),
          },
        }
      )
    }

    console.log("[API] POST /api/twitter/verify", { userId })

    // Extract tweet ID
    const tweetId = extractTweetId(tweetUrl)
    if (!tweetId) {
      return NextResponse.json(
        { success: false, error: "Could not extract tweet ID from URL" },
        { status: 400 }
      )
    }

    const tweet = await fetchTweetSyndication(tweetId)

    if (!tweet) {
      return NextResponse.json(
        { success: false, error: "Could not fetch tweet. Make sure it exists and is public." },
        { status: 400 }
      )
    }

    // ✅ Use admin client to bypass RLS
    const supabase = createAdminClient()
    console.log("[Twitter Verify] ✅ Using admin client to bypass RLS")

    // ✅ Получаем user по userId из auth
    console.log("[Twitter Verify] Looking up user with ID:", userId)
    
    const { data: user, error: userError } = await supabase
      .from("users")
      .select("id, wallet_address, twitter_username, twitter_verified_at, total_points, available_points, total_kcode")
      .eq("id", userId)
      .single()

    if (userError || !user) {
      console.error("[Twitter Verify] User not found:", { 
        userId, 
        error: userError,
        errorCode: userError?.code,
        errorMessage: userError?.message 
      })
      return NextResponse.json(
        { success: false, error: "User not found" },
        { status: 404 }
      )
    }
    
    console.log("[Twitter Verify] User found:", {
      userId: user.id,
      wallet: user.wallet_address?.slice(0, 10) + "...",
      hasTwitter: !!user.twitter_username,
      totalPoints: user.total_points,
      totalKcode: user.total_kcode
    })

    // Проверяем возраст твита (должен быть свежим)
    const ageCheck = verifyTweetAge(tweet.created_at)
    if (!ageCheck.valid) {
      return NextResponse.json(
        { success: false, error: ageCheck.error },
        { status: 400 }
      )
    }

    // Проверяем контент твита И автора
    const contentCheck = verifyTweetContent(
      tweet.text, 
      user.wallet_address,
      tweet.user.screen_name,
      user.twitter_username || undefined // Если уже есть привязанный Twitter, проверяем что это он
    )
    if (!contentCheck.valid) {
      return NextResponse.json(
        { success: false, error: contentCheck.error },
        { status: 400 }
      )
    }

    const username = tweet.user.screen_name.toLowerCase()

    // ✅ Проверяем, что этот твит еще не использовался для верификации
    const { data: existingVerification, error: tweetCheckError } = await supabase
      .from("users")
      .select("wallet_address")
      .eq("twitter_verification_tweet", tweetUrl)
      .maybeSingle()

    if (tweetCheckError) {
      console.error("[API] Error checking tweet reuse:", tweetCheckError)
      return NextResponse.json(
        { success: false, error: "Database error" },
        { status: 500 }
      )
    }

    if (existingVerification) {
      return NextResponse.json(
        { success: false, error: "This tweet has already been used for verification" },
        { status: 400 }
      )
    }

    // ✅ Check if Twitter already linked to another wallet
    const { data: existingTwitterUser, error: checkError } = await supabase
      .from("users")
      .select("wallet_address")
      .eq("twitter_username", username)
      .maybeSingle()

    if (checkError) {
      console.error("[API] Error checking existing Twitter user:", checkError)
      return NextResponse.json(
        { success: false, error: "Database error" },
        { status: 500 }
      )
    }

    if (existingTwitterUser && existingTwitterUser.wallet_address !== user.wallet_address) {
      return NextResponse.json(
        { success: false, error: "This Twitter account is already linked to another wallet" },
        { status: 400 }
      )
    }

    // ✅ Update user with Twitter info
    const { error: updateError } = await supabase
      .from("users")
      .update({
        twitter_username: username,
        twitter_verified_at: new Date().toISOString(),
        twitter_verification_tweet: tweetUrl,
      })
      .eq("id", user.id)

    if (updateError) {
      console.error("[API] Error updating user:", updateError)
      return NextResponse.json(
        { success: false, error: "Failed to save verification" },
        { status: 500 }
      )
    }

    // ✅ Award bonus KCODE for Twitter verification ON-CHAIN
    const bonusKcode = 5 // 5 KCODE for Twitter verification (reduced from 10)
    
    let txHash: string | undefined
    try {
      const { rewardUserWithKcode } = await import('@/lib/web3/backend-contracts')
      txHash = await rewardUserWithKcode(
        user.wallet_address,
        bonusKcode,
        'Twitter Account Connected'
      )
      console.log(`[Twitter Verify] ✅ Rewarded ${bonusKcode} KCODE. TX: ${txHash}`)
    } catch (contractError) {
      console.error('[Twitter Verify] ❌ Error rewarding KCODE on-chain:', contractError)
      return NextResponse.json(
        { success: false, error: "Failed to mint tokens on blockchain" },
        { status: 500 }
      )
    }
    
    // Update user balance in database
    const { error: kcodeUpdateError } = await supabase
      .from("users")
      .update({
        total_kcode: (user.total_kcode || 0) + bonusKcode,
      })
      .eq("id", user.id)

    if (kcodeUpdateError) {
      console.error("[Twitter Verify] Error updating KCODE:", kcodeUpdateError)
      // Не откатываем, так как верификация уже сохранена
    }

    // ✅ Record KCODE transaction
    const { error: kcodeTransactionError } = await supabase.from("kcode_transactions").insert({
      user_id: user.id,
      amount: bonusKcode,
      transaction_type: "reward",
      description: "Twitter account verified",
      transaction_hash: txHash,
    })

    if (kcodeTransactionError) {
      console.error("[Twitter Verify] Error recording KCODE transaction:", kcodeTransactionError)
    }

    // ✅ Record in blockchain_transactions for AllTransactionsHistory component
    const { error: blockchainTxError } = await supabase.from("blockchain_transactions").insert({
      user_id: user.id,
      wallet_address: user.wallet_address,
      transaction_hash: txHash,
      transaction_type: 'reward',
      amount: bonusKcode.toString(),
      status: 'confirmed',
      description: 'Twitter Account Connected',
      contract_address: process.env.NEXT_PUBLIC_KCODE_TOKEN_ADDRESS,
    })

    if (blockchainTxError) {
      console.error("[Twitter Verify] Error recording blockchain transaction:", blockchainTxError)
    }

    // ✅ Распределение реферальных наград
    try {
      await distributeReferralRewards(user.id, bonusKcode, "twitter_verification")
    } catch (error) {
      console.error("[Twitter Verify] Error distributing referral rewards:", error)
      // Не блокируем ответ
    }

    // ✅ Проверка достижений
    try {
      await checkAndAwardAchievements(user.id, "twitter_connect")
    } catch (error) {
      console.error("[Twitter Verify] Error checking achievements:", error)
    }

    // ✅ Check social milestone (all 3 connected)
    try {
      const { checkSocialMilestone } = await import('@/lib/referrals/milestones')
      await checkSocialMilestone(user.id)
    } catch (milestoneError) {
      console.error("[Twitter Verify] Error checking social milestone:", milestoneError)
    }

    console.log("[Twitter Verify] ✅ Twitter verification successful:", {
      username,
      bonusKcode,
      userId: user.id
    })

    return NextResponse.json({
      success: true,
      data: {
        username,
        displayName: tweet.user.name,
        tweetId,
        bonusKcode,
      },
    })
  } catch (error) {
    console.error("[API] Error in POST /api/twitter/verify:", error)
    const errorMessage = error instanceof Error ? error.message : "Verification failed. Please try again."
    return NextResponse.json(
      { success: false, error: errorMessage },
      { status: 500 }
    )
  }
}