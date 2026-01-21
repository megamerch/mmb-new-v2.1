/*
  # Add locked column to gang_sheet_items

  1. Changes
    - Add locked boolean column to gang_sheet_items table
    - Default value is false
    - Allows users to lock items in position during layout regeneration

  2. Purpose
    - Enable users to lock specific items in their positions
    - Locked items will maintain their positions when regenerating layout
    - Unlocked items will be repositioned around locked items
*/

-- Add locked column to gang_sheet_items
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'gang_sheet_items' AND column_name = 'locked'
  ) THEN
    ALTER TABLE gang_sheet_items ADD COLUMN locked boolean NOT NULL DEFAULT false;
  END IF;
END $$;
