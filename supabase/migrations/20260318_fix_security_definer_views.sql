-- Fix Security Definer Views
-- Date: 2026-03-18
-- Purpose: Remove SECURITY DEFINER from views causing Supabase linter errors

-- Drop and recreate views without SECURITY DEFINER
-- Explicitly set security_invoker = true to use SECURITY INVOKER

-- Fix referral_milestone_stats
DROP VIEW IF EXISTS referral_milestone_stats CASCADE;
CREATE VIEW referral_milestone_stats WITH (security_invoker = true) AS
SELECT 
  referrer_id,
  referral_level,
  COUNT(*) as total_milestones,
  SUM(reward_amount) as total_earned,
  SUM(CASE WHEN paid_out THEN reward_amount ELSE 0 END) as total_paid,
  SUM(CASE WHEN NOT paid_out THEN reward_amount ELSE 0 END) as pending_amount,
  COUNT(DISTINCT referred_user_id) as unique_referrals
FROM referral_milestones
GROUP BY referrer_id, referral_level;

-- Fix referral_progress
DROP VIEW IF EXISTS referral_progress CASCADE;
CREATE VIEW referral_progress WITH (security_invoker = true) AS
SELECT 
  u.id as user_id,
  u.wallet_address,
  u.referred_by_code,
  u.total_kcode,
  u.current_streak,
  u.twitter_username,
  u.telegram_username,
  u.discord_username,
  u.created_at,
  COUNT(rm.id) as milestones_completed,
  SUM(rm.reward_amount) as rewards_generated
FROM users u
LEFT JOIN referral_milestones rm ON rm.referred_user_id = u.id
WHERE u.referred_by_code IS NOT NULL
GROUP BY u.id;

-- Fix pending_task_reviews
DROP VIEW IF EXISTS pending_task_reviews CASCADE;
CREATE VIEW pending_task_reviews WITH (security_invoker = true) AS
SELECT 
  tmr.*,
  u.wallet_address,
  u.twitter_username,
  u.telegram_username,
  u.discord_username,
  u.total_kcode,
  u.created_at as user_created_at,
  t.title as task_title,
  t.tokens as task_reward
FROM task_manual_review tmr
JOIN users u ON u.id = tmr.user_id
LEFT JOIN tasks t ON t.id = tmr.task_id
WHERE tmr.status = 'pending'
ORDER BY tmr.created_at ASC;

-- Grant access to views
GRANT SELECT ON referral_milestone_stats TO authenticated;
GRANT SELECT ON referral_milestone_stats TO service_role;
GRANT SELECT ON referral_progress TO authenticated;
GRANT SELECT ON referral_progress TO service_role;
GRANT SELECT ON pending_task_reviews TO authenticated;
GRANT SELECT ON pending_task_reviews TO service_role;
