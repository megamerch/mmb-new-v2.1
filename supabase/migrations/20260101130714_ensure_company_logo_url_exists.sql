/*
  # Ensure company_logo_url Column Exists in Profiles Table

  1. Problem
    - Production database missing company_logo_url column
    - AdminDashboard query failing with "column profiles_1.company_logo_url does not exist"
    
  2. Changes
    - Add company_logo_url column if it doesn't exist
    - This is a safe, idempotent migration that won't affect existing data
    
  3. Security
    - No changes to RLS policies needed
    - Column is optional and used for display purposes only
*/

-- Add company_logo_url column if it doesn't exist
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_schema = 'public'
      AND table_name = 'profiles' 
      AND column_name = 'company_logo_url'
  ) THEN
    ALTER TABLE profiles ADD COLUMN company_logo_url text;
    RAISE NOTICE 'Added company_logo_url column to profiles table';
  ELSE
    RAISE NOTICE 'company_logo_url column already exists in profiles table';
  END IF;
END $$;