/*
  # Fix File Management RLS Policies

  1. Fixes
    - Updates user_folders and saved_files RLS policies to use is_admin_user() function
    - Ensures consistent admin detection across all tables
    - Refreshes schema cache
    
  2. Tables Affected
    - user_folders: Updated admin SELECT policy
    - saved_files: Updated admin SELECT policy

  3. Security
    - Users can still access their own folders/files
    - Admins can view all folders/files using improved admin detection
*/

-- Update user_folders admin policy to use is_admin_user() function
DROP POLICY IF EXISTS "Admins can view all folders" ON user_folders;

CREATE POLICY "Admins can view all folders"
  ON user_folders FOR SELECT
  TO authenticated
  USING (is_admin_user());

-- Add admin management policies for user_folders
DROP POLICY IF EXISTS "Admins can update all folders" ON user_folders;
DROP POLICY IF EXISTS "Admins can delete all folders" ON user_folders;

CREATE POLICY "Admins can update all folders"
  ON user_folders FOR UPDATE
  TO authenticated
  USING (is_admin_user())
  WITH CHECK (is_admin_user());

CREATE POLICY "Admins can delete all folders"
  ON user_folders FOR DELETE
  TO authenticated
  USING (is_admin_user());

-- Update saved_files admin policy to use is_admin_user() function  
DROP POLICY IF EXISTS "Admins can view all files" ON saved_files;

CREATE POLICY "Admins can view all files"
  ON saved_files FOR SELECT
  TO authenticated
  USING (is_admin_user());

-- Add admin management policies for saved_files
DROP POLICY IF EXISTS "Admins can update all files" ON saved_files;
DROP POLICY IF EXISTS "Admins can delete all files" ON saved_files;

CREATE POLICY "Admins can update all files"
  ON saved_files FOR UPDATE
  TO authenticated
  USING (is_admin_user())
  WITH CHECK (is_admin_user());

CREATE POLICY "Admins can delete all files"
  ON saved_files FOR DELETE
  TO authenticated
  USING (is_admin_user());

-- Notify PostgREST to reload schema cache
NOTIFY pgrst, 'reload schema';