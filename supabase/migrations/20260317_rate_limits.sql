-- Drop existing table if it exists (clean slate)
DROP TABLE IF EXISTS rate_limits CASCADE;

-- Create rate_limits table for Supabase-based rate limiting
CREATE TABLE rate_limits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  identifier TEXT NOT NULL,
  type TEXT NOT NULL,
  count INTEGER NOT NULL DEFAULT 1,
  reset_time TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT unique_identifier_type UNIQUE(identifier, type)
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_rate_limits_identifier_type ON rate_limits(identifier, type);
CREATE INDEX IF NOT EXISTS idx_rate_limits_reset_time ON rate_limits(reset_time);

-- Add RLS policies
ALTER TABLE rate_limits ENABLE ROW LEVEL SECURITY;

-- Only service role can manage rate limits (no user access needed)
CREATE POLICY "Service role full access"
  ON rate_limits
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- Create function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_rate_limits_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger
CREATE TRIGGER rate_limits_updated_at
  BEFORE UPDATE ON rate_limits
  FOR EACH ROW
  EXECUTE FUNCTION update_rate_limits_updated_at();

COMMENT ON TABLE rate_limits IS 'Rate limiting data for anti-abuse protection';
COMMENT ON COLUMN rate_limits.identifier IS 'User ID, wallet address, or IP address';
COMMENT ON COLUMN rate_limits.type IS 'Rate limit type (DAILY_RITUAL, WHEEL_SPIN, etc.)';
COMMENT ON COLUMN rate_limits.count IS 'Number of requests in current window';
COMMENT ON COLUMN rate_limits.reset_time IS 'When the rate limit window resets';
