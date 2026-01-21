/*
  # Consolidate Gang Sheets into Saved Calculations
  
  This migration unifies the gang sheet and transfer calculation systems by:
  
  1. Schema Changes
    - Add `calculation_type` column to distinguish between 'transfer' and 'gang_sheet'
    - Add gang sheet specific fields to `saved_calculations`:
      - `gang_sheet_layout_data` (jsonb) - stores the gang sheet layout
      - `gang_sheet_width` (numeric) - sheet width in mm
      - `gang_sheet_height` (numeric) - sheet height in mm  
      - `gang_sheet_total_items` (integer) - total item count
      - `gang_sheet_efficiency` (numeric) - efficiency percentage
      - `production_file_url` (text) - production file URL
      - `archived_at` (timestamptz) - soft delete timestamp
    
  2. Data Migration
    - Copy all data from `gang_sheet_builds` to `saved_calculations`
    - Set `calculation_type = 'gang_sheet'` for migrated records
    - Update existing records to have `calculation_type = 'transfer'`
    
  3. Foreign Key Updates
    - Rename `gang_sheet_id` to `calculation_id` in `gang_sheet_items`
    - Update foreign key to reference `saved_calculations(id)`
    
  4. Index Updates
    - Add index on `calculation_type` for efficient filtering
*/

-- Step 1: Add new columns to saved_calculations
ALTER TABLE saved_calculations
  ADD COLUMN IF NOT EXISTS calculation_type text DEFAULT 'transfer' CHECK (calculation_type IN ('transfer', 'gang_sheet')),
  ADD COLUMN IF NOT EXISTS gang_sheet_layout_data jsonb DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS gang_sheet_width numeric DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS gang_sheet_height numeric DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS gang_sheet_total_items integer DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS gang_sheet_efficiency numeric DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS production_file_url text DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS archived_at timestamptz DEFAULT NULL;

-- Step 2: Update existing records to have calculation_type = 'transfer'
UPDATE saved_calculations 
SET calculation_type = 'transfer' 
WHERE calculation_type IS NULL;

-- Step 3: Migrate data from gang_sheet_builds to saved_calculations
INSERT INTO saved_calculations (
  id,
  user_id,
  name,
  calculation_type,
  artwork_url,
  artwork_storage_path,
  thumbnail_url,
  final_width,
  final_height,
  number_of_logos,
  spacing_horizontal,
  spacing_vertical,
  rotation,
  calculation_result,
  gang_sheet_layout_data,
  gang_sheet_width,
  gang_sheet_height,
  gang_sheet_total_items,
  gang_sheet_efficiency,
  production_file_url,
  company_name,
  tags,
  is_favorite,
  is_archived,
  archived_at,
  is_draft,
  last_auto_saved_at,
  session_id,
  created_at,
  updated_at
)
SELECT
  id,
  user_id,
  name,
  'gang_sheet' as calculation_type,
  thumbnail_url as artwork_url,
  NULL as artwork_storage_path,
  thumbnail_url,
  sheet_width as final_width,
  sheet_height as final_height,
  total_items as number_of_logos,
  8 as spacing_horizontal,
  8 as spacing_vertical,
  0 as rotation,
  layout_data as calculation_result,
  layout_data as gang_sheet_layout_data,
  sheet_width as gang_sheet_width,
  sheet_height as gang_sheet_height,
  total_items as gang_sheet_total_items,
  efficiency_percentage as gang_sheet_efficiency,
  production_file_url,
  company_name,
  tags,
  false as is_favorite,
  is_archived,
  CASE WHEN is_archived THEN updated_at ELSE NULL END as archived_at,
  is_draft,
  last_auto_saved_at,
  session_id,
  created_at,
  updated_at
FROM gang_sheet_builds
ON CONFLICT (id) DO UPDATE SET
  calculation_type = EXCLUDED.calculation_type,
  gang_sheet_layout_data = EXCLUDED.gang_sheet_layout_data,
  gang_sheet_width = EXCLUDED.gang_sheet_width,
  gang_sheet_height = EXCLUDED.gang_sheet_height,
  gang_sheet_total_items = EXCLUDED.gang_sheet_total_items,
  gang_sheet_efficiency = EXCLUDED.gang_sheet_efficiency,
  production_file_url = EXCLUDED.production_file_url,
  updated_at = EXCLUDED.updated_at;

-- Step 4: Update gang_sheet_items table
-- Rename the column and update the foreign key
DO $$
BEGIN
  -- Check if the calculation_id column already exists
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'gang_sheet_items' AND column_name = 'calculation_id'
  ) THEN
    -- Rename gang_sheet_id to calculation_id
    ALTER TABLE gang_sheet_items 
      RENAME COLUMN gang_sheet_id TO calculation_id;
    
    -- Drop the old foreign key constraint
    ALTER TABLE gang_sheet_items
      DROP CONSTRAINT IF EXISTS gang_sheet_items_gang_sheet_id_fkey;
    
    -- Add new foreign key constraint to saved_calculations
    ALTER TABLE gang_sheet_items
      ADD CONSTRAINT gang_sheet_items_calculation_id_fkey 
      FOREIGN KEY (calculation_id) 
      REFERENCES saved_calculations(id) 
      ON DELETE CASCADE;
  END IF;
END $$;

-- Step 5: Create indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_saved_calculations_calculation_type 
  ON saved_calculations(calculation_type);

CREATE INDEX IF NOT EXISTS idx_saved_calculations_user_calculation_type 
  ON saved_calculations(user_id, calculation_type);

CREATE INDEX IF NOT EXISTS idx_gang_sheet_items_calculation_id 
  ON gang_sheet_items(calculation_id);

-- Step 6: Update RLS policies to work with new structure
-- No changes needed as existing policies already work with saved_calculations

-- Step 7: Create helper function to get gang sheet with items
CREATE OR REPLACE FUNCTION get_gang_sheet_with_items(calculation_id_param uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  result jsonb;
BEGIN
  SELECT jsonb_build_object(
    'calculation', row_to_json(sc.*),
    'items', COALESCE(
      (
        SELECT jsonb_agg(row_to_json(gsi.*) ORDER BY gsi.sort_order)
        FROM gang_sheet_items gsi
        WHERE gsi.calculation_id = calculation_id_param
      ),
      '[]'::jsonb
    )
  )
  INTO result
  FROM saved_calculations sc
  WHERE sc.id = calculation_id_param
    AND sc.calculation_type = 'gang_sheet'
    AND (sc.user_id = auth.uid() OR EXISTS (
      SELECT 1 FROM profiles 
      WHERE profiles.id = auth.uid() 
      AND profiles.is_admin = true
    ));
  
  RETURN result;
END;
$$;

-- Step 8: Refresh schema cache
NOTIFY pgrst, 'reload schema';
