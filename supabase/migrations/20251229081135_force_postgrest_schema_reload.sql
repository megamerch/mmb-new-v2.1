/*
  # Force PostgREST Schema Cache Reload

  1. Problem
    - PostgREST schema cache not reflecting recent column additions
    - Getting "Could not find column in schema cache" errors

  2. Solution
    - Send multiple NOTIFY signals to PostgREST
    - Trigger schema change detection
*/

-- Send reload signal to PostgREST
NOTIFY pgrst, 'reload schema';

-- Add comment to trigger schema change detection
COMMENT ON TABLE order_items IS 'Order line items with custom sheet support';

-- Send another reload signal
NOTIFY pgrst, 'reload schema';