/*
  # Fix Admin JWT Path in RLS Policies

  ## Problem
  Several RLS policies are using incorrect JWT paths to check for admin status:
  - Some use `auth.jwt() ->> 'is_admin'` (WRONG - checks root level)
  - Some use `auth.jwt() -> 'user_metadata' ->> 'is_admin'` (WRONG - wrong metadata location)
  - Correct path is `auth.jwt() -> 'app_metadata' ->> 'is_admin'`

  ## Tables Affected
  - profiles (2 policies)
  - saved_calculations (1 policy)
  - saved_files (1 policy)
  - user_folders (1 policy)
  - storage.objects (multiple policies)

  ## Changes
  - Drop and recreate policies with correct JWT path
  - Use COALESCE for safe null handling
*/

-- =====================================================
-- FIX PROFILES TABLE POLICIES
-- =====================================================

DROP POLICY IF EXISTS "Admins can view all profiles via JWT" ON profiles;
DROP POLICY IF EXISTS "Admins can update all profiles via JWT" ON profiles;

CREATE POLICY "Admins can view all profiles via JWT"
  ON profiles FOR SELECT
  TO authenticated
  USING (
    COALESCE((auth.jwt() -> 'app_metadata' ->> 'is_admin')::boolean, false) = true
  );

CREATE POLICY "Admins can update all profiles via JWT"
  ON profiles FOR UPDATE
  TO authenticated
  USING (
    COALESCE((auth.jwt() -> 'app_metadata' ->> 'is_admin')::boolean, false) = true
  )
  WITH CHECK (
    COALESCE((auth.jwt() -> 'app_metadata' ->> 'is_admin')::boolean, false) = true
  );

-- =====================================================
-- FIX SAVED_CALCULATIONS TABLE POLICIES
-- =====================================================

DROP POLICY IF EXISTS "Admins can view all calculations" ON saved_calculations;

CREATE POLICY "Admins can view all calculations"
  ON saved_calculations FOR SELECT
  TO authenticated
  USING (
    COALESCE((auth.jwt() -> 'app_metadata' ->> 'is_admin')::boolean, false) = true
  );

-- =====================================================
-- FIX SAVED_FILES TABLE POLICIES
-- =====================================================

DROP POLICY IF EXISTS "Admins can view all files" ON saved_files;

CREATE POLICY "Admins can view all files"
  ON saved_files FOR SELECT
  TO authenticated
  USING (
    COALESCE((auth.jwt() -> 'app_metadata' ->> 'is_admin')::boolean, false) = true
  );

-- =====================================================
-- FIX USER_FOLDERS TABLE POLICIES
-- =====================================================

DROP POLICY IF EXISTS "Admins can view all folders" ON user_folders;

CREATE POLICY "Admins can view all folders"
  ON user_folders FOR SELECT
  TO authenticated
  USING (
    COALESCE((auth.jwt() -> 'app_metadata' ->> 'is_admin')::boolean, false) = true
  );

-- =====================================================
-- FIX STORAGE BUCKET POLICIES
-- =====================================================

-- Fix artwork-files bucket policies
DROP POLICY IF EXISTS "Admins can view all artwork-files" ON storage.objects;
DROP POLICY IF EXISTS "Admins can delete artwork-files" ON storage.objects;

CREATE POLICY "Admins can view all artwork-files"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'artwork-files' AND 
    COALESCE((auth.jwt() -> 'app_metadata' ->> 'is_admin')::boolean, false) = true
  );

CREATE POLICY "Admins can delete artwork-files"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'artwork-files' AND 
    COALESCE((auth.jwt() -> 'app_metadata' ->> 'is_admin')::boolean, false) = true
  );

-- Fix company-logos bucket policies
DROP POLICY IF EXISTS "Admins can manage all company logos" ON storage.objects;

CREATE POLICY "Admins can manage all company logos"
  ON storage.objects FOR ALL
  TO authenticated
  USING (
    bucket_id = 'company-logos' AND 
    COALESCE((auth.jwt() -> 'app_metadata' ->> 'is_admin')::boolean, false) = true
  )
  WITH CHECK (
    bucket_id = 'company-logos' AND 
    COALESCE((auth.jwt() -> 'app_metadata' ->> 'is_admin')::boolean, false) = true
  );

-- Fix user-files bucket policies
DROP POLICY IF EXISTS "Admins can manage all user-files" ON storage.objects;

CREATE POLICY "Admins can manage all user-files"
  ON storage.objects FOR ALL
  TO authenticated
  USING (
    bucket_id = 'user-files' AND 
    COALESCE((auth.jwt() -> 'app_metadata' ->> 'is_admin')::boolean, false) = true
  )
  WITH CHECK (
    bucket_id = 'user-files' AND 
    COALESCE((auth.jwt() -> 'app_metadata' ->> 'is_admin')::boolean, false) = true
  );

-- Fix stock-images bucket policies (was using user_metadata incorrectly)
DROP POLICY IF EXISTS "Admins can upload stock images" ON storage.objects;
DROP POLICY IF EXISTS "Admins can update stock images" ON storage.objects;
DROP POLICY IF EXISTS "Admins can delete stock images" ON storage.objects;

CREATE POLICY "Admins can upload stock images"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'stock-images' AND 
    COALESCE((auth.jwt() -> 'app_metadata' ->> 'is_admin')::boolean, false) = true
  );

CREATE POLICY "Admins can update stock images"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'stock-images' AND 
    COALESCE((auth.jwt() -> 'app_metadata' ->> 'is_admin')::boolean, false) = true
  );

CREATE POLICY "Admins can delete stock images"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'stock-images' AND 
    COALESCE((auth.jwt() -> 'app_metadata' ->> 'is_admin')::boolean, false) = true
  );

-- Fix company-logos-stock bucket policies (was using user_metadata incorrectly)
DROP POLICY IF EXISTS "Admins can upload stock company logos" ON storage.objects;
DROP POLICY IF EXISTS "Admins can update stock company logos" ON storage.objects;
DROP POLICY IF EXISTS "Admins can delete stock company logos" ON storage.objects;

CREATE POLICY "Admins can upload stock company logos"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'company-logos-stock' AND 
    COALESCE((auth.jwt() -> 'app_metadata' ->> 'is_admin')::boolean, false) = true
  );

CREATE POLICY "Admins can update stock company logos"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'company-logos-stock' AND 
    COALESCE((auth.jwt() -> 'app_metadata' ->> 'is_admin')::boolean, false) = true
  );

CREATE POLICY "Admins can delete stock company logos"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'company-logos-stock' AND 
    COALESCE((auth.jwt() -> 'app_metadata' ->> 'is_admin')::boolean, false) = true
  );
