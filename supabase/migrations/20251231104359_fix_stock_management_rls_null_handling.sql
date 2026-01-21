/*
  # Fix Stock Management RLS Policies - Proper NULL Handling

  1. Problem
    - Policies using ::boolean cast may fail if is_admin claim is NULL
    - Need to use COALESCE to handle missing claims gracefully

  2. Changes
    - Drop and recreate all stock management policies
    - Use COALESCE to default NULL values to false
    - Ensures policies work even if JWT claim structure varies

  3. Security
    - Admin-only access remains enforced
    - Missing claims default to false (deny access)
*/

-- Drop existing companies policies
DROP POLICY IF EXISTS "Admins can view all companies" ON companies;
DROP POLICY IF EXISTS "Admins can insert companies" ON companies;
DROP POLICY IF EXISTS "Admins can update companies" ON companies;
DROP POLICY IF EXISTS "Admins can delete companies" ON companies;

-- Drop existing stock_items policies
DROP POLICY IF EXISTS "Admins can view all stock items" ON stock_items;
DROP POLICY IF EXISTS "Admins can insert stock items" ON stock_items;
DROP POLICY IF EXISTS "Admins can update stock items" ON stock_items;
DROP POLICY IF EXISTS "Admins can delete stock items" ON stock_items;

-- Drop existing stock_transactions policies
DROP POLICY IF EXISTS "Admins can view all stock transactions" ON stock_transactions;
DROP POLICY IF EXISTS "Admins can insert stock transactions" ON stock_transactions;
DROP POLICY IF EXISTS "Admins can update stock transactions" ON stock_transactions;
DROP POLICY IF EXISTS "Admins can delete stock transactions" ON stock_transactions;

-- Recreate companies policies with proper NULL handling
CREATE POLICY "Admins can view all companies"
  ON companies FOR SELECT
  TO authenticated
  USING (COALESCE((auth.jwt() -> 'app_metadata' ->> 'is_admin')::boolean, false) = true);

CREATE POLICY "Admins can insert companies"
  ON companies FOR INSERT
  TO authenticated
  WITH CHECK (COALESCE((auth.jwt() -> 'app_metadata' ->> 'is_admin')::boolean, false) = true);

CREATE POLICY "Admins can update companies"
  ON companies FOR UPDATE
  TO authenticated
  USING (COALESCE((auth.jwt() -> 'app_metadata' ->> 'is_admin')::boolean, false) = true)
  WITH CHECK (COALESCE((auth.jwt() -> 'app_metadata' ->> 'is_admin')::boolean, false) = true);

CREATE POLICY "Admins can delete companies"
  ON companies FOR DELETE
  TO authenticated
  USING (COALESCE((auth.jwt() -> 'app_metadata' ->> 'is_admin')::boolean, false) = true);

-- Recreate stock_items policies with proper NULL handling
CREATE POLICY "Admins can view all stock items"
  ON stock_items FOR SELECT
  TO authenticated
  USING (COALESCE((auth.jwt() -> 'app_metadata' ->> 'is_admin')::boolean, false) = true);

CREATE POLICY "Admins can insert stock items"
  ON stock_items FOR INSERT
  TO authenticated
  WITH CHECK (COALESCE((auth.jwt() -> 'app_metadata' ->> 'is_admin')::boolean, false) = true);

CREATE POLICY "Admins can update stock items"
  ON stock_items FOR UPDATE
  TO authenticated
  USING (COALESCE((auth.jwt() -> 'app_metadata' ->> 'is_admin')::boolean, false) = true)
  WITH CHECK (COALESCE((auth.jwt() -> 'app_metadata' ->> 'is_admin')::boolean, false) = true);

CREATE POLICY "Admins can delete stock items"
  ON stock_items FOR DELETE
  TO authenticated
  USING (COALESCE((auth.jwt() -> 'app_metadata' ->> 'is_admin')::boolean, false) = true);

-- Recreate stock_transactions policies with proper NULL handling
CREATE POLICY "Admins can view all stock transactions"
  ON stock_transactions FOR SELECT
  TO authenticated
  USING (COALESCE((auth.jwt() -> 'app_metadata' ->> 'is_admin')::boolean, false) = true);

CREATE POLICY "Admins can insert stock transactions"
  ON stock_transactions FOR INSERT
  TO authenticated
  WITH CHECK (COALESCE((auth.jwt() -> 'app_metadata' ->> 'is_admin')::boolean, false) = true);

CREATE POLICY "Admins can update stock transactions"
  ON stock_transactions FOR UPDATE
  TO authenticated
  USING (COALESCE((auth.jwt() -> 'app_metadata' ->> 'is_admin')::boolean, false) = true)
  WITH CHECK (COALESCE((auth.jwt() -> 'app_metadata' ->> 'is_admin')::boolean, false) = true);

CREATE POLICY "Admins can delete stock transactions"
  ON stock_transactions FOR DELETE
  TO authenticated
  USING (COALESCE((auth.jwt() -> 'app_metadata' ->> 'is_admin')::boolean, false) = true);

-- Force PostgREST to reload schema cache
NOTIFY pgrst, 'reload schema';