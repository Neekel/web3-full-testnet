import { NextRequest, NextResponse } from "next/server"
import { createAdminClient } from "@/lib/supabase/admin"
import { verifyWalletSignature, generateChallengeMessage, createSessionToken } from "@/lib/security/wallet-verification"
import { createSecureResponse } from "@/lib/security/secure-middleware"
import { ethereumAddressSchema, signatureSchema } from "@/lib/security/input-validation"
import { calculateWalletNumber } from "@/lib/web3/ethereum"
import { z } from "zod"

// Generate nonce for wallet authentication
export async function GET(request: NextRequest) {
  try {
    console.log("[WalletAuth] GET - Generating nonce")
    
    // Generate a secure nonce
    const nonce = Math.random().toString(36).substring(2, 15) + 
                  Math.random().toString(36).substring(2, 15)
    
    console.log("[WalletAuth] Generated nonce:", nonce.slice(0, 8) + "...")
    
    return createSecureResponse({
      success: true,
      nonce
    })
    
  } catch (error) {
    console.error("[WalletAuth] GET error:", error)
    return createSecureResponse({
      success: false,
      error: "Failed to generate nonce"
    }, 500)
  }
}

// Wallet authentication schema
const walletAuthSchema = z.object({
  walletAddress: ethereumAddressSchema,
  signature: signatureSchema,
  nonce: z.string().min(10).max(50),
  issuedAt: z.string().optional(), // Optional: timestamp from frontend
  message: z.string().optional(), // Optional: the full SIWE message that was signed
  referralCode: z.string().optional()
})

// Authenticate wallet with signature
export async function POST(request: NextRequest) {
  try {
    console.log("[WalletAuth] POST - Wallet authentication")
    
    // Parse and validate request body
    const body = await request.json()
    const { walletAddress, signature, nonce, issuedAt: frontendIssuedAt, message: signedMessage, referralCode } = walletAuthSchema.parse(body)
    
    console.log("[WalletAuth] Authentication request:", {
      wallet: walletAddress.slice(0, 10) + "...",
      hasSignature: !!signature,
      hasNonce: !!nonce,
      hasIssuedAt: !!frontendIssuedAt,
      frontendIssuedAt: frontendIssuedAt,
      hasMessage: !!signedMessage,
      hasReferral: !!referralCode
    })
    
    // Use the message from frontend if provided, otherwise reconstruct it
    let message: string
    
    if (signedMessage) {
      // Use the exact message that was signed on frontend
      message = signedMessage
      console.log("[WalletAuth] Using message from frontend")
    } else {
      // Fallback: reconstruct SIWE message (for backwards compatibility)
      const domain = process.env.NEXT_PUBLIC_APP_URL?.replace('https://', '').replace('http://', '') || 'localhost:3000'
      const origin = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'
      const statement = "Sign in to Kabbalah Code Game"
      const issuedAt = frontendIssuedAt || new Date().toISOString()
      
      message = `${domain} wants you to sign in with your Ethereum account:
${walletAddress}

${statement}

URI: ${origin}
Version: 1
Chain ID: 80002
Nonce: ${nonce}
Issued At: ${issuedAt}`
      
      console.log("[WalletAuth] Reconstructed SIWE message with issuedAt:", issuedAt)
    }
    
    console.log("[WalletAuth] Verifying signature for:", {
      wallet: walletAddress,
      messageLength: message.length,
      signatureLength: signature.length
    })
    console.log("[WalletAuth] Message being verified:")
    console.log(message)
    console.log("[WalletAuth] ===== END MESSAGE =====")
    
    // Verify the signature
    const signatureResult = await verifyWalletSignature(walletAddress, message, signature)
    console.log("[WalletAuth] Signature verification result:", signatureResult)
    
    if (!signatureResult.valid) {
      console.log("[WalletAuth] ❌ Invalid signature:", signatureResult.error)
      console.log("[WalletAuth] Expected wallet:", walletAddress)
      console.log("[WalletAuth] Recovered wallet:", signatureResult.recoveredAddress)
      return createSecureResponse({
        success: false,
        error: signatureResult.error || "Invalid signature"
      }, 401)
    }
    
    console.log("[WalletAuth] ✅ Signature verified successfully!")
    
    // Create Supabase admin client (bypasses RLS)
    const supabase = createAdminClient()
    
    // Check if user already exists
    const { data: existingUser, error: userError } = await supabase
      .from("users")
      .select("*")
      .eq("wallet_address", walletAddress)
      .maybeSingle() // Use maybeSingle to avoid error when no rows
    
    let user = existingUser
    
    if (!existingUser) {
      // User doesn't exist, create new user
      console.log("[WalletAuth] Creating new user for wallet:", walletAddress.slice(0, 10) + "...")
      
      // Calculate wallet number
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
      
      console.log("[WalletAuth] Attempting to insert user with data:", userData)
      
      const { data: newUser, error: createError } = await supabase
        .from("users")
        .insert(userData)
        .select()
        .single()
      
      if (createError) {
        console.error("[WalletAuth] Failed to create user:", createError)
        console.error("[WalletAuth] Error code:", createError.code)
        console.error("[WalletAuth] Error message:", createError.message)
        console.error("[WalletAuth] Error details:", createError.details)
        console.error("[WalletAuth] Error hint:", createError.hint)
        return createSecureResponse({
          success: false,
          error: `Failed to create user account: ${createError.message || createError.code || 'Unknown error'}`
        }, 500)
      }
      
      user = newUser
      console.log("[WalletAuth] ✅ New user created:", user.id)
      
      // ✅ Award signup milestone to referrer
      if (referralCode) {
        try {
          const { checkAndAwardMilestone } = await import('@/lib/referrals/milestones')
          await checkAndAwardMilestone(user.id, 'signup')
          console.log("[WalletAuth] ✅ Signup milestone check triggered")
        } catch (milestoneError) {
          console.error('[WalletAuth] Error awarding signup milestone:', milestoneError)
        }
      }
      
      // Award referral bonus if applicable
      if (referralCode) {
        try {
          const { data: referrer } = await supabase
            .from("users")
            .select("id, wallet_address, total_kcode, tokens_minted")
            .eq("referral_code", referralCode.toUpperCase())
            .single()
          
          if (referrer) {
            // Award referral bonus via smart contract (5 KCODE for new user, 1 KCODE for referrer)
            const { rewardUserWithKcode } = await import("@/lib/web3/backend-contracts")
            
            try {
              // Reward referrer
              await rewardUserWithKcode(referrer.wallet_address, 1, "Referral Bonus")
              
              // Reward new user
              await rewardUserWithKcode(walletAddress, 5, "Welcome Bonus")
              
              console.log("[WalletAuth] ✅ Referral bonus awarded via smart contract")
            } catch (contractError) {
              console.error("[WalletAuth] Smart contract reward failed:", contractError)
              // Continue without failing authentication
            }
          }
        } catch (referralError) {
          console.error("[WalletAuth] Referral bonus error:", referralError)
          // Don't fail the authentication for referral errors
        }
      }
      
    } else {
      console.log("[WalletAuth] ✅ Existing user found:", user.id)
    }
    
    // Create session token
    const sessionToken = createSessionToken(walletAddress)
    
    // Log the authentication event
    try {
      await supabase
        .from('security_audit_log')
        .insert({
          user_id: user.id,
          wallet_address: walletAddress,
          event_type: 'wallet_authentication',
          ip_address: request.headers.get('x-forwarded-for')?.split(',')[0] || 'unknown',
          user_agent: request.headers.get('user-agent') || 'unknown',
          risk_score: 0,
          blocked: false,
          metadata: {
            nonce,
            referralCode,
            signatureVerified: true
          }
        })
    } catch (logError) {
      console.error("[WalletAuth] Failed to log authentication:", logError)
      // Don't fail authentication for logging errors
    }
    
    console.log("[WalletAuth] ✅ Authentication successful")
    
    return createSecureResponse({
      success: true,
      user: {
        id: user.id,
        wallet_address: user.wallet_address,
        wallet_number: user.wallet_number,
        total_kcode: user.total_kcode || 0,
        tokens_minted: user.tokens_minted || 0,
        current_streak: user.current_streak,
        free_spins: user.free_spins,
        twitter_username: user.twitter_username,
        telegram_username: user.telegram_username,
        discord_username: user.discord_username
      },
      session: {
        token: sessionToken,
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString()
      }
    })
    
  } catch (error) {
    console.error("[WalletAuth] POST error:", error)
    
    if (error instanceof z.ZodError) {
      return createSecureResponse({
        success: false,
        error: "Invalid request data: " + error.errors.map(e => e.message).join(", ")
      }, 400)
    }
    
    // Check for Supabase configuration errors
    const errorMessage = error instanceof Error ? error.message : String(error)
    if (errorMessage.includes('supabase') || errorMessage.includes('Invalid URL')) {
      return createSecureResponse({
        success: false,
        error: "Database not configured. Please set up Supabase credentials in .env.local"
      }, 503)
    }
    
    return createSecureResponse({
      success: false,
      error: "Authentication failed"
    }, 500)
  }
}