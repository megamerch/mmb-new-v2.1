/*
  # Add Company Tagging and Archiving to Saved Calculations

  1. Schema Changes
    - Add `company_name` (text) - Tag calculations with company names for organization
    - Add `archived` (boolean) - Mark calculations as archived without deleting
    - Add `archived_at` (timestamptz) - Track when calculation was archived
    - Add `tags` (text[]) - Additional custom tags for flexible categorization
    - Add `is_favorite` (boolean) - Allow users to star/favorite calculations for quick access
    - Add `search_vector` (tsvector) - Full-text search index for efficient searching

  2. Indexes
    - Add index on `company_name` for filtering by company
    - Add index on `archived` for filtering active vs archived
    - Add index on `is_favorite` for quick access to favorites
    - Add composite index on `user_id, archived, company_name` for efficient filtering
    - Add GIN index on `search_vector` for full-text search
    - Add GIN index on `tags` array for tag filtering

  3. Search Function
    - Create function to update search_vector automatically
    - Create trigger to maintain search_vector on insert/update

  4. Migration Notes
    - Existing records will have `archived = false` and `is_favorite = false` by default
    - Existing records without company_name will be set to user's profile company_name
    - Search vector will be populated for all existing records
*/

-- Add new columns to saved_calculations table
DO $$
BEGIN
  -- Add company_name column
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'saved_calculations' AND column_name = 'company_name'
  ) THEN
    ALTER TABLE saved_calculations ADD COLUMN company_name text;
  END IF;

  -- Add archived column
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'saved_calculations' AND column_name = 'archived'
  ) THEN
    ALTER TABLE saved_calculations ADD COLUMN archived boolean DEFAULT false NOT NULL;
  END IF;

  -- Add archived_at column
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'saved_calculations' AND column_name = 'archived_at'
  ) THEN
    ALTER TABLE saved_calculations ADD COLUMN archived_at timestamptz;
  END IF;

  -- Add tags column
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'saved_calculations' AND column_name = 'tags'
  ) THEN
    ALTER TABLE saved_calculations ADD COLUMN tags text[] DEFAULT ARRAY[]::text[];
  END IF;

  -- Add is_favorite column
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'saved_calculations' AND column_name = 'is_favorite'
  ) THEN
    ALTER TABLE saved_calculations ADD COLUMN is_favorite boolean DEFAULT false NOT NULL;
  END IF;

  -- Add search_vector column
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'saved_calculations' AND column_name = 'search_vector'
  ) THEN
    ALTER TABLE saved_calculations ADD COLUMN search_vector tsvector;
  END IF;
END $$;

-- Populate company_name for existing records from user's profile
UPDATE saved_calculations sc
SET company_name = p.company_name
FROM profiles p
WHERE sc.user_id = p.id AND sc.company_name IS NULL;

-- Create indexes for efficient queries
CREATE INDEX IF NOT EXISTS idx_saved_calculations_company_name
  ON saved_calculations(company_name);

CREATE INDEX IF NOT EXISTS idx_saved_calculations_archived
  ON saved_calculations(archived);

CREATE INDEX IF NOT EXISTS idx_saved_calculations_is_favorite
  ON saved_calculations(is_favorite);

CREATE INDEX IF NOT EXISTS idx_saved_calculations_user_archived_company
  ON saved_calculations(user_id, archived, company_name);

CREATE INDEX IF NOT EXISTS idx_saved_calculations_tags
  ON saved_calculations USING GIN(tags);

CREATE INDEX IF NOT EXISTS idx_saved_calculations_search_vector
  ON saved_calculations USING GIN(search_vector);

-- Create function to update search vector
CREATE OR REPLACE FUNCTION update_saved_calculations_search_vector()
RETURNS trigger AS $$
BEGIN
  NEW.search_vector :=
    setweight(to_tsvector('english', COALESCE(NEW.name, '')), 'A') ||
    setweight(to_tsvector('english', COALESCE(NEW.company_name, '')), 'B') ||
    setweight(to_tsvector('english', COALESCE(array_to_string(NEW.tags, ' '), '')), 'C');
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger to automatically update search vector
DROP TRIGGER IF EXISTS trigger_update_saved_calculations_search_vector ON saved_calculations;
CREATE TRIGGER trigger_update_saved_calculations_search_vector
  BEFORE INSERT OR UPDATE OF name, company_name, tags
  ON saved_calculations
  FOR EACH ROW
  EXECUTE FUNCTION update_saved_calculations_search_vector();

-- Update search vector for existing records
UPDATE saved_calculations
SET search_vector =
  setweight(to_tsvector('english', COALESCE(name, '')), 'A') ||
  setweight(to_tsvector('english', COALESCE(company_name, '')), 'B') ||
  setweight(to_tsvector('english', COALESCE(array_to_string(tags, ' '), '')), 'C');

-- Create function to archive calculation
CREATE OR REPLACE FUNCTION archive_calculation(calculation_id uuid)
RETURNS void AS $$
BEGIN
  UPDATE saved_calculations
  SET archived = true, archived_at = NOW()
  WHERE id = calculation_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create function to unarchive calculation
CREATE OR REPLACE FUNCTION unarchive_calculation(calculation_id uuid)
RETURNS void AS $$
BEGIN
  UPDATE saved_calculations
  SET archived = false, archived_at = NULL
  WHERE id = calculation_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create function to toggle favorite status
CREATE OR REPLACE FUNCTION toggle_calculation_favorite(calculation_id uuid)
RETURNS boolean AS $$
DECLARE
  new_favorite_status boolean;
BEGIN
  UPDATE saved_calculations
  SET is_favorite = NOT is_favorite
  WHERE id = calculation_id
  RETURNING is_favorite INTO new_favorite_status;

  RETURN new_favorite_status;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant execute permissions to authenticated users
GRANT EXECUTE ON FUNCTION archive_calculation(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION unarchive_calculation(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION toggle_calculation_favorite(uuid) TO authenticated;
