/*
  # Fix Companies Table RLS Policies

  1. Problem
    - The companies table uses `is_admin_user()` function which checks JWT differently
    - The stock_items table uses direct JWT path that works correctly
    - This causes "relation does not exist" errors for admins

  2. Solution
    - Drop existing policies on companies table
    - Recreate policies using the same JWT check pattern as stock_items
    - This ensures consistent admin access across all stock management tables

  3. Security
    - Only admins can view, insert, update, and delete companies
    - Uses COALESCE to safely handle null values
*/

-- Drop existing policies on companies table
DROP POLICY IF EXISTS "Admins can view all companies" ON companies;
DROP POLICY IF EXISTS "Admins can insert companies" ON companies;
DROP POLICY IF EXISTS "Admins can update companies" ON companies;
DROP POLICY IF EXISTS "Admins can delete companies" ON companies;

-- Create new policies with consistent JWT path check
CREATE POLICY "Admins can view all companies"
  ON companies
  FOR SELECT
  TO authenticated
  USING (
    COALESCE(((auth.jwt() -> 'app_metadata'::text) ->> 'is_admin'::text)::boolean, false) = true
  );

CREATE POLICY "Admins can insert companies"
  ON companies
  FOR INSERT
  TO authenticated
  WITH CHECK (
    COALESCE(((auth.jwt() -> 'app_metadata'::text) ->> 'is_admin'::text)::boolean, false) = true
  );

CREATE POLICY "Admins can update companies"
  ON companies
  FOR UPDATE
  TO authenticated
  USING (
    COALESCE(((auth.jwt() -> 'app_metadata'::text) ->> 'is_admin'::text)::boolean, false) = true
  )
  WITH CHECK (
    COALESCE(((auth.jwt() -> 'app_metadata'::text) ->> 'is_admin'::text)::boolean, false) = true
  );

CREATE POLICY "Admins can delete companies"
  ON companies
  FOR DELETE
  TO authenticated
  USING (
    COALESCE(((auth.jwt() -> 'app_metadata'::text) ->> 'is_admin'::text)::boolean, false) = true
  );