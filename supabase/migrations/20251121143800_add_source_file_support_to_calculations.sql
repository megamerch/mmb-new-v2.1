/*
  # Add Source File Support to Saved Calculations and Order Items

  1. Changes to saved_calculations table
    - Add `source_file_url` (text, nullable) - URL to the uploaded vector file
    - Add `source_file_storage_path` (text, nullable) - Storage path for cleanup/rollback
    - Add `source_file_name` (text, nullable) - Original filename for display
    - Add `source_file_type` (text, nullable) - MIME type (application/pdf, etc.)
    - Add `source_file_size` (integer, nullable) - File size in bytes

  2. Changes to order_items table
    - Add `source_file_url` (text, nullable) - URL to the vector file from calculator
    - Add `source_file_name` (text, nullable) - Original vector filename for display
    - Add `source_file_type` (text, nullable) - MIME type for file identification

  3. Purpose
    - Allow customers to upload original vector files (PDF, EPS, AI)
    - Provide production backup files separate from PNG previews
    - Enable admin access to source files for order fulfillment
    - Support the complete artwork workflow from calculator to production

  4. Security
    - All columns are nullable (source files are optional)
    - Existing RLS policies cover these columns automatically
    - Files stored in user-specific folders in storage
*/

-- Add source file columns to saved_calculations table
DO $$
BEGIN
  -- Add source_file_url column
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'saved_calculations' AND column_name = 'source_file_url'
  ) THEN
    ALTER TABLE saved_calculations ADD COLUMN source_file_url text;
  END IF;

  -- Add source_file_storage_path column
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'saved_calculations' AND column_name = 'source_file_storage_path'
  ) THEN
    ALTER TABLE saved_calculations ADD COLUMN source_file_storage_path text;
  END IF;

  -- Add source_file_name column
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'saved_calculations' AND column_name = 'source_file_name'
  ) THEN
    ALTER TABLE saved_calculations ADD COLUMN source_file_name text;
  END IF;

  -- Add source_file_type column
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'saved_calculations' AND column_name = 'source_file_type'
  ) THEN
    ALTER TABLE saved_calculations ADD COLUMN source_file_type text;
  END IF;

  -- Add source_file_size column
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'saved_calculations' AND column_name = 'source_file_size'
  ) THEN
    ALTER TABLE saved_calculations ADD COLUMN source_file_size integer;
  END IF;
END $$;

-- Add source file columns to order_items table
DO $$
BEGIN
  -- Add source_file_url column
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'order_items' AND column_name = 'source_file_url'
  ) THEN
    ALTER TABLE order_items ADD COLUMN source_file_url text;
  END IF;

  -- Add source_file_name column
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'order_items' AND column_name = 'source_file_name'
  ) THEN
    ALTER TABLE order_items ADD COLUMN source_file_name text;
  END IF;

  -- Add source_file_type column
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'order_items' AND column_name = 'source_file_type'
  ) THEN
    ALTER TABLE order_items ADD COLUMN source_file_type text;
  END IF;
END $$;

-- Add helpful comments
COMMENT ON COLUMN saved_calculations.source_file_url IS 'URL to optional vector source file (PDF, EPS, AI)';
COMMENT ON COLUMN saved_calculations.source_file_storage_path IS 'Storage path for cleanup and rollback operations';
COMMENT ON COLUMN saved_calculations.source_file_name IS 'Original filename of the source file for display';
COMMENT ON COLUMN saved_calculations.source_file_type IS 'MIME type of the source file';
COMMENT ON COLUMN saved_calculations.source_file_size IS 'File size in bytes';

COMMENT ON COLUMN order_items.source_file_url IS 'URL to optional vector source file from calculator';
COMMENT ON COLUMN order_items.source_file_name IS 'Original filename of the source file';
COMMENT ON COLUMN order_items.source_file_type IS 'MIME type of the source file';