import { type NextRequest, NextResponse } from "next/server"
import { createClient } from '@supabase/supabase-js'
import { distributeReferralRewards } from "@/lib/referrals/system"

const APP_URL = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'

// GET - Handle Discord OAuth callback (Production version)
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const code = searchParams.get('code')
    const state = searchParams.get('state')
    const error = searchParams.get('error')

    console.log("[Discord Callback] Processing callback with state:", state?.slice(0, 10) + "...")

    if (error) {
      console.error('[Discord Callback] OAuth error:', error)
      return NextResponse.redirect(`${APP_URL}/dashboard?error=discord_oauth_${error}`)
    }

    if (!code || !state) {
      console.error('[Discord Callback] Missing code or state')
      return NextResponse.redirect(`${APP_URL}/dashboard?error=invalid_discord_callback`)
    }

    // Use service role client for database operations
    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!,
      {
        auth: {
          autoRefreshToken: false,
          persistSession: false
        }
      }
    )

    // Verify OAuth state from database
    const { data: oauthState, error: stateError } = await supabase
      .from("oauth_states")
      .select("*")
      .eq("state", state)
      .eq("platform", "discord")
      .gt("expires_at", new Date().toISOString())
      .single()

    if (stateError || !oauthState) {
      console.error('[Discord Callback] Invalid or expired OAuth state:', stateError?.message)
      return NextResponse.redirect(`${APP_URL}/dashboard?error=invalid_oauth_state`)
    }

    console.log("[Discord Callback] Valid OAuth state found for user:", oauthState.user_id)

    // Exchange code for access token
    const tokenResponse = await fetch('https://discord.com/api/oauth2/token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        client_id: process.env.DISCORD_CLIENT_ID!,
        client_secret: process.env.DISCORD_CLIENT_SECRET!,
        grant_type: 'authorization_code',
        code,
        redirect_uri: `${APP_URL}/api/auth/discord/callback`,
      }),
    })

    if (!tokenResponse.ok) {
      const errorText = await tokenResponse.text()
      console.error('[Discord Callback] Token exchange failed:', errorText)
      return NextResponse.redirect(`${APP_URL}/dashboard?error=discord_token_failed`)
    }

    const tokenData = await tokenResponse.json()

    // Get Discord user info
    const userResponse = await fetch('https://discord.com/api/users/@me', {
      headers: {
        Authorization: `Bearer ${tokenData.access_token}`,
      },
    })

    if (!userResponse.ok) {
      console.error('[Discord Callback] User info fetch failed:', await userResponse.text())
      return NextResponse.redirect(`${APP_URL}/dashboard?error=discord_user_failed`)
    }

    const discordUser = await userResponse.json()
    console.log("[Discord Callback] Got Discord user:", discordUser.username, "ID:", discordUser.id)

    // Get user from database
    const { data: user, error: userError } = await supabase
      .from('users')
      .select('*')
      .eq('id', oauthState.user_id)
      .single()

    if (userError || !user) {
      console.error('[Discord Callback] User not found:', oauthState.user_id)
      return NextResponse.redirect(`${APP_URL}/dashboard?error=user_not_found`)
    }

    // Check if Discord username is already taken by another user
    const { data: existingDiscord } = await supabase
      .from('users')
      .select('id, wallet_address')
      .eq('discord_username', discordUser.username)
      .neq('id', user.id)
      .single()

    if (existingDiscord) {
      console.error('[Discord Callback] Username already linked to another account')
      return NextResponse.redirect(`${APP_URL}/dashboard?error=discord_already_linked`)
    }

    // Check if user already has Discord connected
    if (user.discord_username) {
      console.error('[Discord Callback] User already has Discord connected:', user.discord_username)
      return NextResponse.redirect(`${APP_URL}/dashboard?error=discord_already_connected`)
    }

    // Update user with Discord info
    const { error: updateError } = await supabase
      .from('users')
      .update({
        discord_username: discordUser.username,
        discord_verified_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      })
      .eq('id', user.id)

    if (updateError) {
      console.error('[Discord Callback] Failed to update user:', updateError)
      return NextResponse.redirect(`${APP_URL}/dashboard?error=update_failed`)
    }

    // Award KCODE for Discord connection (5 KCODE) ON-CHAIN
    const kcodeReward = 5 // Reduced from 10
    
    let txHash: string | undefined
    try {
      const { rewardUserWithKcode } = await import('@/lib/web3/backend-contracts')
      txHash = await rewardUserWithKcode(
        user.wallet_address,
        kcodeReward,
        'Discord Account Connected'
      )
      console.log(`[Discord Callback] ✅ Rewarded ${kcodeReward} KCODE. TX: ${txHash}`)
    } catch (contractError) {
      console.error('[Discord Callback] ❌ Error rewarding KCODE on-chain:', contractError)
      return NextResponse.redirect(`${APP_URL}/dashboard?error=blockchain_mint_failed`)
    }
    
    // Update user balance in database
    const { error: kcodeUpdateError } = await supabase
      .from('users')
      .update({
        total_kcode: (user.total_kcode || 0) + kcodeReward,
      })
      .eq('id', user.id)

    if (kcodeUpdateError) {
      console.error('[Discord Callback] Error updating KCODE:', kcodeUpdateError)
    }

    // Record KCODE transaction
    const { error: kcodeTransactionError } = await supabase.from("kcode_transactions").insert({
      user_id: user.id,
      amount: kcodeReward,
      transaction_type: "reward",
      description: "Discord account connected",
      transaction_hash: txHash,
    })

    if (kcodeTransactionError) {
      console.error('[Discord Callback] Error recording KCODE transaction:', kcodeTransactionError)
    }

    // ✅ Record in blockchain_transactions for AllTransactionsHistory component
    const { error: blockchainTxError } = await supabase.from("blockchain_transactions").insert({
      user_id: user.id,
      wallet_address: user.wallet_address,
      transaction_hash: txHash,
      transaction_type: 'reward',
      amount: kcodeReward.toString(),
      status: 'confirmed',
      description: 'Discord Account Connected',
      contract_address: process.env.NEXT_PUBLIC_KCODE_TOKEN_ADDRESS,
    })

    if (blockchainTxError) {
      console.error('[Discord Callback] Error recording blockchain transaction:', blockchainTxError)
    }

    // Distribute referral rewards
    try {
      await distributeReferralRewards(user.id, kcodeReward, "discord_connection")
    } catch (referralError) {
      console.error("[Discord Callback] Referral rewards failed:", referralError)
    }

    // ✅ Check social milestone (all 3 connected)
    try {
      const { checkSocialMilestone } = await import('@/lib/referrals/milestones')
      await checkSocialMilestone(user.id)
    } catch (milestoneError) {
      console.error("[Discord Callback] Error checking social milestone:", milestoneError)
    }

    // Clean up OAuth state
    await supabase
      .from("oauth_states")
      .delete()
      .eq("state", state)

    // Clean up expired OAuth states
    await supabase
      .from("oauth_states")
      .delete()
      .lt("expires_at", new Date().toISOString())

    console.log("[Discord Callback] Successfully connected Discord @" + discordUser.username + " to user:", user.id)

    return NextResponse.redirect(`${APP_URL}/dashboard?success=discord_connected&username=${encodeURIComponent(discordUser.username)}`)

  } catch (error) {
    console.error("[API] Error in Discord callback:", error)
    return NextResponse.redirect(`${APP_URL}/dashboard?error=discord_callback_failed`)
  }
}
