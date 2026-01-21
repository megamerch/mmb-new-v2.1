/*
  # Fix Profiles UPDATE Policy Infinite Recursion
  
  ## Problem
  The current UPDATE policy on profiles causes infinite recursion when querying
  the profiles table from within the profiles policy:
  ```sql
  WITH CHECK (
    is_admin = (SELECT is_admin FROM profiles WHERE id = auth.uid())
  )
  ```
  This creates a circular dependency during updates.
  
  ## Solution
  Create a SECURITY DEFINER helper function that bypasses RLS to fetch
  the original values, then use it in the policy.
  
  ## Security
  - Function uses SECURITY DEFINER to bypass RLS safely
  - Only returns boolean result, no data leakage
  - Ensures users cannot modify is_admin or total_meters_ordered fields
*/

-- Create helper function to check if sensitive fields are unchanged
CREATE OR REPLACE FUNCTION public.check_profile_protected_fields(
  p_user_id uuid,
  p_new_is_admin boolean,
  p_new_total_meters_ordered numeric
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT (
    -- Check that is_admin hasn't changed
    COALESCE(p_new_is_admin, false) = COALESCE((SELECT is_admin FROM profiles WHERE id = p_user_id), false)
    AND
    -- Check that total_meters_ordered hasn't changed
    COALESCE(p_new_total_meters_ordered, 0) = COALESCE((SELECT total_meters_ordered FROM profiles WHERE id = p_user_id), 0)
  );
$$;

-- Drop and recreate the UPDATE policy without recursion
DROP POLICY IF EXISTS "Users can update own profile" ON profiles;

CREATE POLICY "Users can update own profile"
  ON profiles FOR UPDATE
  TO authenticated
  USING ((select auth.uid()) = id)
  WITH CHECK (
    ((select auth.uid()) = id)
    AND public.check_profile_protected_fields(
      (select auth.uid()),
      is_admin,
      total_meters_ordered
    )
  );

-- Ensure admin policy exists for full profile management
DROP POLICY IF EXISTS "Admins can update any profile" ON profiles;

CREATE POLICY "Admins can update any profile"
  ON profiles FOR UPDATE
  TO authenticated
  USING (
    COALESCE((((select auth.jwt()) -> 'app_metadata'::text) ->> 'is_admin'::text)::boolean, false) = true
  )
  WITH CHECK (
    COALESCE((((select auth.jwt()) -> 'app_metadata'::text) ->> 'is_admin'::text)::boolean, false) = true
  );

-- Grant execute on the helper function
GRANT EXECUTE ON FUNCTION public.check_profile_protected_fields(uuid, boolean, numeric) TO authenticated;

-- Notify PostgREST to reload schema cache
NOTIFY pgrst, 'reload schema';