/*
  # Add Missing File Metadata Fields to Saved Calculations

  1. Problem
    - Code tries to save file metadata that doesn't exist in table
    - Missing fields: artwork_storage_path, file_size, file_type
    - Missing source file fields: source_file_url, source_file_storage_path, etc.
    
  2. Changes
    Add columns to saved_calculations table:
    - artwork_storage_path (text) - Storage path for artwork files
    - file_size (bigint) - Size of uploaded artwork in bytes
    - file_type (text) - MIME type of artwork
    - source_file_url (text) - Public URL for source files
    - source_file_storage_path (text) - Storage path for source files
    - source_file_name (text) - Original filename of source file
    - source_file_type (text) - MIME type of source file
    - source_file_size (bigint) - Size of source file in bytes
    
  3. Security
    - No RLS changes needed (existing policies apply)
    - All fields are nullable for backwards compatibility
*/

-- Add artwork file metadata columns
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'saved_calculations' AND column_name = 'artwork_storage_path'
  ) THEN
    ALTER TABLE saved_calculations ADD COLUMN artwork_storage_path text;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'saved_calculations' AND column_name = 'file_size'
  ) THEN
    ALTER TABLE saved_calculations ADD COLUMN file_size bigint;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'saved_calculations' AND column_name = 'file_type'
  ) THEN
    ALTER TABLE saved_calculations ADD COLUMN file_type text;
  END IF;
END $$;

-- Add source file metadata columns
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'saved_calculations' AND column_name = 'source_file_url'
  ) THEN
    ALTER TABLE saved_calculations ADD COLUMN source_file_url text;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'saved_calculations' AND column_name = 'source_file_storage_path'
  ) THEN
    ALTER TABLE saved_calculations ADD COLUMN source_file_storage_path text;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'saved_calculations' AND column_name = 'source_file_name'
  ) THEN
    ALTER TABLE saved_calculations ADD COLUMN source_file_name text;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'saved_calculations' AND column_name = 'source_file_type'
  ) THEN
    ALTER TABLE saved_calculations ADD COLUMN source_file_type text;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'saved_calculations' AND column_name = 'source_file_size'
  ) THEN
    ALTER TABLE saved_calculations ADD COLUMN source_file_size bigint;
  END IF;
END $$;

-- Create index on artwork_storage_path for cleanup operations
CREATE INDEX IF NOT EXISTS idx_saved_calculations_artwork_storage_path 
  ON saved_calculations(artwork_storage_path) WHERE artwork_storage_path IS NOT NULL;

-- Create index on source_file_storage_path for cleanup operations
CREATE INDEX IF NOT EXISTS idx_saved_calculations_source_file_storage_path 
  ON saved_calculations(source_file_storage_path) WHERE source_file_storage_path IS NOT NULL;