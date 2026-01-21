/*
  # Fix RLS Policy Performance Issues
  
  1. Performance Optimization
    - Replace all `auth.uid()` with `(select auth.uid())`
    - Replace all `auth.jwt()` with `(select auth.jwt())`
    - This prevents re-evaluation of these functions for each row, improving query performance at scale
    
  2. Tables Updated
    - profiles
    - orders
    - order_items
    - customer_feedback
    - saved_calculations
    - saved_addresses
    - saved_files
    - user_folders
    - file_tags
    - file_tag_assignments
    - qr_code_drafts
    - stripe_customers
    - admin_files
    - companies
    - shipping_options
    - stock_items
    - stock_transactions
    - system_settings
    
  3. Notes
    - All policies maintain the same logic, only optimized for performance
    - Policies using `is_admin_user()` function are already optimized
*/

-- ============================================================================
-- PROFILES TABLE
-- ============================================================================

DROP POLICY IF EXISTS "Users can insert own profile" ON profiles;
DROP POLICY IF EXISTS "Users can read own profile" ON profiles;
DROP POLICY IF EXISTS "Users can update own profile" ON profiles;

CREATE POLICY "Users can insert own profile"
  ON profiles FOR INSERT
  TO authenticated
  WITH CHECK ((select auth.uid()) = id);

CREATE POLICY "Users can read own profile"
  ON profiles FOR SELECT
  TO authenticated
  USING ((select auth.uid()) = id);

CREATE POLICY "Users can update own profile"
  ON profiles FOR UPDATE
  TO authenticated
  USING ((select auth.uid()) = id)
  WITH CHECK (
    ((select auth.uid()) = id) 
    AND (NOT (is_admin IS DISTINCT FROM (SELECT profiles_1.is_admin FROM profiles profiles_1 WHERE profiles_1.id = (select auth.uid())))) 
    AND (NOT (total_meters_ordered IS DISTINCT FROM (SELECT profiles_1.total_meters_ordered FROM profiles profiles_1 WHERE profiles_1.id = (select auth.uid()))))
  );

-- ============================================================================
-- ORDERS TABLE
-- ============================================================================

DROP POLICY IF EXISTS "Users can insert own orders" ON orders;
DROP POLICY IF EXISTS "Users can read own orders" ON orders;
DROP POLICY IF EXISTS "Users can update own orders" ON orders;
DROP POLICY IF EXISTS "Admins can view all orders via JWT" ON orders;
DROP POLICY IF EXISTS "Admins can update all orders via JWT" ON orders;

CREATE POLICY "Users can insert own orders"
  ON orders FOR INSERT
  TO authenticated
  WITH CHECK (user_id = (select auth.uid()));

CREATE POLICY "Users can read own orders"
  ON orders FOR SELECT
  TO authenticated
  USING (user_id = (select auth.uid()));

CREATE POLICY "Users can update own orders"
  ON orders FOR UPDATE
  TO authenticated
  USING (user_id = (select auth.uid()))
  WITH CHECK (
    (user_id = (select auth.uid())) 
    AND ((order_number IS NULL) OR (order_number = (SELECT orders_1.order_number FROM orders orders_1 WHERE orders_1.id = orders_1.id)))
  );

CREATE POLICY "Admins can view all orders via JWT"
  ON orders FOR SELECT
  TO authenticated
  USING (((((select auth.jwt()) -> 'app_metadata'::text) ->> 'is_admin'::text))::boolean = true);

CREATE POLICY "Admins can update all orders via JWT"
  ON orders FOR UPDATE
  TO authenticated
  USING (((((select auth.jwt()) -> 'app_metadata'::text) ->> 'is_admin'::text))::boolean = true)
  WITH CHECK (((((select auth.jwt()) -> 'app_metadata'::text) ->> 'is_admin'::text))::boolean = true);

-- ============================================================================
-- ORDER_ITEMS TABLE
-- ============================================================================

DROP POLICY IF EXISTS "Users can insert own order items" ON order_items;
DROP POLICY IF EXISTS "Users can read own order items" ON order_items;
DROP POLICY IF EXISTS "Admins can view all order items via JWT" ON order_items;
DROP POLICY IF EXISTS "Admins can update all order items via JWT" ON order_items;

CREATE POLICY "Users can insert own order items"
  ON order_items FOR INSERT
  TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM orders WHERE orders.id = order_items.order_id AND orders.user_id = (select auth.uid())));

CREATE POLICY "Users can read own order items"
  ON order_items FOR SELECT
  TO authenticated
  USING (EXISTS (SELECT 1 FROM orders WHERE orders.id = order_items.order_id AND orders.user_id = (select auth.uid())));

CREATE POLICY "Admins can view all order items via JWT"
  ON order_items FOR SELECT
  TO authenticated
  USING (((((select auth.jwt()) -> 'app_metadata'::text) ->> 'is_admin'::text))::boolean = true);

CREATE POLICY "Admins can update all order items via JWT"
  ON order_items FOR UPDATE
  TO authenticated
  USING (((((select auth.jwt()) -> 'app_metadata'::text) ->> 'is_admin'::text))::boolean = true)
  WITH CHECK (((((select auth.jwt()) -> 'app_metadata'::text) ->> 'is_admin'::text))::boolean = true);

-- ============================================================================
-- CUSTOMER_FEEDBACK TABLE
-- ============================================================================

DROP POLICY IF EXISTS "Users can insert own feedback" ON customer_feedback;
DROP POLICY IF EXISTS "Users can view own feedback" ON customer_feedback;
DROP POLICY IF EXISTS "Admins can view all feedback" ON customer_feedback;
DROP POLICY IF EXISTS "Admins can update all feedback" ON customer_feedback;
DROP POLICY IF EXISTS "Admins can delete feedback" ON customer_feedback;

CREATE POLICY "Users can insert own feedback"
  ON customer_feedback FOR INSERT
  TO authenticated
  WITH CHECK ((select auth.uid()) = user_id);

CREATE POLICY "Users can view own feedback"
  ON customer_feedback FOR SELECT
  TO authenticated
  USING ((select auth.uid()) = user_id);

CREATE POLICY "Admins can view all feedback"
  ON customer_feedback FOR SELECT
  TO authenticated
  USING (COALESCE((((select auth.jwt()) -> 'app_metadata'::text) ->> 'is_admin'::text)::boolean, false) = true);

CREATE POLICY "Admins can update all feedback"
  ON customer_feedback FOR UPDATE
  TO authenticated
  USING (COALESCE((((select auth.jwt()) -> 'app_metadata'::text) ->> 'is_admin'::text)::boolean, false) = true)
  WITH CHECK (COALESCE((((select auth.jwt()) -> 'app_metadata'::text) ->> 'is_admin'::text)::boolean, false) = true);

CREATE POLICY "Admins can delete feedback"
  ON customer_feedback FOR DELETE
  TO authenticated
  USING (COALESCE((((select auth.jwt()) -> 'app_metadata'::text) ->> 'is_admin'::text)::boolean, false) = true);

-- ============================================================================
-- SAVED_CALCULATIONS TABLE
-- ============================================================================

DROP POLICY IF EXISTS "Users can create calculations" ON saved_calculations;
DROP POLICY IF EXISTS "Users can view own calculations" ON saved_calculations;
DROP POLICY IF EXISTS "Users can update own calculations" ON saved_calculations;
DROP POLICY IF EXISTS "Users can delete own calculations" ON saved_calculations;
DROP POLICY IF EXISTS "Admins can view all calculations" ON saved_calculations;

CREATE POLICY "Users can create calculations"
  ON saved_calculations FOR INSERT
  TO authenticated
  WITH CHECK ((select auth.uid()) = user_id);

CREATE POLICY "Users can view own calculations"
  ON saved_calculations FOR SELECT
  TO authenticated
  USING ((select auth.uid()) = user_id);

CREATE POLICY "Users can update own calculations"
  ON saved_calculations FOR UPDATE
  TO authenticated
  USING ((select auth.uid()) = user_id)
  WITH CHECK ((select auth.uid()) = user_id);

CREATE POLICY "Users can delete own calculations"
  ON saved_calculations FOR DELETE
  TO authenticated
  USING ((select auth.uid()) = user_id);

CREATE POLICY "Admins can view all calculations"
  ON saved_calculations FOR SELECT
  TO authenticated
  USING (COALESCE((((select auth.jwt()) -> 'app_metadata'::text) ->> 'is_admin'::text)::boolean, false) = true);

-- ============================================================================
-- SAVED_ADDRESSES TABLE
-- ============================================================================

DROP POLICY IF EXISTS "Users can create own addresses" ON saved_addresses;
DROP POLICY IF EXISTS "Users can view own addresses" ON saved_addresses;
DROP POLICY IF EXISTS "Users can update own addresses" ON saved_addresses;
DROP POLICY IF EXISTS "Users can delete own addresses" ON saved_addresses;
DROP POLICY IF EXISTS "Admins can insert addresses for any user" ON saved_addresses;

CREATE POLICY "Users can create own addresses"
  ON saved_addresses FOR INSERT
  TO authenticated
  WITH CHECK ((select auth.uid()) = user_id);

CREATE POLICY "Users can view own addresses"
  ON saved_addresses FOR SELECT
  TO authenticated
  USING ((select auth.uid()) = user_id);

CREATE POLICY "Users can update own addresses"
  ON saved_addresses FOR UPDATE
  TO authenticated
  USING ((select auth.uid()) = user_id)
  WITH CHECK ((select auth.uid()) = user_id);

CREATE POLICY "Users can delete own addresses"
  ON saved_addresses FOR DELETE
  TO authenticated
  USING ((select auth.uid()) = user_id);

CREATE POLICY "Admins can insert addresses for any user"
  ON saved_addresses FOR INSERT
  TO authenticated
  WITH CHECK (is_admin_user() OR ((select auth.uid()) = user_id));

-- ============================================================================
-- SAVED_FILES TABLE
-- ============================================================================

DROP POLICY IF EXISTS "Users can create own files" ON saved_files;
DROP POLICY IF EXISTS "Users can view own files" ON saved_files;
DROP POLICY IF EXISTS "Users can update own files" ON saved_files;
DROP POLICY IF EXISTS "Users can delete own files" ON saved_files;

CREATE POLICY "Users can create own files"
  ON saved_files FOR INSERT
  TO authenticated
  WITH CHECK (user_id = (select auth.uid()));

CREATE POLICY "Users can view own files"
  ON saved_files FOR SELECT
  TO authenticated
  USING (user_id = (select auth.uid()));

CREATE POLICY "Users can update own files"
  ON saved_files FOR UPDATE
  TO authenticated
  USING (user_id = (select auth.uid()))
  WITH CHECK (user_id = (select auth.uid()));

CREATE POLICY "Users can delete own files"
  ON saved_files FOR DELETE
  TO authenticated
  USING (user_id = (select auth.uid()));

-- ============================================================================
-- USER_FOLDERS TABLE
-- ============================================================================

DROP POLICY IF EXISTS "Users can create own folders" ON user_folders;
DROP POLICY IF EXISTS "Users can view own folders" ON user_folders;
DROP POLICY IF EXISTS "Users can update own folders" ON user_folders;
DROP POLICY IF EXISTS "Users can delete own folders" ON user_folders;

CREATE POLICY "Users can create own folders"
  ON user_folders FOR INSERT
  TO authenticated
  WITH CHECK (user_id = (select auth.uid()));

CREATE POLICY "Users can view own folders"
  ON user_folders FOR SELECT
  TO authenticated
  USING (user_id = (select auth.uid()));

CREATE POLICY "Users can update own folders"
  ON user_folders FOR UPDATE
  TO authenticated
  USING (user_id = (select auth.uid()))
  WITH CHECK (user_id = (select auth.uid()));

CREATE POLICY "Users can delete own folders"
  ON user_folders FOR DELETE
  TO authenticated
  USING (user_id = (select auth.uid()));

-- ============================================================================
-- FILE_TAGS TABLE
-- ============================================================================

DROP POLICY IF EXISTS "Users can create own tags" ON file_tags;
DROP POLICY IF EXISTS "Users can view own tags" ON file_tags;
DROP POLICY IF EXISTS "Users can update own tags" ON file_tags;
DROP POLICY IF EXISTS "Users can delete own tags" ON file_tags;

CREATE POLICY "Users can create own tags"
  ON file_tags FOR INSERT
  TO authenticated
  WITH CHECK (user_id = (select auth.uid()));

CREATE POLICY "Users can view own tags"
  ON file_tags FOR SELECT
  TO authenticated
  USING (user_id = (select auth.uid()));

CREATE POLICY "Users can update own tags"
  ON file_tags FOR UPDATE
  TO authenticated
  USING (user_id = (select auth.uid()))
  WITH CHECK (user_id = (select auth.uid()));

CREATE POLICY "Users can delete own tags"
  ON file_tags FOR DELETE
  TO authenticated
  USING (user_id = (select auth.uid()));

-- ============================================================================
-- FILE_TAG_ASSIGNMENTS TABLE
-- ============================================================================

DROP POLICY IF EXISTS "Users can create own file tag assignments" ON file_tag_assignments;
DROP POLICY IF EXISTS "Users can view own file tag assignments" ON file_tag_assignments;
DROP POLICY IF EXISTS "Users can delete own file tag assignments" ON file_tag_assignments;

CREATE POLICY "Users can create own file tag assignments"
  ON file_tag_assignments FOR INSERT
  TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM saved_files WHERE saved_files.id = file_tag_assignments.file_id AND saved_files.user_id = (select auth.uid())));

CREATE POLICY "Users can view own file tag assignments"
  ON file_tag_assignments FOR SELECT
  TO authenticated
  USING (EXISTS (SELECT 1 FROM saved_files WHERE saved_files.id = file_tag_assignments.file_id AND saved_files.user_id = (select auth.uid())));

CREATE POLICY "Users can delete own file tag assignments"
  ON file_tag_assignments FOR DELETE
  TO authenticated
  USING (EXISTS (SELECT 1 FROM saved_files WHERE saved_files.id = file_tag_assignments.file_id AND saved_files.user_id = (select auth.uid())));

-- ============================================================================
-- QR_CODE_DRAFTS TABLE
-- ============================================================================

DROP POLICY IF EXISTS "Users can create own QR code drafts" ON qr_code_drafts;
DROP POLICY IF EXISTS "Users can view own QR code drafts" ON qr_code_drafts;
DROP POLICY IF EXISTS "Users can update own QR code drafts" ON qr_code_drafts;
DROP POLICY IF EXISTS "Users can delete own QR code drafts" ON qr_code_drafts;

CREATE POLICY "Users can create own QR code drafts"
  ON qr_code_drafts FOR INSERT
  TO authenticated
  WITH CHECK ((select auth.uid()) = user_id);

CREATE POLICY "Users can view own QR code drafts"
  ON qr_code_drafts FOR SELECT
  TO authenticated
  USING ((select auth.uid()) = user_id);

CREATE POLICY "Users can update own QR code drafts"
  ON qr_code_drafts FOR UPDATE
  TO authenticated
  USING ((select auth.uid()) = user_id)
  WITH CHECK ((select auth.uid()) = user_id);

CREATE POLICY "Users can delete own QR code drafts"
  ON qr_code_drafts FOR DELETE
  TO authenticated
  USING ((select auth.uid()) = user_id);

-- ============================================================================
-- STRIPE_CUSTOMERS TABLE
-- ============================================================================

DROP POLICY IF EXISTS "Users can insert own stripe customer" ON stripe_customers;
DROP POLICY IF EXISTS "Users can view own stripe customer" ON stripe_customers;
DROP POLICY IF EXISTS "Users can update own stripe customer" ON stripe_customers;

CREATE POLICY "Users can insert own stripe customer"
  ON stripe_customers FOR INSERT
  TO authenticated
  WITH CHECK ((select auth.uid()) = user_id);

CREATE POLICY "Users can view own stripe customer"
  ON stripe_customers FOR SELECT
  TO authenticated
  USING ((select auth.uid()) = user_id);

CREATE POLICY "Users can update own stripe customer"
  ON stripe_customers FOR UPDATE
  TO authenticated
  USING ((select auth.uid()) = user_id)
  WITH CHECK ((select auth.uid()) = user_id);

-- ============================================================================
-- ADMIN_FILES TABLE
-- ============================================================================

DROP POLICY IF EXISTS "Admins can view all admin files" ON admin_files;
DROP POLICY IF EXISTS "Admins can insert admin files" ON admin_files;
DROP POLICY IF EXISTS "Admins can update admin files" ON admin_files;
DROP POLICY IF EXISTS "Admins can delete admin files" ON admin_files;

CREATE POLICY "Admins can view all admin files"
  ON admin_files FOR SELECT
  TO authenticated
  USING (COALESCE((((select auth.jwt()) -> 'app_metadata'::text) ->> 'is_admin'::text)::boolean, false) = true);

CREATE POLICY "Admins can insert admin files"
  ON admin_files FOR INSERT
  TO authenticated
  WITH CHECK (COALESCE((((select auth.jwt()) -> 'app_metadata'::text) ->> 'is_admin'::text)::boolean, false) = true);

CREATE POLICY "Admins can update admin files"
  ON admin_files FOR UPDATE
  TO authenticated
  USING (COALESCE((((select auth.jwt()) -> 'app_metadata'::text) ->> 'is_admin'::text)::boolean, false) = true)
  WITH CHECK (COALESCE((((select auth.jwt()) -> 'app_metadata'::text) ->> 'is_admin'::text)::boolean, false) = true);

CREATE POLICY "Admins can delete admin files"
  ON admin_files FOR DELETE
  TO authenticated
  USING (COALESCE((((select auth.jwt()) -> 'app_metadata'::text) ->> 'is_admin'::text)::boolean, false) = true);

-- ============================================================================
-- COMPANIES TABLE
-- ============================================================================

DROP POLICY IF EXISTS "Admins can view all companies" ON companies;
DROP POLICY IF EXISTS "Admins can insert companies" ON companies;
DROP POLICY IF EXISTS "Admins can update companies" ON companies;
DROP POLICY IF EXISTS "Admins can delete companies" ON companies;

CREATE POLICY "Admins can view all companies"
  ON companies FOR SELECT
  TO authenticated
  USING (COALESCE((((select auth.jwt()) -> 'app_metadata'::text) ->> 'is_admin'::text)::boolean, false) = true);

CREATE POLICY "Admins can insert companies"
  ON companies FOR INSERT
  TO authenticated
  WITH CHECK (COALESCE((((select auth.jwt()) -> 'app_metadata'::text) ->> 'is_admin'::text)::boolean, false) = true);

CREATE POLICY "Admins can update companies"
  ON companies FOR UPDATE
  TO authenticated
  USING (COALESCE((((select auth.jwt()) -> 'app_metadata'::text) ->> 'is_admin'::text)::boolean, false) = true)
  WITH CHECK (COALESCE((((select auth.jwt()) -> 'app_metadata'::text) ->> 'is_admin'::text)::boolean, false) = true);

CREATE POLICY "Admins can delete companies"
  ON companies FOR DELETE
  TO authenticated
  USING (COALESCE((((select auth.jwt()) -> 'app_metadata'::text) ->> 'is_admin'::text)::boolean, false) = true);

-- ============================================================================
-- SHIPPING_OPTIONS TABLE
-- ============================================================================

DROP POLICY IF EXISTS "Admins can read all shipping options" ON shipping_options;
DROP POLICY IF EXISTS "Admins can insert shipping options" ON shipping_options;
DROP POLICY IF EXISTS "Admins can update shipping options" ON shipping_options;
DROP POLICY IF EXISTS "Admins can delete shipping options" ON shipping_options;

CREATE POLICY "Admins can read all shipping options"
  ON shipping_options FOR SELECT
  TO authenticated
  USING (((((select auth.jwt()) -> 'app_metadata'::text) ->> 'is_admin'::text))::boolean = true);

CREATE POLICY "Admins can insert shipping options"
  ON shipping_options FOR INSERT
  TO authenticated
  WITH CHECK (((((select auth.jwt()) -> 'app_metadata'::text) ->> 'is_admin'::text))::boolean = true);

CREATE POLICY "Admins can update shipping options"
  ON shipping_options FOR UPDATE
  TO authenticated
  USING (((((select auth.jwt()) -> 'app_metadata'::text) ->> 'is_admin'::text))::boolean = true)
  WITH CHECK (((((select auth.jwt()) -> 'app_metadata'::text) ->> 'is_admin'::text))::boolean = true);

CREATE POLICY "Admins can delete shipping options"
  ON shipping_options FOR DELETE
  TO authenticated
  USING (((((select auth.jwt()) -> 'app_metadata'::text) ->> 'is_admin'::text))::boolean = true);

-- ============================================================================
-- STOCK_ITEMS TABLE
-- ============================================================================

DROP POLICY IF EXISTS "Admins can view all stock items" ON stock_items;
DROP POLICY IF EXISTS "Admins can insert stock items" ON stock_items;
DROP POLICY IF EXISTS "Admins can update stock items" ON stock_items;
DROP POLICY IF EXISTS "Admins can delete stock items" ON stock_items;

CREATE POLICY "Admins can view all stock items"
  ON stock_items FOR SELECT
  TO authenticated
  USING (COALESCE((((select auth.jwt()) -> 'app_metadata'::text) ->> 'is_admin'::text)::boolean, false) = true);

CREATE POLICY "Admins can insert stock items"
  ON stock_items FOR INSERT
  TO authenticated
  WITH CHECK (COALESCE((((select auth.jwt()) -> 'app_metadata'::text) ->> 'is_admin'::text)::boolean, false) = true);

CREATE POLICY "Admins can update stock items"
  ON stock_items FOR UPDATE
  TO authenticated
  USING (COALESCE((((select auth.jwt()) -> 'app_metadata'::text) ->> 'is_admin'::text)::boolean, false) = true)
  WITH CHECK (COALESCE((((select auth.jwt()) -> 'app_metadata'::text) ->> 'is_admin'::text)::boolean, false) = true);

CREATE POLICY "Admins can delete stock items"
  ON stock_items FOR DELETE
  TO authenticated
  USING (COALESCE((((select auth.jwt()) -> 'app_metadata'::text) ->> 'is_admin'::text)::boolean, false) = true);

-- ============================================================================
-- STOCK_TRANSACTIONS TABLE
-- ============================================================================

DROP POLICY IF EXISTS "Admins can view all stock transactions" ON stock_transactions;
DROP POLICY IF EXISTS "Admins can insert stock transactions" ON stock_transactions;
DROP POLICY IF EXISTS "Admins can update stock transactions" ON stock_transactions;
DROP POLICY IF EXISTS "Admins can delete stock transactions" ON stock_transactions;

CREATE POLICY "Admins can view all stock transactions"
  ON stock_transactions FOR SELECT
  TO authenticated
  USING (COALESCE((((select auth.jwt()) -> 'app_metadata'::text) ->> 'is_admin'::text)::boolean, false) = true);

CREATE POLICY "Admins can insert stock transactions"
  ON stock_transactions FOR INSERT
  TO authenticated
  WITH CHECK (COALESCE((((select auth.jwt()) -> 'app_metadata'::text) ->> 'is_admin'::text)::boolean, false) = true);

CREATE POLICY "Admins can update stock transactions"
  ON stock_transactions FOR UPDATE
  TO authenticated
  USING (COALESCE((((select auth.jwt()) -> 'app_metadata'::text) ->> 'is_admin'::text)::boolean, false) = true)
  WITH CHECK (COALESCE((((select auth.jwt()) -> 'app_metadata'::text) ->> 'is_admin'::text)::boolean, false) = true);

CREATE POLICY "Admins can delete stock transactions"
  ON stock_transactions FOR DELETE
  TO authenticated
  USING (COALESCE((((select auth.jwt()) -> 'app_metadata'::text) ->> 'is_admin'::text)::boolean, false) = true);

-- ============================================================================
-- SYSTEM_SETTINGS TABLE
-- ============================================================================

DROP POLICY IF EXISTS "Admins can insert settings" ON system_settings;
DROP POLICY IF EXISTS "Admins can update settings" ON system_settings;

CREATE POLICY "Admins can insert settings"
  ON system_settings FOR INSERT
  TO authenticated
  WITH CHECK (((((select auth.jwt()) -> 'app_metadata'::text) ->> 'is_admin'::text))::boolean = true);

CREATE POLICY "Admins can update settings"
  ON system_settings FOR UPDATE
  TO authenticated
  USING (((((select auth.jwt()) -> 'app_metadata'::text) ->> 'is_admin'::text))::boolean = true)
  WITH CHECK (((((select auth.jwt()) -> 'app_metadata'::text) ->> 'is_admin'::text))::boolean = true);
