/*
  # Fix is_admin_user() Function with SECURITY DEFINER

  ## Problem
  The is_admin_user() function queries the profiles table to check admin status,
  but RLS on profiles can block this query during policy evaluation, causing
  QR code saves and other admin operations to fail.

  ## Solution
  Use CREATE OR REPLACE to update the function with SECURITY DEFINER
  without dropping it (preserves dependent policies).

  ## Security Notes
  - SECURITY DEFINER functions run with the privileges of the function owner
  - search_path is set to prevent search path attacks
  - Function only returns a boolean, no data leakage
*/

-- Recreate the function with SECURITY DEFINER to bypass RLS
-- Using CREATE OR REPLACE to preserve dependent policies
CREATE OR REPLACE FUNCTION is_admin_user()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    (SELECT is_admin FROM profiles WHERE id = auth.uid()),
    false
  );
$$;
