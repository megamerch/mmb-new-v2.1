/*
  # Add Alignment Column to Gang Sheet Items

  1. Changes
    - Add `alignment` column to `gang_sheet_items` table
    - Default value is 'left' for horizontal alignment
    - Allowed values: 'left', 'center', 'right'
  
  2. Purpose
    - Enables users to control horizontal alignment of items within their placement area
    - Supports center and right-aligned artwork positioning
*/

-- Add alignment column to gang_sheet_items table
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'gang_sheet_items' AND column_name = 'alignment'
  ) THEN
    ALTER TABLE gang_sheet_items ADD COLUMN alignment TEXT DEFAULT 'left' CHECK (alignment IN ('left', 'center', 'right'));
  END IF;
END $$;