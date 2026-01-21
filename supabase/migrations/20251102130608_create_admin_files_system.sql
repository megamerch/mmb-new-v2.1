/*
  # Create Admin Files System

  1. New Tables
    - `admin_files`
      - `id` (uuid, primary key)
      - `user_id` (uuid, references auth.users)
      - `file_name` (text)
      - `file_path` (text)
      - `file_size` (bigint)
      - `mime_type` (text)
      - `is_public` (boolean)
      - `description` (text, nullable)
      - `category` (text, nullable)
      - `created_at` (timestamptz)
      - `updated_at` (timestamptz)

  2. Storage
    - Create `admin-files` storage bucket for admin resources
    - Configure bucket policies for admin access only

  3. Security
    - Enable RLS on `admin_files` table
    - Add policies for admin users to manage files
    - Restrict bucket access to authenticated admin users

  4. Purpose
    - Store admin resources (templates, logos, documents)
    - Share files between admins with public/private controls
    - Separate from customer artwork files
*/

-- Create admin_files table
CREATE TABLE IF NOT EXISTS admin_files (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  file_name text NOT NULL,
  file_path text NOT NULL,
  file_size bigint NOT NULL,
  mime_type text NOT NULL,
  is_public boolean DEFAULT false,
  description text,
  category text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Enable RLS
ALTER TABLE admin_files ENABLE ROW LEVEL SECURITY;

-- Create admin-files storage bucket
INSERT INTO storage.buckets (id, name, public)
VALUES ('admin-files', 'admin-files', false)
ON CONFLICT (id) DO NOTHING;

-- RLS Policies for admin_files table
CREATE POLICY "Admins can view all admin files via JWT"
  ON admin_files
  FOR SELECT
  TO authenticated
  USING (
    ((auth.jwt() ->> 'is_admin')::boolean = true)
  );

CREATE POLICY "Admins can insert admin files via JWT"
  ON admin_files
  FOR INSERT
  TO authenticated
  WITH CHECK (
    ((auth.jwt() ->> 'is_admin')::boolean = true)
  );

CREATE POLICY "Admins can update admin files via JWT"
  ON admin_files
  FOR UPDATE
  TO authenticated
  USING (
    ((auth.jwt() ->> 'is_admin')::boolean = true)
  )
  WITH CHECK (
    ((auth.jwt() ->> 'is_admin')::boolean = true)
  );

CREATE POLICY "Admins can delete admin files via JWT"
  ON admin_files
  FOR DELETE
  TO authenticated
  USING (
    ((auth.jwt() ->> 'is_admin')::boolean = true)
  );

-- Storage bucket policies
CREATE POLICY "Admins can upload to admin-files bucket"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'admin-files' AND
    ((auth.jwt() ->> 'is_admin')::boolean = true)
  );

CREATE POLICY "Admins can view admin-files bucket"
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'admin-files' AND
    ((auth.jwt() ->> 'is_admin')::boolean = true)
  );

CREATE POLICY "Admins can update admin-files bucket"
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'admin-files' AND
    ((auth.jwt() ->> 'is_admin')::boolean = true)
  )
  WITH CHECK (
    bucket_id = 'admin-files' AND
    ((auth.jwt() ->> 'is_admin')::boolean = true)
  );

CREATE POLICY "Admins can delete from admin-files bucket"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'admin-files' AND
    ((auth.jwt() ->> 'is_admin')::boolean = true)
  );

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_admin_files_user_id ON admin_files(user_id);
CREATE INDEX IF NOT EXISTS idx_admin_files_category ON admin_files(category);
CREATE INDEX IF NOT EXISTS idx_admin_files_created_at ON admin_files(created_at DESC);