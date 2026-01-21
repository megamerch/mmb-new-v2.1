/*
  # Fix Infinite Recursion in Order Items RLS Policies

  1. Problem
    - The "Admins can read all order items" policy creates infinite recursion
    - It checks profiles.is_admin by querying the profiles table
    - This triggers profile policies which can cause infinite loop

  2. Solution
    - Drop the recursive policy that queries profiles table
    - Add JWT-based policy that uses auth.jwt()
    - JWT checks don't require database queries and avoid recursion

  3. Changes
    - Drop "Admins can read all order items" (recursive)
    - Add "Admins can view all order items via JWT" (non-recursive)
*/

-- Drop the recursive policy
DROP POLICY IF EXISTS "Admins can read all order items" ON order_items;

-- Add JWT-based policy (non-recursive)
CREATE POLICY "Admins can view all order items via JWT"
  ON order_items FOR SELECT
  TO authenticated
  USING (((auth.jwt() ->> 'is_admin')::boolean = true));