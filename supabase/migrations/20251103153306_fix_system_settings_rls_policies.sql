/*
  # Fix System Settings RLS Policies

  1. Problem
    - Current policies query profiles table which can cause recursion issues
    - Version should be readable by all authenticated users, not just admins
    - Only write operations need admin checks

  2. Solution
    - Allow all authenticated users to read settings
    - Use JWT-based admin checks for write operations to avoid recursion
    - This prevents infinite recursion while maintaining security

  3. Security
    - All authenticated users can read settings (needed for version display)
    - Only admins can modify settings (checked via JWT claims)
    - Admin status is stored in JWT and cannot be modified by users
*/

-- Drop existing policies that may cause recursion
DROP POLICY IF EXISTS "Admins can read all settings" ON system_settings;
DROP POLICY IF EXISTS "Admins can insert settings" ON system_settings;
DROP POLICY IF EXISTS "Admins can update settings" ON system_settings;

-- Allow all authenticated users to read settings
CREATE POLICY "Authenticated users can read settings"
  ON system_settings
  FOR SELECT
  TO authenticated
  USING (true);

-- Only admins can insert settings (using JWT to avoid recursion)
CREATE POLICY "Admins can insert settings via JWT"
  ON system_settings
  FOR INSERT
  TO authenticated
  WITH CHECK (
    (auth.jwt()->>'is_admin')::boolean = true
  );

-- Only admins can update settings (using JWT to avoid recursion)
CREATE POLICY "Admins can update settings via JWT"
  ON system_settings
  FOR UPDATE
  TO authenticated
  USING (
    (auth.jwt()->>'is_admin')::boolean = true
  )
  WITH CHECK (
    (auth.jwt()->>'is_admin')::boolean = true
  );