/*
  # Fix Asset Management RLS Policies

  This migration updates the RLS policies for asset management tables to use
  the same pattern as other working admin tables, checking the profiles table
  for admin status as a fallback.

  1. Changes
    - Drops existing RLS policies on asset tables
    - Creates new policies that check both JWT app_metadata AND profiles.is_admin
    - This ensures backward compatibility for users whose JWT hasn't been refreshed

  2. Security
    - Still requires authenticated users
    - Checks admin status via two methods for reliability
*/

-- Drop existing policies on asset_businesses
DROP POLICY IF EXISTS "Admins can view all asset businesses" ON asset_businesses;
DROP POLICY IF EXISTS "Admins can insert asset businesses" ON asset_businesses;
DROP POLICY IF EXISTS "Admins can update asset businesses" ON asset_businesses;
DROP POLICY IF EXISTS "Admins can delete asset businesses" ON asset_businesses;

-- Drop existing policies on asset_categories
DROP POLICY IF EXISTS "Admins can view all asset categories" ON asset_categories;
DROP POLICY IF EXISTS "Admins can insert asset categories" ON asset_categories;
DROP POLICY IF EXISTS "Admins can update asset categories" ON asset_categories;
DROP POLICY IF EXISTS "Admins can delete asset categories" ON asset_categories;

-- Drop existing policies on asset_locations
DROP POLICY IF EXISTS "Admins can view all asset locations" ON asset_locations;
DROP POLICY IF EXISTS "Admins can insert asset locations" ON asset_locations;
DROP POLICY IF EXISTS "Admins can update asset locations" ON asset_locations;
DROP POLICY IF EXISTS "Admins can delete asset locations" ON asset_locations;

-- Drop existing policies on assets
DROP POLICY IF EXISTS "Admins can view all assets" ON assets;
DROP POLICY IF EXISTS "Admins can insert assets" ON assets;
DROP POLICY IF EXISTS "Admins can update assets" ON assets;
DROP POLICY IF EXISTS "Admins can delete assets" ON assets;

-- Drop existing policies on asset_assignments
DROP POLICY IF EXISTS "Admins can view all asset assignments" ON asset_assignments;
DROP POLICY IF EXISTS "Admins can insert asset assignments" ON asset_assignments;
DROP POLICY IF EXISTS "Admins can update asset assignments" ON asset_assignments;
DROP POLICY IF EXISTS "Admins can delete asset assignments" ON asset_assignments;

-- Drop existing policies on asset_history
DROP POLICY IF EXISTS "Admins can view all asset history" ON asset_history;
DROP POLICY IF EXISTS "Admins can insert asset history" ON asset_history;

-- Helper function to check if user is admin (checks both JWT and profiles table)
CREATE OR REPLACE FUNCTION is_admin_user()
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT COALESCE(
    (auth.jwt() -> 'app_metadata' ->> 'is_admin')::boolean,
    (SELECT is_admin FROM profiles WHERE id = auth.uid()),
    false
  );
$$;

-- Create new policies for asset_businesses
CREATE POLICY "Admins can view asset businesses"
  ON asset_businesses FOR SELECT
  TO authenticated
  USING (is_admin_user());

CREATE POLICY "Admins can insert asset businesses"
  ON asset_businesses FOR INSERT
  TO authenticated
  WITH CHECK (is_admin_user());

CREATE POLICY "Admins can update asset businesses"
  ON asset_businesses FOR UPDATE
  TO authenticated
  USING (is_admin_user())
  WITH CHECK (is_admin_user());

CREATE POLICY "Admins can delete asset businesses"
  ON asset_businesses FOR DELETE
  TO authenticated
  USING (is_admin_user());

-- Create new policies for asset_categories
CREATE POLICY "Admins can view asset categories"
  ON asset_categories FOR SELECT
  TO authenticated
  USING (is_admin_user());

CREATE POLICY "Admins can insert asset categories"
  ON asset_categories FOR INSERT
  TO authenticated
  WITH CHECK (is_admin_user());

CREATE POLICY "Admins can update asset categories"
  ON asset_categories FOR UPDATE
  TO authenticated
  USING (is_admin_user())
  WITH CHECK (is_admin_user());

CREATE POLICY "Admins can delete asset categories"
  ON asset_categories FOR DELETE
  TO authenticated
  USING (is_admin_user());

-- Create new policies for asset_locations
CREATE POLICY "Admins can view asset locations"
  ON asset_locations FOR SELECT
  TO authenticated
  USING (is_admin_user());

CREATE POLICY "Admins can insert asset locations"
  ON asset_locations FOR INSERT
  TO authenticated
  WITH CHECK (is_admin_user());

CREATE POLICY "Admins can update asset locations"
  ON asset_locations FOR UPDATE
  TO authenticated
  USING (is_admin_user())
  WITH CHECK (is_admin_user());

CREATE POLICY "Admins can delete asset locations"
  ON asset_locations FOR DELETE
  TO authenticated
  USING (is_admin_user());

-- Create new policies for assets
CREATE POLICY "Admins can view assets"
  ON assets FOR SELECT
  TO authenticated
  USING (is_admin_user());

CREATE POLICY "Admins can insert assets"
  ON assets FOR INSERT
  TO authenticated
  WITH CHECK (is_admin_user());

CREATE POLICY "Admins can update assets"
  ON assets FOR UPDATE
  TO authenticated
  USING (is_admin_user())
  WITH CHECK (is_admin_user());

CREATE POLICY "Admins can delete assets"
  ON assets FOR DELETE
  TO authenticated
  USING (is_admin_user());

-- Create new policies for asset_assignments
CREATE POLICY "Admins can view asset assignments"
  ON asset_assignments FOR SELECT
  TO authenticated
  USING (is_admin_user());

CREATE POLICY "Admins can insert asset assignments"
  ON asset_assignments FOR INSERT
  TO authenticated
  WITH CHECK (is_admin_user());

CREATE POLICY "Admins can update asset assignments"
  ON asset_assignments FOR UPDATE
  TO authenticated
  USING (is_admin_user())
  WITH CHECK (is_admin_user());

CREATE POLICY "Admins can delete asset assignments"
  ON asset_assignments FOR DELETE
  TO authenticated
  USING (is_admin_user());

-- Create new policies for asset_history
CREATE POLICY "Admins can view asset history"
  ON asset_history FOR SELECT
  TO authenticated
  USING (is_admin_user());

CREATE POLICY "Admins can insert asset history"
  ON asset_history FOR INSERT
  TO authenticated
  WITH CHECK (is_admin_user());

-- Force PostgREST to reload schema
NOTIFY pgrst, 'reload schema';