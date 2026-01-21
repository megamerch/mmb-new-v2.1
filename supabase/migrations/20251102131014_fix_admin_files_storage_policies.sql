/*
  # Fix Admin Files Storage Bucket Policies

  1. Changes
    - Drop JWT-based storage policies for admin-files bucket
    - Replace with policies that check profiles.is_admin directly
  
  2. Security
    - Storage policies now check profiles table for is_admin flag
    - Consistent with admin_files table policies
    - Avoids JWT refresh issues
  
  3. Notes
    - Fixes "new row violates row-level security policy" on file upload
    - Ensures file uploads work immediately for admins
*/

-- Drop existing JWT-based storage policies
DROP POLICY IF EXISTS "Admins can upload to admin-files bucket" ON storage.objects;
DROP POLICY IF EXISTS "Admins can view admin-files bucket" ON storage.objects;
DROP POLICY IF EXISTS "Admins can update admin-files bucket" ON storage.objects;
DROP POLICY IF EXISTS "Admins can delete from admin-files bucket" ON storage.objects;

-- Create new INSERT policy for storage
CREATE POLICY "Admins can upload to admin-files bucket"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'admin-files' AND
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.is_admin = true
    )
  );

-- Create new SELECT policy for storage
CREATE POLICY "Admins can view admin-files bucket"
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'admin-files' AND
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.is_admin = true
    )
  );

-- Create new UPDATE policy for storage
CREATE POLICY "Admins can update admin-files bucket"
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'admin-files' AND
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.is_admin = true
    )
  )
  WITH CHECK (
    bucket_id = 'admin-files' AND
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.is_admin = true
    )
  );

-- Create new DELETE policy for storage
CREATE POLICY "Admins can delete from admin-files bucket"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'admin-files' AND
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.is_admin = true
    )
  );