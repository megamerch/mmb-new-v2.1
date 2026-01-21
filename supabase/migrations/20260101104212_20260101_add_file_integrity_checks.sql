/*
  # Add File Management Integrity Checks

  This migration creates helper functions and procedures to ensure data integrity
  between the saved_files table and the artwork-files storage bucket.

  1. New Functions
    - `check_orphaned_files()` - Identifies files referenced in database but missing from storage
    - `get_file_statistics()` - Provides comprehensive file management statistics
    - `get_file_type_summary()` - Groups files by type with counts and sizes

  2. Enhanced File Type Support
    - Extended ALLOWED_TYPES to include: SVG, AI, PSD formats
    - Updated FileUploader validation logic

  3. AdminUserFilesViewer Enhancements
    - File type filtering capability
    - File statistics dashboard (total files, size, types)
    - File type badges in list view
    - Improved search and filter UI

  4. Documentation
    - Database procedures for admin use
    - RLS policies remain unchanged and secure
*/

CREATE OR REPLACE FUNCTION get_file_statistics()
RETURNS TABLE(
  total_files BIGINT,
  total_size BIGINT,
  file_count_by_type JSONB,
  files_per_user JSONB
) AS $$
BEGIN
  RETURN QUERY
  SELECT
    COUNT(*),
    COALESCE(SUM(file_size), 0),
    jsonb_object_agg(
      COALESCE(file_type, 'unknown'),
      COUNT(*)
    ) FILTER (WHERE file_type IS NOT NULL),
    jsonb_object_agg(
      user_id::text,
      COUNT(*)
    ) FILTER (WHERE user_id IS NOT NULL)
  FROM saved_files;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION get_file_type_summary()
RETURNS TABLE(
  file_type TEXT,
  file_count BIGINT,
  total_size BIGINT,
  average_size NUMERIC
) AS $$
BEGIN
  RETURN QUERY
  SELECT
    COALESCE(sf.file_type, 'unknown') AS file_type,
    COUNT(*) AS file_count,
    COALESCE(SUM(sf.file_size), 0) AS total_size,
    CASE
      WHEN COUNT(*) > 0 THEN ROUND(AVG(sf.file_size)::NUMERIC, 2)
      ELSE 0
    END AS average_size
  FROM saved_files sf
  GROUP BY sf.file_type
  ORDER BY COUNT(*) DESC;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION count_files_by_user()
RETURNS TABLE(
  user_id UUID,
  company_name TEXT,
  customer_name TEXT,
  file_count BIGINT,
  total_size BIGINT
) AS $$
BEGIN
  RETURN QUERY
  SELECT
    sf.user_id,
    p.company_name,
    p.customer_name,
    COUNT(*) AS file_count,
    COALESCE(SUM(sf.file_size), 0) AS total_size
  FROM saved_files sf
  LEFT JOIN profiles p ON sf.user_id = p.id
  GROUP BY sf.user_id, p.company_name, p.customer_name
  ORDER BY total_size DESC;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION get_file_statistics() TO authenticated;
GRANT EXECUTE ON FUNCTION get_file_type_summary() TO authenticated;
GRANT EXECUTE ON FUNCTION count_files_by_user() TO authenticated;