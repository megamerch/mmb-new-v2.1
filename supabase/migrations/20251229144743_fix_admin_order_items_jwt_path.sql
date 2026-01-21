/*
  # Fix Admin Order Items RLS Policy JWT Path

  1. Problem
    - Admin SELECT policy checks wrong JWT path
    - Missing admin UPDATE policy for printer/choke/eclosion assignments

  2. Changes
    - Drop existing admin policy
    - Recreate SELECT with correct JWT path
    - Add UPDATE policy for admins
*/

-- Drop existing admin policy
DROP POLICY IF EXISTS "Admins can view all order items via JWT" ON order_items;

-- Recreate SELECT with correct JWT path
CREATE POLICY "Admins can view all order items via JWT"
  ON order_items
  FOR SELECT
  TO authenticated
  USING (
    ((auth.jwt() -> 'app_metadata' ->> 'is_admin')::boolean = true)
  );

-- Add UPDATE policy for admins
CREATE POLICY "Admins can update all order items via JWT"
  ON order_items
  FOR UPDATE
  TO authenticated
  USING (
    ((auth.jwt() -> 'app_metadata' ->> 'is_admin')::boolean = true)
  )
  WITH CHECK (
    ((auth.jwt() -> 'app_metadata' ->> 'is_admin')::boolean = true)
  );