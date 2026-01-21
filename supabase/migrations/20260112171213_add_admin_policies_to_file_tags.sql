/*
  # Add Admin Policies to File Tags Tables

  1. Updates
    - Add admin SELECT policies for file_tags and file_tag_assignments
    - Uses is_admin_user() function for consistent admin detection

  2. Security
    - Admins can view all tags and assignments for user support
*/

-- Add admin policy for file_tags
DROP POLICY IF EXISTS "Admins can view all tags" ON file_tags;

CREATE POLICY "Admins can view all tags"
  ON file_tags FOR SELECT
  TO authenticated
  USING (is_admin_user());

-- Add admin policy for file_tag_assignments
DROP POLICY IF EXISTS "Admins can view all tag assignments" ON file_tag_assignments;

CREATE POLICY "Admins can view all tag assignments"
  ON file_tag_assignments FOR SELECT
  TO authenticated
  USING (is_admin_user());

-- Notify PostgREST to reload schema cache
NOTIFY pgrst, 'reload schema';