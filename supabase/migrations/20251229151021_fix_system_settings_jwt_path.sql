/*
  # Fix System Settings RLS Policy JWT Path

  1. Problem
    - Admin RLS policies check `auth.jwt() ->> 'is_admin'` (top level)
    - But the is_admin flag is stored in `app_metadata` object
    - Should check `auth.jwt() -> 'app_metadata' ->> 'is_admin'`

  2. Changes
    - Drop existing admin policies for system_settings table
    - Recreate with correct JWT path for app_metadata
*/

-- Drop existing admin policies
DROP POLICY IF EXISTS "Admins can insert settings" ON system_settings;
DROP POLICY IF EXISTS "Admins can update settings" ON system_settings;

-- Recreate with correct JWT path
CREATE POLICY "Admins can insert settings"
  ON system_settings
  FOR INSERT
  TO authenticated
  WITH CHECK (
    ((auth.jwt() -> 'app_metadata' ->> 'is_admin')::boolean = true)
  );

CREATE POLICY "Admins can update settings"
  ON system_settings
  FOR UPDATE
  TO authenticated
  USING (
    ((auth.jwt() -> 'app_metadata' ->> 'is_admin')::boolean = true)
  )
  WITH CHECK (
    ((auth.jwt() -> 'app_metadata' ->> 'is_admin')::boolean = true)
  );