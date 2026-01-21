/*
  # Fix is_admin_user function with SECURITY DEFINER

  This migration recreates the is_admin_user() function with SECURITY DEFINER
  to bypass RLS when checking admin status.

  1. Changes
    - Uses CREATE OR REPLACE to avoid dropping dependencies
    - Function now uses SECURITY DEFINER to bypass RLS
    - Checks profiles table directly for admin status
*/

CREATE OR REPLACE FUNCTION is_admin_user()
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT COALESCE(
    (SELECT is_admin FROM profiles WHERE id = auth.uid()),
    false
  );
$$;