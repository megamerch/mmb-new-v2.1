/*
  # File Management System - Create Base Tables

  1. New Tables
    - `user_folders`
      - `id` (uuid, primary key)
      - `user_id` (uuid, foreign key to profiles)
      - `name` (text) - Folder name
      - `path` (text) - Full folder path for hierarchy
      - `parent_id` (uuid, self-referencing) - Parent folder
      - `created_at` (timestamp)
      - `updated_at` (timestamp)
    
    - `saved_files`
      - `id` (uuid, primary key)
      - `user_id` (uuid, foreign key to profiles)
      - `folder_id` (uuid, foreign key to user_folders)
      - `name` (text) - Display name
      - `original_name` (text) - Original file name
      - `file_path` (text) - Storage path
      - `file_url` (text) - Public URL
      - `file_size` (bigint) - File size in bytes
      - `file_type` (text) - MIME type
      - `folder_path` (text) - For easy querying
      - `thumbnail_url` (text, optional) - Thumbnail URL
      - `created_at` (timestamp)
      - `updated_at` (timestamp)

  2. Security
    - Enable RLS on both tables
    - Users can manage their own folders and files
    - Admins can view all folders and files
*/

-- Create user_folders table
CREATE TABLE IF NOT EXISTS user_folders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  name text NOT NULL,
  path text NOT NULL,
  parent_id uuid REFERENCES user_folders(id) ON DELETE CASCADE,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Create saved_files table
CREATE TABLE IF NOT EXISTS saved_files (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  folder_id uuid REFERENCES user_folders(id) ON DELETE SET NULL,
  name text NOT NULL,
  original_name text NOT NULL,
  file_path text NOT NULL,
  file_url text NOT NULL,
  file_size bigint NOT NULL DEFAULT 0,
  file_type text NOT NULL DEFAULT '',
  folder_path text DEFAULT '',
  thumbnail_url text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Enable RLS
ALTER TABLE user_folders ENABLE ROW LEVEL SECURITY;
ALTER TABLE saved_files ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if they exist
DROP POLICY IF EXISTS "Users can manage their own folders" ON user_folders;
DROP POLICY IF EXISTS "Users can manage their own files" ON saved_files;
DROP POLICY IF EXISTS "Admins can manage all folders" ON user_folders;
DROP POLICY IF EXISTS "Admins can manage all files" ON saved_files;

-- Create policies for user_folders - separate by operation
CREATE POLICY "Users can view own folders"
  ON user_folders
  FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "Users can create own folders"
  ON user_folders
  FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can update own folders"
  ON user_folders
  FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can delete own folders"
  ON user_folders
  FOR DELETE
  TO authenticated
  USING (user_id = auth.uid());

-- Admins can view all folders
CREATE POLICY "Admins can view all folders"
  ON user_folders
  FOR SELECT
  TO authenticated
  USING ((auth.jwt()->>'is_admin')::boolean = true);

-- Create policies for saved_files - separate by operation
CREATE POLICY "Users can view own files"
  ON saved_files
  FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "Users can create own files"
  ON saved_files
  FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can update own files"
  ON saved_files
  FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can delete own files"
  ON saved_files
  FOR DELETE
  TO authenticated
  USING (user_id = auth.uid());

-- Admins can view all files
CREATE POLICY "Admins can view all files"
  ON saved_files
  FOR SELECT
  TO authenticated
  USING ((auth.jwt()->>'is_admin')::boolean = true);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_user_folders_user_id ON user_folders(user_id);
CREATE INDEX IF NOT EXISTS idx_user_folders_parent_id ON user_folders(parent_id);
CREATE INDEX IF NOT EXISTS idx_user_folders_path ON user_folders(path);

CREATE INDEX IF NOT EXISTS idx_saved_files_user_id ON saved_files(user_id);
CREATE INDEX IF NOT EXISTS idx_saved_files_folder_id ON saved_files(folder_id);
CREATE INDEX IF NOT EXISTS idx_saved_files_folder_path ON saved_files(folder_path);