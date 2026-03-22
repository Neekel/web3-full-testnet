-- Create task_verification_log table
CREATE TABLE IF NOT EXISTS task_verification_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  task_id BIGINT NOT NULL,
  task_type TEXT NOT NULL,
  success BOOLEAN NOT NULL,
  error_message TEXT,
  evidence JSONB,
  needs_manual_review BOOLEAN DEFAULT FALSE,
  review_reason TEXT,
  user_agent TEXT,
  ip_address TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_task_verification_log_user ON task_verification_log(user_id);
CREATE INDEX IF NOT EXISTS idx_task_verification_log_task ON task_verification_log(task_id);
CREATE INDEX IF NOT EXISTS idx_task_verification_log_created ON task_verification_log(created_at);
CREATE INDEX IF NOT EXISTS idx_task_verification_log_review ON task_verification_log(needs_manual_review) WHERE needs_manual_review = TRUE;

-- Create task_manual_review table
CREATE TABLE IF NOT EXISTS task_manual_review (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  task_id BIGINT NOT NULL,
  task_type TEXT NOT NULL,
  tweet_url TEXT,
  evidence JSONB,
  review_reason TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  reviewed_by UUID REFERENCES users(id),
  reviewed_at TIMESTAMPTZ,
  admin_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_task_manual_review_user ON task_manual_review(user_id);
CREATE INDEX IF NOT EXISTS idx_task_manual_review_status ON task_manual_review(status);
CREATE INDEX IF NOT EXISTS idx_task_manual_review_created ON task_manual_review(created_at);

-- Add RLS policies
ALTER TABLE task_verification_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE task_manual_review ENABLE ROW LEVEL SECURITY;

-- Users can view their own verification logs
CREATE POLICY "Users can view own verification logs"
  ON task_verification_log
  FOR SELECT
  TO authenticated
  USING (user_id::text = auth.uid()::text);

-- Users can view their own manual reviews
CREATE POLICY "Users can view own manual reviews"
  ON task_manual_review
  FOR SELECT
  TO authenticated
  USING (user_id::text = auth.uid()::text);

-- Service role can manage everything
CREATE POLICY "Service role can manage verification logs"
  ON task_verification_log
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Service role can manage manual reviews"
  ON task_manual_review
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- Create view for pending reviews
CREATE OR REPLACE VIEW pending_task_reviews AS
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

-- Grant access to view
GRANT SELECT ON pending_task_reviews TO authenticated;
GRANT SELECT ON pending_task_reviews TO service_role;

-- Create function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_task_manual_review_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger
CREATE TRIGGER task_manual_review_updated_at
  BEFORE UPDATE ON task_manual_review
  FOR EACH ROW
  EXECUTE FUNCTION update_task_manual_review_updated_at();

COMMENT ON TABLE task_verification_log IS 'Logs all task verification attempts';
COMMENT ON TABLE task_manual_review IS 'Tasks pending manual admin review';
COMMENT ON COLUMN task_manual_review.status IS 'pending, approved, or rejected';
