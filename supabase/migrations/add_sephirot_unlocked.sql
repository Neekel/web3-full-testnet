-- Add sephirot_unlocked column to users table
-- This tracks which Sephirot the user has unlocked in the Tree of Life

ALTER TABLE users 
ADD COLUMN IF NOT EXISTS sephirot_unlocked INTEGER[] DEFAULT '{}';

-- Add comment
COMMENT ON COLUMN users.sephirot_unlocked IS 'Array of unlocked Sephirot IDs (1-10) in Tree of Life';

-- Create index for faster queries
CREATE INDEX IF NOT EXISTS idx_users_sephirot_unlocked ON users USING GIN (sephirot_unlocked);
