/*
  # Add tracking URL to orders table

  1. Changes
    - Add `tracking_url` column to `orders` table to store shipping tracking URLs
    
  2. Details
    - Column is nullable to allow orders without tracking information
    - Text type to accommodate various URL formats
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'orders' AND column_name = 'tracking_url'
  ) THEN
    ALTER TABLE orders ADD COLUMN tracking_url text;
  END IF;
END $$;