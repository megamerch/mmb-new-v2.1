/*
  # Refresh PostgREST Schema Cache

  This migration refreshes the PostgREST schema cache to ensure the saved_addresses table is visible.
  
  Important Notes:
  - This ensures the API layer recognizes the newly created saved_addresses table
  - Forces PostgREST to reload its schema cache immediately
*/

-- Force PostgREST to reload its schema cache
NOTIFY pgrst, 'reload schema';

-- Verify the table exists
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT FROM information_schema.tables 
    WHERE table_schema = 'public' 
    AND table_name = 'saved_addresses'
  ) THEN
    RAISE EXCEPTION 'saved_addresses table does not exist';
  END IF;
END $$;