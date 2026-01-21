/*
  # Create Company Logos Storage Bucket

  1. New Bucket
    - company-logos bucket for user profile images
    - Public access for logo display
    - File size limit: 2MB
    - Allowed types: Images only
    
  2. Security
    - Users can upload to their own folder (user_id)
    - Users can read all logos (public)
    - Users can update/delete only their own logos
    - Admins can manage all logos
*/

-- Create storage bucket for company logos
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'company-logos', 
  'company-logos', 
  true,
  2097152,  -- 2MB in bytes
  ARRAY['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp']
)
ON CONFLICT (id) DO UPDATE SET
  public = true,
  file_size_limit = 2097152,
  allowed_mime_types = ARRAY['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp'];

-- Drop existing policies if they exist
DROP POLICY IF EXISTS "Users can upload company logos" ON storage.objects;
DROP POLICY IF EXISTS "Anyone can view company logos" ON storage.objects;
DROP POLICY IF EXISTS "Users can update own company logos" ON storage.objects;
DROP POLICY IF EXISTS "Users can delete own company logos" ON storage.objects;
DROP POLICY IF EXISTS "Admins can manage all company logos" ON storage.objects;

-- Allow authenticated users to upload to their own folder
CREATE POLICY "Users can upload company logos"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'company-logos' 
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

-- Allow everyone to view logos (public bucket)
CREATE POLICY "Anyone can view company logos"
  ON storage.objects
  FOR SELECT
  TO public
  USING (bucket_id = 'company-logos');

-- Allow users to update their own logos
CREATE POLICY "Users can update own company logos"
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'company-logos' 
    AND auth.uid()::text = (storage.foldername(name))[1]
  )
  WITH CHECK (
    bucket_id = 'company-logos' 
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

-- Allow users to delete their own logos
CREATE POLICY "Users can delete own company logos"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'company-logos' 
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

-- Allow admins to manage all logos
CREATE POLICY "Admins can manage all company logos"
  ON storage.objects
  FOR ALL
  TO authenticated
  USING (
    bucket_id = 'company-logos' 
    AND (auth.jwt()->>'is_admin')::boolean = true
  )
  WITH CHECK (
    bucket_id = 'company-logos' 
    AND (auth.jwt()->>'is_admin')::boolean = true
  );