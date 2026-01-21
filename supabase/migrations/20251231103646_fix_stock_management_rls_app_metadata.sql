/*
  # Fix Stock Management RLS Policies - Use app_metadata

  1. Problem
    - Policies were checking user_metadata for is_admin flag
    - The is_admin flag is actually stored in app_metadata
    - This caused all admin operations to fail silently

  2. Changes
    - Drop existing policies that use user_metadata
    - Recreate policies using app_metadata path
    - Affects: companies, stock_items, stock_transactions tables

  3. Security
    - Admin-only access remains enforced
    - Now correctly reads from app_metadata where is_admin is stored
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

-- Recreate companies policies with app_metadata
CREATE POLICY "Admins can view all companies"
  ON companies FOR SELECT
  TO authenticated
  USING ((auth.jwt() -> 'app_metadata' ->> 'is_admin')::boolean = true);

CREATE POLICY "Admins can insert companies"
  ON companies FOR INSERT
  TO authenticated
  WITH CHECK ((auth.jwt() -> 'app_metadata' ->> 'is_admin')::boolean = true);

CREATE POLICY "Admins can update companies"
  ON companies FOR UPDATE
  TO authenticated
  USING ((auth.jwt() -> 'app_metadata' ->> 'is_admin')::boolean = true)
  WITH CHECK ((auth.jwt() -> 'app_metadata' ->> 'is_admin')::boolean = true);

CREATE POLICY "Admins can delete companies"
  ON companies FOR DELETE
  TO authenticated
  USING ((auth.jwt() -> 'app_metadata' ->> 'is_admin')::boolean = true);

-- Recreate stock_items policies with app_metadata
CREATE POLICY "Admins can view all stock items"
  ON stock_items FOR SELECT
  TO authenticated
  USING ((auth.jwt() -> 'app_metadata' ->> 'is_admin')::boolean = true);

CREATE POLICY "Admins can insert stock items"
  ON stock_items FOR INSERT
  TO authenticated
  WITH CHECK ((auth.jwt() -> 'app_metadata' ->> 'is_admin')::boolean = true);

CREATE POLICY "Admins can update stock items"
  ON stock_items FOR UPDATE
  TO authenticated
  USING ((auth.jwt() -> 'app_metadata' ->> 'is_admin')::boolean = true)
  WITH CHECK ((auth.jwt() -> 'app_metadata' ->> 'is_admin')::boolean = true);

CREATE POLICY "Admins can delete stock items"
  ON stock_items FOR DELETE
  TO authenticated
  USING ((auth.jwt() -> 'app_metadata' ->> 'is_admin')::boolean = true);

-- Recreate stock_transactions policies with app_metadata
CREATE POLICY "Admins can view all stock transactions"
  ON stock_transactions FOR SELECT
  TO authenticated
  USING ((auth.jwt() -> 'app_metadata' ->> 'is_admin')::boolean = true);

CREATE POLICY "Admins can insert stock transactions"
  ON stock_transactions FOR INSERT
  TO authenticated
  WITH CHECK ((auth.jwt() -> 'app_metadata' ->> 'is_admin')::boolean = true);

CREATE POLICY "Admins can update stock transactions"
  ON stock_transactions FOR UPDATE
  TO authenticated
  USING ((auth.jwt() -> 'app_metadata' ->> 'is_admin')::boolean = true)
  WITH CHECK ((auth.jwt() -> 'app_metadata' ->> 'is_admin')::boolean = true);

CREATE POLICY "Admins can delete stock transactions"
  ON stock_transactions FOR DELETE
  TO authenticated
  USING ((auth.jwt() -> 'app_metadata' ->> 'is_admin')::boolean = true);