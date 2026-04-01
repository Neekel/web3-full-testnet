import { NextRequest, NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"

export const dynamic = "force-dynamic"

type LeaderboardType = "earners" | "referrals" | "streaks" | "activity"

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams
    const type = (searchParams.get("type") || "earners") as LeaderboardType
    const limit = parseInt(searchParams.get("limit") || "100")
    const userId = searchParams.get("userId") // Optional: to get user's rank
    
    const supabase = await createClient()
    
    let data: any[] = []
    let userRank: number | null = null
    let userValue: number | null = null
    
    switch (type) {
      case "earners":
        // Top earners by total_kcode
        const { data: earners, error: earnersError } = await supabase
          .from("users")
          .select("id, wallet_address, total_kcode, tokens_minted")
          .order("total_kcode", { ascending: false })
          .limit(limit)
        
        if (earnersError) throw earnersError
        data = earners || []
        
        // Get user's rank if userId provided
        if (userId) {
          const { data: user } = await supabase
            .from("users")
            .select("total_kcode")
            .eq("id", userId)
            .single()
          
          if (user) {
            const { count } = await supabase
              .from("users")
              .select("*", { count: "exact", head: true })
              .gt("total_kcode", user.total_kcode)
            
            userRank = (count || 0) + 1
            userValue = user.total_kcode
          }
        }
        break
        
      case "referrals":
        // Top referrers - count their referrals
        const { data: allUsers, error: usersError } = await supabase
          .from("users")
          .select("id, wallet_address, referral_code, total_kcode")
        
        if (usersError) throw usersError
        
        // Count referrals for each user
        const referralCounts = await Promise.all(
          (allUsers || []).map(async (user) => {
            const { count } = await supabase
              .from("users")
              .select("*", { count: "exact", head: true })
              .eq("referred_by_code", user.referral_code)
            
            return {
              ...user,
              referral_count: count || 0
            }
          })
        )
        
        data = referralCounts
          .filter(u => u.referral_count > 0)
          .sort((a, b) => b.referral_count - a.referral_count)
          .slice(0, limit)
        
        // Get user's rank
        if (userId) {
          const userIndex = referralCounts.findIndex(u => u.id === userId)
          if (userIndex !== -1) {
            userRank = userIndex + 1
            userValue = referralCounts[userIndex].referral_count
          }
        }
        break
        
      case "streaks":
        // Top streaks - current_streak
        const { data: streaks, error: streaksError } = await supabase
          .from("users")
          .select("id, wallet_address, current_streak, total_kcode")
          .order("current_streak", { ascending: false })
          .limit(limit)
        
        if (streaksError) throw streaksError
        data = streaks || []
        
        // Get user's rank
        if (userId) {
          const { data: user } = await supabase
            .from("users")
            .select("current_streak")
            .eq("id", userId)
            .single()
          
          if (user) {
            const { count } = await supabase
              .from("users")
              .select("*", { count: "exact", head: true })
              .gt("current_streak", user.current_streak)
            
            userRank = (count || 0) + 1
            userValue = user.current_streak
          }
        }
        break
        
      case "activity":
        // Top activity - rituals + meditations
        const { data: activities, error: activitiesError } = await supabase
          .from("users")
          .select("id, wallet_address, total_kcode")
        
        if (activitiesError) throw activitiesError
        
        // Count rituals and meditations for each user
        const activityCounts = await Promise.all(
          (activities || []).map(async (user) => {
            const [ritualsResult, meditationsResult] = await Promise.all([
              supabase
                .from("daily_rituals")
                .select("*", { count: "exact", head: true })
                .eq("user_id", user.id),
              supabase
                .from("daily_meditations")
                .select("*", { count: "exact", head: true })
                .eq("user_id", user.id)
            ])
            
            const totalActivity = (ritualsResult.count || 0) + (meditationsResult.count || 0)
            
            return {
              ...user,
              activity_count: totalActivity,
              rituals_count: ritualsResult.count || 0,
              meditations_count: meditationsResult.count || 0
            }
          })
        )
        
        data = activityCounts
          .filter(u => u.activity_count > 0)
          .sort((a, b) => b.activity_count - a.activity_count)
          .slice(0, limit)
        
        // Get user's rank
        if (userId) {
          const userIndex = activityCounts.findIndex(u => u.id === userId)
          if (userIndex !== -1) {
            userRank = userIndex + 1
            userValue = activityCounts[userIndex].activity_count
          }
        }
        break
    }
    
    // Get total users count
    const { count: totalUsers } = await supabase
      .from("users")
      .select("*", { count: "exact", head: true })
    
    return NextResponse.json({
      success: true,
      type,
      data,
      totalUsers: totalUsers || 0,
      userRank,
      userValue
    })
    
  } catch (error) {
    console.error("[API] Error fetching leaderboard:", error)
    return NextResponse.json(
      { success: false, error: "Failed to fetch leaderboard" },
      { status: 500 }
    )
  }
}
