/*
  # DTF Transfer Sheet Calculator System
  
  1. New Tables
    - `transfer_calculations`
      - `id` (uuid, primary key) - Unique identifier for each calculation
      - `user_id` (uuid, foreign key) - References auth.users
      - `artwork_file_id` (uuid, nullable, foreign key) - References saved_files table
      - `artwork_filename` (text, nullable) - Original filename of uploaded artwork
      - `artwork_width_mm` (numeric) - Actual width of artwork in mm
      - `artwork_height_mm` (numeric) - Actual height of artwork in mm
      - `final_width_mm` (numeric) - Final desired width in mm
      - `final_height_mm` (numeric) - Final desired height in mm
      - `transfers_per_sheet` (integer) - Calculated number of transfers that fit
      - `total_sheets_needed` (numeric) - Total sheets required for order
      - `cost_per_sheet` (numeric) - Cost per sheet (default £6.55)
      - `cost_per_transfer` (numeric) - Calculated cost per individual transfer
      - `total_cost` (numeric) - Total calculated cost
      - `sheet_width_mm` (numeric) - Sheet width (default 560mm)
      - `sheet_height_mm` (numeric) - Sheet height (default 1000mm)
      - `spacing_mm` (integer) - Spacing between transfers (default 8mm)
      - `waste_top_mm` (integer) - Waste area at top (default 50mm)
      - `waste_bottom_mm` (integer) - Waste area at bottom (default 50mm)
      - `layout_grid` (jsonb, nullable) - JSON data for visual layout representation
      - `assigned_to_order_id` (uuid, nullable, foreign key) - References orders table if assigned
      - `quantity_ordered` (integer, nullable) - Quantity if assigned to order
      - `notes` (text, nullable) - Additional notes
      - `created_at` (timestamptz) - Creation timestamp
      - `updated_at` (timestamptz) - Last update timestamp
      
  2. Security
    - Enable RLS on `transfer_calculations` table
    - Add policies for users to manage their own calculations
    - Add policies for admins to view all calculations
*/

-- Create transfer_calculations table
CREATE TABLE IF NOT EXISTS transfer_calculations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  artwork_file_id uuid REFERENCES saved_files(id) ON DELETE SET NULL,
  artwork_filename text,
  artwork_width_mm numeric NOT NULL,
  artwork_height_mm numeric NOT NULL,
  final_width_mm numeric NOT NULL,
  final_height_mm numeric NOT NULL,
  transfers_per_sheet integer NOT NULL,
  total_sheets_needed numeric NOT NULL DEFAULT 1,
  cost_per_sheet numeric NOT NULL DEFAULT 6.55,
  cost_per_transfer numeric NOT NULL,
  total_cost numeric NOT NULL,
  sheet_width_mm numeric NOT NULL DEFAULT 560,
  sheet_height_mm numeric NOT NULL DEFAULT 1000,
  spacing_mm integer NOT NULL DEFAULT 8,
  waste_top_mm integer NOT NULL DEFAULT 50,
  waste_bottom_mm integer NOT NULL DEFAULT 50,
  layout_grid jsonb,
  assigned_to_order_id uuid REFERENCES orders(id) ON DELETE SET NULL,
  quantity_ordered integer,
  notes text,
  created_at timestamptz DEFAULT now() NOT NULL,
  updated_at timestamptz DEFAULT now() NOT NULL
);

-- Enable RLS
ALTER TABLE transfer_calculations ENABLE ROW LEVEL SECURITY;

-- Policy: Users can view their own calculations
CREATE POLICY "Users can view own calculations"
  ON transfer_calculations
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

-- Policy: Users can insert their own calculations
CREATE POLICY "Users can create own calculations"
  ON transfer_calculations
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- Policy: Users can update their own calculations
CREATE POLICY "Users can update own calculations"
  ON transfer_calculations
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Policy: Users can delete their own calculations
CREATE POLICY "Users can delete own calculations"
  ON transfer_calculations
  FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- Policy: Admins can view all calculations
CREATE POLICY "Admins can view all calculations"
  ON transfer_calculations
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.is_admin = true
    )
  );

-- Policy: Admins can update all calculations
CREATE POLICY "Admins can update all calculations"
  ON transfer_calculations
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.is_admin = true
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.is_admin = true
    )
  );

-- Create index for faster lookups
CREATE INDEX IF NOT EXISTS idx_transfer_calculations_user_id 
  ON transfer_calculations(user_id);

CREATE INDEX IF NOT EXISTS idx_transfer_calculations_order_id 
  ON transfer_calculations(assigned_to_order_id);

-- Create updated_at trigger
CREATE OR REPLACE FUNCTION update_transfer_calculations_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER transfer_calculations_updated_at
  BEFORE UPDATE ON transfer_calculations
  FOR EACH ROW
  EXECUTE FUNCTION update_transfer_calculations_updated_at();
