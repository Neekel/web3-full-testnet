-- Create referral_pending table for batch payouts
CREATE TABLE IF NOT EXISTS referral_pending (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  referrer_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  amount DECIMAL(18, 4) NOT NULL CHECK (amount > 0),
  source_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  source_action TEXT NOT NULL,
  referral_level INTEGER NOT NULL CHECK (referral_level IN (1, 2, 3)),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  processed_at TIMESTAMPTZ,
  batch_id UUID,
  
  -- Indexes for performance
  INDEX idx_referral_pending_referrer (referrer_id),
  INDEX idx_referral_pending_processed (processed_at),
  INDEX idx_referral_pending_created (created_at)
);

-- Add RLS policies
ALTER TABLE referral_pending ENABLE ROW LEVEL SECURITY;

-- Users can only see their own pending referrals
CREATE POLICY "Users can view own pending referrals"
  ON referral_pending
  FOR SELECT
  USING (auth.uid() = referrer_id);

-- Only backend can insert/update
CREATE POLICY "Service role can manage referral_pending"
  ON referral_pending
  FOR ALL
  USING (auth.role() = 'service_role');

-- Create view for referrer stats
CREATE OR REPLACE VIEW referral_pending_stats AS
SELECT 
  referrer_id,
  COUNT(*) as pending_count,
  SUM(amount) as pending_total,
  MIN(created_at) as oldest_pending,
  MAX(created_at) as newest_pending
FROM referral_pending
WHERE processed_at IS NULL
GROUP BY referrer_id;

-- Grant access to view
GRANT SELECT ON referral_pending_stats TO authenticated;
GRANT SELECT ON referral_pending_stats TO service_role;

COMMENT ON TABLE referral_pending IS 'Accumulates referral rewards for batch processing';
COMMENT ON COLUMN referral_pending.referrer_id IS 'User who will receive the referral reward';
COMMENT ON COLUMN referral_pending.source_user_id IS 'User who earned KCODE (the referred user)';
COMMENT ON COLUMN referral_pending.source_action IS 'Action that triggered the reward (e.g., daily_ritual, twitter_verification)';
COMMENT ON COLUMN referral_pending.referral_level IS 'Referral level (1=direct, 2=indirect, 3=third level)';
COMMENT ON COLUMN referral_pending.processed_at IS 'When the batch payout was processed';
COMMENT ON COLUMN referral_pending.batch_id IS 'UUID of the batch payout transaction';
