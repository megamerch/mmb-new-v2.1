-- Fix Artwork Files Storage Bucket Configuration
--
-- 1. Bucket Configuration
--   - Update artwork-files bucket to be PUBLIC for easy file access
--   - Maintain 50MB file size limit
--   - Allow common image and design file types
--
-- 2. Security Policies
--   - Users can upload files to their own folder
--   - Users can read their own files
--   - Public read access for file viewing and embedding
--   - Users can update/delete their own files
--   - Admins can view ALL files in any folder
--   - Admins can delete files when necessary
--
-- 3. Important Notes
--   - The bucket MUST be public for getPublicUrl() to work correctly
--   - RLS policies still protect write operations
--   - Admin access enables customer support and order processing

-- Update bucket to be public (critical for file access)
UPDATE storage.buckets
SET public = true,
    file_size_limit = 52428800,
    allowed_mime_types = ARRAY[
      'image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp', 'image/svg+xml',
      'application/pdf', 'application/postscript', 'application/x-photoshop', 'image/vnd.adobe.photoshop'
    ]
WHERE id = 'artwork-files';

-- Drop ALL existing policies for artwork-files to start fresh
DROP POLICY IF EXISTS "Users can view their own artwork files" ON storage.objects;
DROP POLICY IF EXISTS "Users can insert their own artwork files" ON storage.objects;
DROP POLICY IF EXISTS "Users can update their own artwork files" ON storage.objects;
DROP POLICY IF EXISTS "Users can delete their own artwork files" ON storage.objects;
DROP POLICY IF EXISTS "Allow authenticated users to upload artwork files" ON storage.objects;
DROP POLICY IF EXISTS "Allow authenticated users to read own artwork files" ON storage.objects;
DROP POLICY IF EXISTS "Allow public read access to artwork files" ON storage.objects;
DROP POLICY IF EXISTS "Allow authenticated users to update own artwork files" ON storage.objects;
DROP POLICY IF EXISTS "Allow authenticated users to delete own artwork files" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can read artwork files" ON storage.objects;
DROP POLICY IF EXISTS "Admins can view all artwork files" ON storage.objects;
DROP POLICY IF EXISTS "Admins can delete artwork files" ON storage.objects;

-- Policy: Users can upload to their own folder
CREATE POLICY "Users can upload to artwork-files"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'artwork-files' 
    AND (storage.foldername(name))[1] = 'artwork'
    AND (storage.foldername(name))[2] = auth.uid()::text
  );

-- Policy: Users can read their own files
CREATE POLICY "Users can read own artwork-files"
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'artwork-files' 
    AND (storage.foldername(name))[1] = 'artwork'
    AND (storage.foldername(name))[2] = auth.uid()::text
  );

-- Policy: Public read access (critical for embedded images and previews)
CREATE POLICY "Public can read artwork-files"
  ON storage.objects
  FOR SELECT
  TO public
  USING (bucket_id = 'artwork-files');

-- Policy: Users can update their own files
CREATE POLICY "Users can update own artwork-files"
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'artwork-files' 
    AND (storage.foldername(name))[1] = 'artwork'
    AND (storage.foldername(name))[2] = auth.uid()::text
  )
  WITH CHECK (
    bucket_id = 'artwork-files' 
    AND (storage.foldername(name))[1] = 'artwork'
    AND (storage.foldername(name))[2] = auth.uid()::text
  );

-- Policy: Users can delete their own files
CREATE POLICY "Users can delete own artwork-files"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'artwork-files' 
    AND (storage.foldername(name))[1] = 'artwork'
    AND (storage.foldername(name))[2] = auth.uid()::text
  );

-- Policy: Admins can view ALL artwork files (for customer support and order processing)
CREATE POLICY "Admins can view all artwork-files"
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'artwork-files' 
    AND (auth.jwt()->>'is_admin')::boolean = true
  );

-- Policy: Admins can delete files when necessary (cleanup, copyright issues, etc.)
CREATE POLICY "Admins can delete artwork-files"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'artwork-files' 
    AND (auth.jwt()->>'is_admin')::boolean = true
  );
