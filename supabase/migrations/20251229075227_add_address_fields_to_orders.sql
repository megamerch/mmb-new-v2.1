/*
  # Add Address Fields to Orders Table

  1. Changes
    - Add `delivery_address` (jsonb) to store delivery address details
    - Add `billing_address` (jsonb) to store billing address details
    - Add `delivery_option` (text) to store selected delivery option
    - Add `notes` (text) to store order notes
    - Add `order_date` (timestamptz) to store order date

  2. Security
    - No RLS changes needed (already configured)
*/

-- Add delivery address field
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'orders' AND column_name = 'delivery_address'
  ) THEN
    ALTER TABLE orders ADD COLUMN delivery_address jsonb;
  END IF;
END $$;

-- Add billing address field
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'orders' AND column_name = 'billing_address'
  ) THEN
    ALTER TABLE orders ADD COLUMN billing_address jsonb;
  END IF;
END $$;

-- Add delivery option field
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'orders' AND column_name = 'delivery_option'
  ) THEN
    ALTER TABLE orders ADD COLUMN delivery_option text;
  END IF;
END $$;

-- Add notes field
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'orders' AND column_name = 'notes'
  ) THEN
    ALTER TABLE orders ADD COLUMN notes text;
  END IF;
END $$;

-- Add order_date field
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'orders' AND column_name = 'order_date'
  ) THEN
    ALTER TABLE orders ADD COLUMN order_date timestamptz DEFAULT now();
  END IF;
END $$;