/*
  # Fix Infinite Recursion in Profiles RLS Policies

  1. Problem
    - The "Admins can read all profiles" policy creates infinite recursion
    - It checks profiles.is_admin by querying the profiles table
    - This triggers the same policy again, causing infinite loop

  2. Solution
    - Drop the recursive policy that queries profiles table
    - Keep only JWT-based policies that use auth.jwt()
    - JWT checks don't require database queries and avoid recursion

  3. Changes
    - Drop "Admins can read all profiles" (recursive)
    - Keep "Admins can view all profiles via JWT" (non-recursive)
    - Drop similar recursive policies from orders table
    - Add JWT-based policies for orders table
*/

-- Drop the recursive profile policy
DROP POLICY IF EXISTS "Admins can read all profiles" ON profiles;

-- Drop recursive policies from orders table
DROP POLICY IF EXISTS "Admins can read all orders" ON orders;
DROP POLICY IF EXISTS "Admins can update all orders" ON orders;

-- Add JWT-based policies for orders (non-recursive)
CREATE POLICY "Admins can view all orders via JWT"
  ON orders FOR SELECT
  TO authenticated
  USING (((auth.jwt() ->> 'is_admin')::boolean = true));

CREATE POLICY "Admins can update all orders via JWT"
  ON orders FOR UPDATE
  TO authenticated
  USING (((auth.jwt() ->> 'is_admin')::boolean = true))
  WITH CHECK (((auth.jwt() ->> 'is_admin')::boolean = true));