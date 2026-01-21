/*
  # Add Admin RLS Policies for Orders Management

  1. Changes
    - Add admin SELECT policy for orders table (view all orders)
    - Add admin UPDATE policy for orders table (update any order)
    - Add admin SELECT policy for order_items table (view all order items)
    - Add admin UPDATE policy for order_items table (update any order item)
  
  2. Security
    - Policies check `is_admin` flag from JWT token (auth.jwt())
    - Only authenticated users with is_admin = true can access
    - Existing user policies remain unchanged
  
  3. Notes
    - Admins can now view and manage all orders
    - Regular users still only see their own orders
    - Uses JWT-based admin check to avoid RLS recursion
*/

-- Add admin SELECT policy for orders
CREATE POLICY "Admins can view all orders via JWT"
  ON orders
  FOR SELECT
  TO authenticated
  USING (
    ((auth.jwt() ->> 'is_admin')::boolean = true)
  );

-- Add admin UPDATE policy for orders
CREATE POLICY "Admins can update all orders via JWT"
  ON orders
  FOR UPDATE
  TO authenticated
  USING (
    ((auth.jwt() ->> 'is_admin')::boolean = true)
  )
  WITH CHECK (
    ((auth.jwt() ->> 'is_admin')::boolean = true)
  );

-- Add admin SELECT policy for order_items
CREATE POLICY "Admins can view all order items via JWT"
  ON order_items
  FOR SELECT
  TO authenticated
  USING (
    ((auth.jwt() ->> 'is_admin')::boolean = true)
  );

-- Add admin UPDATE policy for order_items
CREATE POLICY "Admins can update all order items via JWT"
  ON order_items
  FOR UPDATE
  TO authenticated
  USING (
    ((auth.jwt() ->> 'is_admin')::boolean = true)
  )
  WITH CHECK (
    ((auth.jwt() ->> 'is_admin')::boolean = true)
  );