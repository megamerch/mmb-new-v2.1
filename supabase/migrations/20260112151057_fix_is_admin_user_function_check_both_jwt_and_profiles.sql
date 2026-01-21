/*
  # Fix is_admin_user() Function - Check Both JWT and Profiles

  ## Problem
  The current is_admin_user() function only checks the profiles table for admin status.
  If the JWT app_metadata has is_admin=true but the profiles table doesn't have it synced,
  admin operations like saving QR codes will fail silently due to RLS policies.

  ## Solution
  Update the function to check BOTH:
  1. JWT app_metadata.is_admin (primary check - always available in session)
  2. profiles.is_admin (fallback check)
  
  If EITHER is true, the user is considered an admin.

  ## Security Notes
  - SECURITY DEFINER allows bypassing RLS when checking profiles table
  - search_path is set to prevent search path attacks
  - Function only returns a boolean, no data leakage risk
*/

CREATE OR REPLACE FUNCTION is_admin_user()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT (
    -- Check JWT app_metadata first (most reliable during session)
    COALESCE((current_setting('request.jwt.claims', true)::jsonb -> 'app_metadata' ->> 'is_admin')::boolean, false)
    OR
    -- Fallback: check profiles table
    COALESCE((SELECT is_admin FROM profiles WHERE id = auth.uid()), false)
  );
$$;
