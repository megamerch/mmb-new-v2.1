/*
  # Fix QR Codes RLS Policies
  
  The current policies only check JWT app_metadata for admin status, which may not
  be synced. This migration updates the policies to also check the profiles table
  as a fallback.

  ## Changes
  - Drop existing QR code policies
  - Recreate policies with profiles table check fallback
*/

-- Drop existing policies
DROP POLICY IF EXISTS "Admins can view all QR codes" ON qr_codes;
DROP POLICY IF EXISTS "Admins can insert QR codes" ON qr_codes;
DROP POLICY IF EXISTS "Admins can update QR codes" ON qr_codes;
DROP POLICY IF EXISTS "Admins can delete QR codes" ON qr_codes;
DROP POLICY IF EXISTS "Public can lookup active QR codes by short_code" ON qr_codes;

-- Helper function to check admin status from both JWT and profiles table
CREATE OR REPLACE FUNCTION is_admin_user()
RETURNS boolean AS $$
BEGIN
  RETURN (
    COALESCE((auth.jwt() -> 'app_metadata' ->> 'is_admin')::boolean, false) = true
    OR
    EXISTS (
      SELECT 1 FROM profiles 
      WHERE id = auth.uid() AND is_admin = true
    )
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Recreate policies using the helper function
CREATE POLICY "Admins can view all QR codes"
  ON qr_codes FOR SELECT
  TO authenticated
  USING (is_admin_user());

CREATE POLICY "Admins can insert QR codes"
  ON qr_codes FOR INSERT
  TO authenticated
  WITH CHECK (is_admin_user());

CREATE POLICY "Admins can update QR codes"
  ON qr_codes FOR UPDATE
  TO authenticated
  USING (is_admin_user())
  WITH CHECK (is_admin_user());

CREATE POLICY "Admins can delete QR codes"
  ON qr_codes FOR DELETE
  TO authenticated
  USING (is_admin_user());

-- Public lookup for redirect function (anon users)
CREATE POLICY "Public can lookup active QR codes by short_code"
  ON qr_codes FOR SELECT
  TO anon
  USING (is_active = true);

-- Also fix qr_code_scans policies
DROP POLICY IF EXISTS "Admins can view all scans" ON qr_code_scans;
DROP POLICY IF EXISTS "Service role can insert scans" ON qr_code_scans;

CREATE POLICY "Admins can view all scans"
  ON qr_code_scans FOR SELECT
  TO authenticated
  USING (is_admin_user());

-- Allow inserts from service role (edge function) - no auth check needed
CREATE POLICY "Allow scan inserts"
  ON qr_code_scans FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);
