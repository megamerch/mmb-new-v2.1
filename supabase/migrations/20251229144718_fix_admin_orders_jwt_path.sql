/*
  # Fix Admin Orders RLS Policy JWT Path

  1. Problem
    - Admin RLS policies check `auth.jwt() ->> 'is_admin'` (top level)
    - But the is_admin flag is stored in `app_metadata` object
    - Should check `auth.jwt() -> 'app_metadata' ->> 'is_admin'`

  2. Changes
    - Drop existing admin policies for orders table
    - Recreate with correct JWT path for app_metadata
*/

-- Drop existing admin policies
DROP POLICY IF EXISTS "Admins can view all orders via JWT" ON orders;
DROP POLICY IF EXISTS "Admins can update all orders via JWT" ON orders;

-- Recreate with correct JWT path
CREATE POLICY "Admins can view all orders via JWT"
  ON orders
  FOR SELECT
  TO authenticated
  USING (
    ((auth.jwt() -> 'app_metadata' ->> 'is_admin')::boolean = true)
  );

CREATE POLICY "Admins can update all orders via JWT"
  ON orders
  FOR UPDATE
  TO authenticated
  USING (
    ((auth.jwt() -> 'app_metadata' ->> 'is_admin')::boolean = true)
  )
  WITH CHECK (
    ((auth.jwt() -> 'app_metadata' ->> 'is_admin')::boolean = true)
  );