/*
  # Create Shipping Options Table

  1. New Tables
    - `shipping_options`
      - `id` (uuid, primary key)
      - `name` (text) - Display name for the shipping option
      - `code` (text, unique) - Unique code identifier
      - `price` (numeric) - Price in GBP
      - `description` (text) - Optional description
      - `is_active` (boolean) - Whether this option is currently available
      - `sort_order` (integer) - Display order
      - `created_at` (timestamptz)
      - `updated_at` (timestamptz)

  2. Security
    - Enable RLS on `shipping_options` table
    - All authenticated users can read active shipping options
    - Only admins can insert, update, delete shipping options

  3. Default Data
    - Add common shipping options
*/

-- Create shipping_options table
CREATE TABLE IF NOT EXISTS shipping_options (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  code text UNIQUE NOT NULL,
  price numeric(10,2) NOT NULL DEFAULT 0,
  description text,
  is_active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Enable RLS
ALTER TABLE shipping_options ENABLE ROW LEVEL SECURITY;

-- Policy: All authenticated users can read active shipping options
CREATE POLICY "Anyone can read active shipping options"
  ON shipping_options
  FOR SELECT
  TO authenticated
  USING (is_active = true);

-- Policy: Admins can read all shipping options (including inactive)
CREATE POLICY "Admins can read all shipping options"
  ON shipping_options
  FOR SELECT
  TO authenticated
  USING (
    ((auth.jwt() -> 'app_metadata' ->> 'is_admin')::boolean = true)
  );

-- Policy: Admins can insert shipping options
CREATE POLICY "Admins can insert shipping options"
  ON shipping_options
  FOR INSERT
  TO authenticated
  WITH CHECK (
    ((auth.jwt() -> 'app_metadata' ->> 'is_admin')::boolean = true)
  );

-- Policy: Admins can update shipping options
CREATE POLICY "Admins can update shipping options"
  ON shipping_options
  FOR UPDATE
  TO authenticated
  USING (
    ((auth.jwt() -> 'app_metadata' ->> 'is_admin')::boolean = true)
  )
  WITH CHECK (
    ((auth.jwt() -> 'app_metadata' ->> 'is_admin')::boolean = true)
  );

-- Policy: Admins can delete shipping options
CREATE POLICY "Admins can delete shipping options"
  ON shipping_options
  FOR DELETE
  TO authenticated
  USING (
    ((auth.jwt() -> 'app_metadata' ->> 'is_admin')::boolean = true)
  );

-- Insert default shipping options
INSERT INTO shipping_options (name, code, price, description, is_active, sort_order) VALUES
  ('Collection', 'collection', 0.00, 'Collect from our premises', true, 0),
  ('DPD Next Day', 'dpd-next-day', 8.95, 'Next working day delivery', true, 1),
  ('DPD Saturday', 'dpd-saturday', 12.95, 'Saturday delivery', true, 2),
  ('DPD Express', 'dpd-express', 15.95, 'Before 12pm delivery', true, 3)
ON CONFLICT (code) DO NOTHING;