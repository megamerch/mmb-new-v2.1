/*
  # Fix Order Number Generation

  1. Problem
    - order_number column is NOT NULL but has no default value
    - No trigger exists to automatically generate order numbers
    - Orders fail to insert due to missing order_number

  2. Solution
    - Create order_sequence table if not exists
    - Create get_next_order_number() function
    - Create trigger to auto-generate order_number on INSERT

  3. Changes
    - order_sequence table with atomic counter
    - get_next_order_number() function with security definer
    - Trigger to call function before INSERT on orders table
*/

-- Create the order_sequence table (single row table)
CREATE TABLE IF NOT EXISTS order_sequence (
  id integer PRIMARY KEY DEFAULT 1,
  current_number integer NOT NULL DEFAULT 0,
  updated_at timestamptz DEFAULT now(),
  CONSTRAINT single_row CHECK (id = 1)
);

-- Insert the initial row
INSERT INTO order_sequence (id, current_number)
VALUES (1, 0)
ON CONFLICT (id) DO NOTHING;

-- Enable RLS
ALTER TABLE order_sequence ENABLE ROW LEVEL SECURITY;

-- Create RLS policy (read-only for authenticated users)
DROP POLICY IF EXISTS "Authenticated users can view sequence" ON order_sequence;
CREATE POLICY "Authenticated users can view sequence"
  ON order_sequence
  FOR SELECT
  TO authenticated
  USING (true);

-- Create function to get next order number atomically
CREATE OR REPLACE FUNCTION get_next_order_number()
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  next_num integer;
  order_num text;
BEGIN
  -- Lock the row and increment the number atomically
  UPDATE order_sequence
  SET 
    current_number = current_number + 1,
    updated_at = now()
  WHERE id = 1
  RETURNING current_number INTO next_num;
  
  -- Format as MMB-P-00001, MMB-P-00002, etc.
  order_num := 'MMB-P-' || LPAD(next_num::text, 5, '0');
  
  RETURN order_num;
END;
$$;

-- Grant execute permission to authenticated users
GRANT EXECUTE ON FUNCTION get_next_order_number() TO authenticated;

-- Create trigger function to auto-generate order number
CREATE OR REPLACE FUNCTION set_order_number()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  -- Only set order_number if it's NULL
  IF NEW.order_number IS NULL THEN
    NEW.order_number := get_next_order_number();
  END IF;
  RETURN NEW;
END;
$$;

-- Create trigger on orders table
DROP TRIGGER IF EXISTS trigger_set_order_number ON orders;
CREATE TRIGGER trigger_set_order_number
  BEFORE INSERT ON orders
  FOR EACH ROW
  EXECUTE FUNCTION set_order_number();