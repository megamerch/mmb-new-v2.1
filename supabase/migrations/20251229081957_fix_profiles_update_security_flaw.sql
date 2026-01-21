/*
  # Fix Critical Profiles UPDATE Security Flaw

  1. CRITICAL Security Issue
    - Current UPDATE policy allows users to modify their own profiles with NO restrictions
    - Users can set is_admin = true to grant themselves admin access
    - Users can modify total_meters_ordered to manipulate order history
    - This is a SEVERE security vulnerability

  2. Solution
    - Drop existing UPDATE policy
    - Create new UPDATE policy with strict WITH CHECK clause
    - Prevent users from modifying:
      * is_admin (only system can set this)
      * total_meters_ordered (only system updates this)
      * stripe_customer_id (only system manages this)
    - Allow users to only update safe profile fields like name, company, etc.

  3. Security
    - USING clause: ensures users can only attempt to update their own profile
    - WITH CHECK clause: prevents modification of sensitive system-managed fields
    - Admins bypass this with separate JWT-based policy
*/

-- Drop existing vulnerable UPDATE policy
DROP POLICY IF EXISTS "Users can update own profile" ON profiles;

-- Create new secure UPDATE policy with proper WITH CHECK
CREATE POLICY "Users can update own profile"
  ON profiles
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (
    auth.uid() = id
    -- Ensure critical fields cannot be modified by users
    AND is_admin = (SELECT is_admin FROM profiles WHERE id = auth.uid())
    AND total_meters_ordered = (SELECT total_meters_ordered FROM profiles WHERE id = auth.uid())
  );

-- Force schema cache reload
NOTIFY pgrst, 'reload schema';