/*
  # Create Saved Addresses Table

  1. New Tables
    - `saved_addresses`
      - `id` (uuid, primary key)
      - `user_id` (uuid, foreign key to profiles)
      - `address_name` (text) - User-friendly name like "Home", "Office", etc.
      - `name` (text) - Recipient name
      - `company` (text, nullable) - Company name
      - `address_line_1` (text) - Street address
      - `address_line_2` (text, nullable) - Apartment, suite, etc.
      - `city` (text) - City
      - `postal_code` (text) - Postal/ZIP code
      - `country` (text) - Country
      - `is_default` (boolean) - Whether this is the default address
      - `created_at` (timestamptz)
      - `updated_at` (timestamptz)

  2. Security
    - Enable RLS on `saved_addresses` table
    - Add policy for users to read their own addresses
    - Add policy for users to create their own addresses
    - Add policy for users to update their own addresses
    - Add policy for users to delete their own addresses

  3. Indexes
    - Index on user_id for faster lookups
    - Index on is_default for finding default addresses
*/

-- Create the saved_addresses table
CREATE TABLE IF NOT EXISTS saved_addresses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  address_name text NOT NULL,
  name text NOT NULL,
  company text,
  address_line_1 text NOT NULL,
  address_line_2 text,
  city text NOT NULL,
  postal_code text NOT NULL,
  country text NOT NULL DEFAULT 'UK',
  is_default boolean DEFAULT false,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_saved_addresses_user_id ON saved_addresses(user_id);
CREATE INDEX IF NOT EXISTS idx_saved_addresses_is_default ON saved_addresses(user_id, is_default);

-- Enable RLS
ALTER TABLE saved_addresses ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if they exist
DO $$ 
BEGIN
  DROP POLICY IF EXISTS "Users can view own addresses" ON saved_addresses;
  DROP POLICY IF EXISTS "Users can create own addresses" ON saved_addresses;
  DROP POLICY IF EXISTS "Users can update own addresses" ON saved_addresses;
  DROP POLICY IF EXISTS "Users can delete own addresses" ON saved_addresses;
END $$;

-- Create RLS Policies
CREATE POLICY "Users can view own addresses"
  ON saved_addresses
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can create own addresses"
  ON saved_addresses
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own addresses"
  ON saved_addresses
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own addresses"
  ON saved_addresses
  FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- Refresh the schema cache
NOTIFY pgrst, 'reload schema';