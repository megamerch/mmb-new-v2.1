/*
  # Create Sequential Order Numbering System

  1. New Tables
    - `order_sequence`
      - `id` (integer, primary key) - Always 1, single row table
      - `current_number` (integer) - Current sequence number
      - `updated_at` (timestamptz) - Last update timestamp

  2. Functions
    - `get_next_order_number()` - Atomically gets next order number with MMB-P prefix
    - Returns formatted string like 'MMB-P-00001', 'MMB-P-00002', etc.

  3. Security
    - Enable RLS on `order_sequence` table
    - Only authenticated users can read (for debugging)
    - Function uses SECURITY DEFINER to bypass RLS for atomic updates

  4. Important Notes
    - Uses row-level locking (FOR UPDATE) to prevent race conditions
    - Ensures no duplicate numbers even with concurrent orders
    - Numbers are only generated when function is called
    - Starts at 00001 and increments by 1 each time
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
