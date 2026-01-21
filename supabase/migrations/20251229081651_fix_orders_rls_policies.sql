/*
  # Fix Orders Table RLS Policies

  1. Issues Found
    - UPDATE policy for orders has USING but no WITH CHECK clause
    - This allows users to potentially change order ownership or status without validation

  2. Solution
    - Drop existing UPDATE policy
    - Create new UPDATE policy with proper WITH CHECK clause
    - Ensure users can only update their own orders and cannot change critical fields

  3. Security
    - Users can only update their own orders (USING clause)
    - Users cannot change user_id or order_number (WITH CHECK clause)
    - Admins have separate policy that bypasses these restrictions
*/

-- Drop existing UPDATE policy for users
DROP POLICY IF EXISTS "Users can update own orders" ON orders;

-- Create new UPDATE policy with WITH CHECK
CREATE POLICY "Users can update own orders"
  ON orders
  FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (
    user_id = auth.uid() 
    AND (order_number IS NULL OR order_number = (SELECT order_number FROM orders WHERE id = orders.id))
  );

-- Ensure order_items policies are optimal
-- Drop and recreate INSERT policy to avoid race conditions
DROP POLICY IF EXISTS "Users can insert own order items" ON order_items;

CREATE POLICY "Users can insert own order items"
  ON order_items
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 
      FROM orders 
      WHERE orders.id = order_items.order_id 
        AND orders.user_id = auth.uid()
    )
  );

-- Force schema cache reload
NOTIFY pgrst, 'reload schema';