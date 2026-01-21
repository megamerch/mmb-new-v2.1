/*
  # Fix Missing company_logo_url Column
  
  1. Problem
    - Live database showing error: "column profiles_1.company_logo_url does not exist"
    - AdminDashboard order management page failing when querying orders
    
  2. Changes
    - Add company_logo_url column to profiles table if missing
    - Safe idempotent migration that checks before adding
    
  3. Impact
    - Fixes order management page error
    - No data loss or breaking changes
    - Column is optional and used for displaying company logos
*/

-- Add company_logo_url column if it doesn't exist
DO $$ 
BEGIN
  -- Check if column exists
  IF NOT EXISTS (
    SELECT 1 
    FROM information_schema.columns 
    WHERE table_schema = 'public'
      AND table_name = 'profiles' 
      AND column_name = 'company_logo_url'
  ) THEN
    -- Add the column
    ALTER TABLE profiles ADD COLUMN company_logo_url text;
    
    RAISE NOTICE 'Successfully added company_logo_url column to profiles table';
  ELSE
    RAISE NOTICE 'Column company_logo_url already exists in profiles table - no action needed';
  END IF;
END $$;

-- Verify the column was added
DO $$
DECLARE
  col_exists boolean;
BEGIN
  SELECT EXISTS (
    SELECT 1 
    FROM information_schema.columns 
    WHERE table_schema = 'public'
      AND table_name = 'profiles' 
      AND column_name = 'company_logo_url'
  ) INTO col_exists;
  
  IF col_exists THEN
    RAISE NOTICE 'Verification successful: company_logo_url column exists';
  ELSE
    RAISE EXCEPTION 'Verification failed: company_logo_url column does not exist';
  END IF;
END $$;
