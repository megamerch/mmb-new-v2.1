/*
  # Create Admin Files System

  This migration creates the infrastructure for admin-to-admin file sharing:
  
  ## New Tables
  - `admin_files` - Stores metadata for admin resource files
    - `id` (uuid, primary key)
    - `user_id` (uuid, references auth.users)
    - `file_name` (text, original filename)
    - `file_path` (text, storage path)
    - `file_size` (bigint, file size in bytes)
    - `mime_type` (text, file MIME type)
    - `is_public` (boolean, whether file is publicly accessible)
    - `description` (text, optional description)
    - `category` (text, optional category for organization)
    - `created_at` (timestamptz)
    - `updated_at` (timestamptz)

  ## Security
  - RLS enabled with admin-only access
  - Only admins can view, create, update, or delete admin files

  ## Storage
  - Creates 'admin-files' bucket for storing admin resources
*/

-- Create admin_files table
CREATE TABLE IF NOT EXISTS admin_files (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  file_name text NOT NULL,
  file_path text NOT NULL,
  file_size bigint NOT NULL DEFAULT 0,
  mime_type text NOT NULL DEFAULT '',
  is_public boolean NOT NULL DEFAULT false,
  description text,
  category text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Enable RLS
ALTER TABLE admin_files ENABLE ROW LEVEL SECURITY;

-- Admin-only policies using correct JWT path
CREATE POLICY "Admins can view all admin files"
  ON admin_files FOR SELECT
  TO authenticated
  USING (
    COALESCE((auth.jwt() -> 'app_metadata' ->> 'is_admin')::boolean, false) = true
  );

CREATE POLICY "Admins can insert admin files"
  ON admin_files FOR INSERT
  TO authenticated
  WITH CHECK (
    COALESCE((auth.jwt() -> 'app_metadata' ->> 'is_admin')::boolean, false) = true
  );

CREATE POLICY "Admins can update admin files"
  ON admin_files FOR UPDATE
  TO authenticated
  USING (
    COALESCE((auth.jwt() -> 'app_metadata' ->> 'is_admin')::boolean, false) = true
  )
  WITH CHECK (
    COALESCE((auth.jwt() -> 'app_metadata' ->> 'is_admin')::boolean, false) = true
  );

CREATE POLICY "Admins can delete admin files"
  ON admin_files FOR DELETE
  TO authenticated
  USING (
    COALESCE((auth.jwt() -> 'app_metadata' ->> 'is_admin')::boolean, false) = true
  );

-- Create index for faster queries
CREATE INDEX IF NOT EXISTS idx_admin_files_category ON admin_files(category);
CREATE INDEX IF NOT EXISTS idx_admin_files_user_id ON admin_files(user_id);
CREATE INDEX IF NOT EXISTS idx_admin_files_created_at ON admin_files(created_at DESC);

-- Create storage bucket for admin files
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'admin-files',
  'admin-files',
  false,
  52428800,
  ARRAY['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'image/svg+xml', 
        'application/pdf', 'video/mp4', 'video/webm', 'video/quicktime',
        'application/zip', 'text/plain', 'text/csv', 'application/vnd.ms-excel',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet']
)
ON CONFLICT (id) DO UPDATE SET
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Storage policies for admin-files bucket
CREATE POLICY "Admins can upload admin files"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'admin-files' AND
    COALESCE((auth.jwt() -> 'app_metadata' ->> 'is_admin')::boolean, false) = true
  );

CREATE POLICY "Admins can view admin files storage"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'admin-files' AND
    COALESCE((auth.jwt() -> 'app_metadata' ->> 'is_admin')::boolean, false) = true
  );

CREATE POLICY "Admins can update admin files storage"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'admin-files' AND
    COALESCE((auth.jwt() -> 'app_metadata' ->> 'is_admin')::boolean, false) = true
  );

CREATE POLICY "Admins can delete admin files storage"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'admin-files' AND
    COALESCE((auth.jwt() -> 'app_metadata' ->> 'is_admin')::boolean, false) = true
  );

-- Public access for files marked as public (via signed URLs or if bucket becomes public)
CREATE POLICY "Public files are accessible"
  ON storage.objects FOR SELECT
  TO public
  USING (
    bucket_id = 'admin-files' AND
    EXISTS (
      SELECT 1 FROM admin_files af 
      WHERE af.file_path = name AND af.is_public = true
    )
  );
