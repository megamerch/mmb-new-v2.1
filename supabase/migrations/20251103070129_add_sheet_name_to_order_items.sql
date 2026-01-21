/*
  # Add Sheet Name to Order Items

  1. Changes
    - Add `sheet_name` column to `order_items` table
      - Type: text (nullable)
      - Allows users to name their sheets for easier identification
      - Examples: "Logo Sheet A", "Front Design", "Back Print", etc.

  2. Notes
    - Column is nullable to support existing orders
    - No default value needed
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'order_items' AND column_name = 'sheet_name'
  ) THEN
    ALTER TABLE order_items ADD COLUMN sheet_name text;
  END IF;
END $$;
