/*
  # Add Admin Policies for Shipping Options Management

  1. Changes
    - Add admin INSERT policy for shipping_options table
    - Add admin UPDATE policy for shipping_options table
    - Add admin DELETE policy for shipping_options table
  
  2. Security
    - Policies check `is_admin` flag from JWT token
    - Only authenticated users with is_admin = true can manage shipping options
    - Existing public SELECT policy remains unchanged
  
  3. Purpose
    - Allows admins to manage shipping options in admin dashboard
    - Regular users can still view active shipping options
*/

-- Add admin INSERT policy for shipping_options
CREATE POLICY "Admins can insert shipping options via JWT"
  ON shipping_options
  FOR INSERT
  TO authenticated
  WITH CHECK (
    ((auth.jwt() ->> 'is_admin')::boolean = true)
  );

-- Add admin UPDATE policy for shipping_options
CREATE POLICY "Admins can update shipping options via JWT"
  ON shipping_options
  FOR UPDATE
  TO authenticated
  USING (
    ((auth.jwt() ->> 'is_admin')::boolean = true)
  )
  WITH CHECK (
    ((auth.jwt() ->> 'is_admin')::boolean = true)
  );

-- Add admin DELETE policy for shipping_options
CREATE POLICY "Admins can delete shipping options via JWT"
  ON shipping_options
  FOR DELETE
  TO authenticated
  USING (
    ((auth.jwt() ->> 'is_admin')::boolean = true)
  );