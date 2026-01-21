/*
  # Add Auto-Save and Draft Support to Saved Calculations

  1. Schema Changes
    - Add `is_draft` (boolean) - Marks auto-saved drafts vs named saves
    - Add `last_auto_saved_at` (timestamptz) - Tracks last auto-save time
    - Add `session_id` (text) - Unique identifier for calculation sessions
    - Add `artwork_storage_path` (text) - Permanent Supabase storage path
    - Add `file_size` (bigint) - Size of uploaded artwork file
    - Add `file_type` (text) - MIME type of artwork file

  2. Indexes
    - Add index on `is_draft` for efficient draft queries
    - Add composite index on `user_id` and `is_draft` for user drafts
    - Add index on `last_auto_saved_at` for cleanup operations

  3. Migration Notes
    - Existing records will have `is_draft = false` by default
    - Old drafts will be cleaned up via a scheduled job (not included here)
*/

-- Add new columns to saved_calculations table
DO $$
BEGIN
  -- Add is_draft column
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'saved_calculations' AND column_name = 'is_draft'
  ) THEN
    ALTER TABLE saved_calculations ADD COLUMN is_draft boolean DEFAULT false NOT NULL;
  END IF;

  -- Add last_auto_saved_at column
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'saved_calculations' AND column_name = 'last_auto_saved_at'
  ) THEN
    ALTER TABLE saved_calculations ADD COLUMN last_auto_saved_at timestamptz;
  END IF;

  -- Add session_id column
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'saved_calculations' AND column_name = 'session_id'
  ) THEN
    ALTER TABLE saved_calculations ADD COLUMN session_id text;
  END IF;

  -- Add artwork_storage_path column
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'saved_calculations' AND column_name = 'artwork_storage_path'
  ) THEN
    ALTER TABLE saved_calculations ADD COLUMN artwork_storage_path text;
  END IF;

  -- Add file_size column
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'saved_calculations' AND column_name = 'file_size'
  ) THEN
    ALTER TABLE saved_calculations ADD COLUMN file_size bigint;
  END IF;

  -- Add file_type column
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'saved_calculations' AND column_name = 'file_type'
  ) THEN
    ALTER TABLE saved_calculations ADD COLUMN file_type text;
  END IF;
END $$;

-- Create indexes for efficient queries
CREATE INDEX IF NOT EXISTS idx_saved_calculations_is_draft
  ON saved_calculations(is_draft);

CREATE INDEX IF NOT EXISTS idx_saved_calculations_user_draft
  ON saved_calculations(user_id, is_draft);

CREATE INDEX IF NOT EXISTS idx_saved_calculations_auto_saved
  ON saved_calculations(last_auto_saved_at DESC);

CREATE INDEX IF NOT EXISTS idx_saved_calculations_session_id
  ON saved_calculations(session_id);

-- Create function to clean up old drafts (older than 7 days)
CREATE OR REPLACE FUNCTION cleanup_old_drafts()
RETURNS void AS $$
BEGIN
  DELETE FROM saved_calculations
  WHERE is_draft = true
    AND created_at < NOW() - INTERVAL '7 days';
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant execute permission to authenticated users
GRANT EXECUTE ON FUNCTION cleanup_old_drafts() TO authenticated;
