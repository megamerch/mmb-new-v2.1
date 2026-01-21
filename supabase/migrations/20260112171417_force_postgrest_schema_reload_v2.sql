/*
  # Force PostgREST Schema Cache Reload

  This migration forces PostgREST to reload its schema cache
  to recognize all existing tables including saved_calculations.
*/

-- Force schema cache reload by notifying PostgREST
NOTIFY pgrst, 'reload schema';

-- Also grant necessary permissions to ensure tables are visible
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO anon;