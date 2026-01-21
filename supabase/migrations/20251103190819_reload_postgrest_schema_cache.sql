/*
  # Reload PostgREST Schema Cache
  
  This migration forces PostgREST to reload its schema cache to recognize
  the saved_calculations table and its recent column additions.
  
  1. Actions
    - Send NOTIFY to reload PostgREST schema cache
    - Verify saved_calculations table is accessible
    - Add a comment to force schema refresh
*/

-- Add a comment to force PostgREST schema cache reload
COMMENT ON TABLE saved_calculations IS 'User saved transfer calculations with auto-save support';

-- Notify PostgREST to reload schema cache
NOTIFY pgrst, 'reload schema';
