/*
  # Fix Profiles Table to Allow Nullable Company and Customer Names

  1. Problem
    - company_name and customer_name are NOT NULL in profiles table
    - User signup fails when trigger tries to create profile without these values
    - This causes "Database error querying schema" during sign in

  2. Solution
    - Alter company_name and customer_name to allow NULL values
    - Set default empty strings for these columns
    - Users can update these fields after signup

  3. Security
    - Maintains all existing RLS policies
    - No security implications from allowing nullable fields
*/

-- Make company_name and customer_name nullable with defaults
ALTER TABLE profiles 
  ALTER COLUMN company_name DROP NOT NULL,
  ALTER COLUMN company_name SET DEFAULT '';

ALTER TABLE profiles 
  ALTER COLUMN customer_name DROP NOT NULL,
  ALTER COLUMN customer_name SET DEFAULT '';