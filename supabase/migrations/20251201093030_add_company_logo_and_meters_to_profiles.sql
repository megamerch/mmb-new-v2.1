/*
  # Add Company Logo and Total Meters to Profiles

  1. Problem
    - profiles table missing company_logo_url column
    - profiles table missing total_meters_ordered column
    - Settings page cannot save logo or track orders
    
  2. Changes
    - Add company_logo_url text column (nullable)
    - Add total_meters_ordered numeric column with default 0
    
  3. Security
    - No changes to RLS policies needed
    - These are user-specific profile fields
*/

-- Add company_logo_url column if it doesn't exist
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'profiles' AND column_name = 'company_logo_url'
  ) THEN
    ALTER TABLE profiles ADD COLUMN company_logo_url text;
  END IF;
END $$;

-- Add total_meters_ordered column if it doesn't exist
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'profiles' AND column_name = 'total_meters_ordered'
  ) THEN
    ALTER TABLE profiles ADD COLUMN total_meters_ordered numeric DEFAULT 0;
  END IF;
END $$;