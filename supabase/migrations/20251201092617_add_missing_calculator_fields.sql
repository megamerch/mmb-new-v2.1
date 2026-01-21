/*
  # Add Missing Fields to Saved Calculations Table

  1. Problem
    - Auto-save code expects fields that don't exist
    - is_draft, last_auto_saved_at, session_id are missing
    
  2. Changes
    - Add is_draft boolean column (alias for is_autosave logic)
    - Add last_auto_saved_at timestamptz column
    - Add session_id text column for tracking sessions
    
  3. Security
    - No changes to RLS policies needed
    - These are user-specific fields
*/

-- Add missing columns if they don't exist
DO $$ 
BEGIN
  -- Add is_draft column
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'saved_calculations' AND column_name = 'is_draft'
  ) THEN
    ALTER TABLE saved_calculations ADD COLUMN is_draft boolean DEFAULT false;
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
END $$;

-- Create index for draft queries
CREATE INDEX IF NOT EXISTS idx_saved_calculations_is_draft ON saved_calculations(is_draft) WHERE is_draft = true;