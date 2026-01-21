/*
  # Add is_favorite column to saved_calculations
  
  1. Changes
    - Add `is_favorite` boolean column with default false
    - Add index for filtering favorites
  
  2. Notes
    - Column was referenced in code but missing from schema
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'saved_calculations' AND column_name = 'is_favorite'
  ) THEN
    ALTER TABLE saved_calculations ADD COLUMN is_favorite boolean DEFAULT false;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_saved_calculations_is_favorite 
ON saved_calculations (is_favorite) WHERE (is_favorite = true);