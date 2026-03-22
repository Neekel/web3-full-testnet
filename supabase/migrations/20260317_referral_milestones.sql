-- Create referral_milestones table for tracking achievements
CREATE TABLE IF NOT EXISTS referral_milestones (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  referrer_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  referred_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  referral_level INTEGER NOT NULL CHECK (referral_level IN (1, 2, 3)),
  milestone_type TEXT NOT NULL,
  reward_amount DECIMAL(18, 4) NOT NULL CHECK (reward_amount > 0),
  achieved_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  paid_out BOOLEAN NOT NULL DEFAULT FALSE,
  paid_at TIMESTAMPTZ,
  transaction_hash TEXT,
  
  -- Prevent duplicate milestones
  UNIQUE(referrer_id, referred_user_id, milestone_type)
);

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_referral_milestones_referrer ON referral_milestones(referrer_id);
CREATE INDEX IF NOT EXISTS idx_referral_milestones_referred ON referral_milestones(referred_user_id);
CREATE INDEX IF NOT EXISTS idx_referral_milestones_paid ON referral_milestones(paid_out);
CREATE INDEX IF NOT EXISTS idx_referral_milestones_type ON referral_milestones(milestone_type);

-- Add RLS policies
ALTER TABLE referral_milestones ENABLE ROW LEVEL SECURITY;

-- Users can view their own milestone rewards
CREATE POLICY "Users can view own milestone rewards"
  ON referral_milestones
  FOR SELECT
  USING (auth.uid() = referrer_id);

-- Only backend can insert/update
CREATE POLICY "Service role can manage referral_milestones"
  ON referral_milestones
  FOR ALL
  USING (auth.role() = 'service_role');

-- Create view for referrer stats
CREATE OR REPLACE VIEW referral_milestone_stats AS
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

-- Grant access to view
GRANT SELECT ON referral_milestone_stats TO authenticated;
GRANT SELECT ON referral_milestone_stats TO service_role;

-- Create view for referred user progress
CREATE OR REPLACE VIEW referral_progress AS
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
  -- Count completed milestones
  COUNT(rm.id) as milestones_completed,
  SUM(rm.reward_amount) as rewards_generated
FROM users u
LEFT JOIN referral_milestones rm ON rm.referred_user_id = u.id
WHERE u.referred_by_code IS NOT NULL
GROUP BY u.id;

-- Grant access to view
GRANT SELECT ON referral_progress TO authenticated;
GRANT SELECT ON referral_progress TO service_role;

COMMENT ON TABLE referral_milestones IS 'Tracks milestone achievements for referral rewards';
COMMENT ON COLUMN referral_milestones.referrer_id IS 'User who will receive the milestone reward';
COMMENT ON COLUMN referral_milestones.referred_user_id IS 'User who achieved the milestone';
COMMENT ON COLUMN referral_milestones.milestone_type IS 'Type of milestone (signup, first_ritual, twitter_connect, etc.)';
COMMENT ON COLUMN referral_milestones.paid_out IS 'Whether the reward has been paid on-chain';
