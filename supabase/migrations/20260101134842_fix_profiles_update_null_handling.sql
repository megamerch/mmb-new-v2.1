/*
  # Fix Profiles UPDATE Policy NULL Handling

  1. Problem
    - New users have NULL values for total_meters_ordered
    - The WITH CHECK clause uses = comparison which fails for NULL values
    - In SQL, NULL = NULL evaluates to NULL (not TRUE), causing updates to fail
    - This prevents new users from updating their profile in Settings

  2. Solution
    - Use IS NOT DISTINCT FROM instead of = for NULL-safe comparison
    - This operator treats NULL = NULL as TRUE
    - Ensures updates work for both NULL and non-NULL values

  3. Security
    - Still prevents users from modifying is_admin
    - Still prevents users from modifying total_meters_ordered
    - Allows updates when these fields are NULL (for new users)
*/

-- Drop existing policy
DROP POLICY IF EXISTS "Users can update own profile" ON profiles;

-- Create new policy with NULL-safe comparison
CREATE POLICY "Users can update own profile"
  ON profiles
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (
    auth.uid() = id
    -- Ensure critical fields cannot be modified by users (NULL-safe comparison)
    AND is_admin IS NOT DISTINCT FROM (SELECT is_admin FROM profiles WHERE id = auth.uid())
    AND total_meters_ordered IS NOT DISTINCT FROM (SELECT total_meters_ordered FROM profiles WHERE id = auth.uid())
  );

-- Force schema cache reload
NOTIFY pgrst, 'reload schema';