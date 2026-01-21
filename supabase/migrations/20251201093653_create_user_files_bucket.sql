/*
  # Create User Files Storage Bucket

  1. New Bucket
    - user-files bucket for calculator drafts and user uploads
    - Private access (users can only see their own files)
    - File size limit: 50MB
    - All file types allowed
    
  2. Security
    - Users can upload to their own folder (user_id)
    - Users can read only their own files
    - Users can update/delete only their own files
    - Admins can manage all files
*/

-- Create storage bucket for user files
INSERT INTO storage.buckets (id, name, public, file_size_limit)
VALUES (
  'user-files', 
  'user-files', 
  false,  -- Private bucket
  52428800  -- 50MB in bytes
)
ON CONFLICT (id) DO UPDATE SET
  public = false,
  file_size_limit = 52428800;

-- Drop existing policies if they exist
DROP POLICY IF EXISTS "Users can upload to user-files" ON storage.objects;
DROP POLICY IF EXISTS "Users can read own user-files" ON storage.objects;
DROP POLICY IF EXISTS "Users can update own user-files" ON storage.objects;
DROP POLICY IF EXISTS "Users can delete own user-files" ON storage.objects;
DROP POLICY IF EXISTS "Admins can manage all user-files" ON storage.objects;

-- Allow authenticated users to upload to their own folder
CREATE POLICY "Users can upload to user-files"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'user-files' 
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

-- Allow users to read their own files
CREATE POLICY "Users can read own user-files"
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'user-files' 
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

-- Allow users to update their own files
CREATE POLICY "Users can update own user-files"
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'user-files' 
    AND auth.uid()::text = (storage.foldername(name))[1]
  )
  WITH CHECK (
    bucket_id = 'user-files' 
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

-- Allow users to delete their own files
CREATE POLICY "Users can delete own user-files"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'user-files' 
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

-- Allow admins to manage all user files
CREATE POLICY "Admins can manage all user-files"
  ON storage.objects
  FOR ALL
  TO authenticated
  USING (
    bucket_id = 'user-files' 
    AND (auth.jwt()->>'is_admin')::boolean = true
  )
  WITH CHECK (
    bucket_id = 'user-files' 
    AND (auth.jwt()->>'is_admin')::boolean = true
  );