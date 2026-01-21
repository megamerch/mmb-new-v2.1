/*
  # Create Saved Calculations Table

  1. New Tables
    - `saved_calculations`
      - `id` (uuid, primary key) - Unique identifier
      - `user_id` (uuid, foreign key) - References auth.users
      - `name` (text) - User-provided name for calculation
      - `artwork_url` (text, nullable) - Stored artwork URL
      - `final_width` (numeric) - Width in mm
      - `final_height` (numeric) - Height in mm
      - `number_of_logos` (integer) - Quantity needed
      - `spacing_horizontal` (numeric) - Horizontal spacing in mm
      - `spacing_vertical` (numeric) - Vertical spacing in mm
      - `rotation` (integer) - 0 or 90 degrees
      - `calculation_result` (jsonb) - Stored calculation data
      - `is_autosave` (boolean) - Whether this is an autosave draft
      - `company_name` (text, nullable) - For filtering/organization
      - `tags` (text[], nullable) - For organization
      - `is_archived` (boolean) - Soft delete
      - `created_at` (timestamptz) - When saved
      - `updated_at` (timestamptz) - Last modified

  2. Security
    - Enable RLS on `saved_calculations` table
    - Users can only view their own saved calculations
    - Users can create their own calculations
    - Users can update their own calculations
    - Users can delete their own calculations
    - Admins can view all calculations
*/

CREATE TABLE IF NOT EXISTS saved_calculations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  name text NOT NULL,
  artwork_url text,
  final_width numeric NOT NULL,
  final_height numeric NOT NULL,
  number_of_logos integer NOT NULL,
  spacing_horizontal numeric NOT NULL DEFAULT 8,
  spacing_vertical numeric NOT NULL DEFAULT 8,
  rotation integer NOT NULL DEFAULT 0 CHECK (rotation IN (0, 90)),
  calculation_result jsonb NOT NULL,
  is_autosave boolean DEFAULT false,
  company_name text,
  tags text[],
  is_archived boolean DEFAULT false,
  created_at timestamptz DEFAULT now() NOT NULL,
  updated_at timestamptz DEFAULT now() NOT NULL
);

ALTER TABLE saved_calculations ENABLE ROW LEVEL SECURITY;

-- Users can view their own saved calculations
CREATE POLICY "Users can view own calculations"
  ON saved_calculations
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

-- Users can create their own calculations
CREATE POLICY "Users can create calculations"
  ON saved_calculations
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- Users can update their own calculations
CREATE POLICY "Users can update own calculations"
  ON saved_calculations
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Users can delete their own calculations
CREATE POLICY "Users can delete own calculations"
  ON saved_calculations
  FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- Admins can view all calculations
CREATE POLICY "Admins can view all calculations"
  ON saved_calculations
  FOR SELECT
  TO authenticated
  USING (
    (auth.jwt()->>'is_admin')::boolean = true
  );

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_saved_calculations_user_id ON saved_calculations(user_id);
CREATE INDEX IF NOT EXISTS idx_saved_calculations_created_at ON saved_calculations(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_saved_calculations_is_autosave ON saved_calculations(is_autosave) WHERE is_autosave = true;
CREATE INDEX IF NOT EXISTS idx_saved_calculations_is_archived ON saved_calculations(is_archived) WHERE is_archived = false;

-- Create updated_at trigger
CREATE OR REPLACE FUNCTION update_saved_calculations_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS saved_calculations_updated_at ON saved_calculations;
CREATE TRIGGER saved_calculations_updated_at
  BEFORE UPDATE ON saved_calculations
  FOR EACH ROW
  EXECUTE FUNCTION update_saved_calculations_updated_at();