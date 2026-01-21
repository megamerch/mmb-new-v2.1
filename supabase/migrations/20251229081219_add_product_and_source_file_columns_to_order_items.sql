/*
  # Add Product and Source File Columns to Order Items

  1. Problem
    - Order form tries to insert product_id, product_name, product_description
    - Order form tries to insert source_file_url, source_file_name, source_file_type
    - These columns don't exist in order_items table

  2. Solution
    - Add missing product reference columns
    - Add source file tracking columns

  3. Changes
    - Add product_id (text, nullable) - stores the Stripe product ID
    - Add product_name (text, nullable) - stores product name for reference
    - Add product_description (text, nullable) - stores product description
    - Add source_file_url (text, nullable) - URL of source file used for calculation
    - Add source_file_name (text, nullable) - name of source file
    - Add source_file_type (text, nullable) - type of source file
*/

DO $$
BEGIN
  -- Add product_id column
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'order_items' AND column_name = 'product_id'
  ) THEN
    ALTER TABLE order_items ADD COLUMN product_id text;
  END IF;

  -- Add product_name column
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'order_items' AND column_name = 'product_name'
  ) THEN
    ALTER TABLE order_items ADD COLUMN product_name text;
  END IF;

  -- Add product_description column
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'order_items' AND column_name = 'product_description'
  ) THEN
    ALTER TABLE order_items ADD COLUMN product_description text;
  END IF;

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

-- Force PostgREST schema cache refresh
NOTIFY pgrst, 'reload schema';