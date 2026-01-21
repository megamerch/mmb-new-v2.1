/*
  # Update Orders Table for Sequential Numbering

  1. Changes
    - Make `order_number` nullable (orders start without numbers)
    - Order numbers are only assigned AFTER successful payment
    - Remove UNIQUE constraint temporarily, then re-add for non-null values only

  2. Logic
    - Orders are created with NULL order_number
    - After payment succeeds, order_number is assigned using get_next_order_number()
    - This ensures numbers are only used for paid orders
    - No gaps in sequential numbering from unpaid orders
*/

-- Drop the unique constraint on order_number if it exists
DO $$ 
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_constraint 
    WHERE conname = 'orders_order_number_key'
  ) THEN
    ALTER TABLE orders DROP CONSTRAINT orders_order_number_key;
  END IF;
END $$;

-- Make order_number nullable
ALTER TABLE orders 
ALTER COLUMN order_number DROP NOT NULL;

-- Create a unique constraint that only applies to non-null values
-- This allows multiple NULL values but ensures uniqueness for actual order numbers
CREATE UNIQUE INDEX IF NOT EXISTS orders_order_number_unique_idx 
ON orders (order_number) 
WHERE order_number IS NOT NULL;
