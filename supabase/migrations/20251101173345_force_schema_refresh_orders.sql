/*
  # Force Schema Refresh for Orders Table

  This migration forces PostgREST to reload the schema cache
  for the orders table to recognize that order_number is now nullable.
*/

-- Add a comment to the column to force schema reload
COMMENT ON COLUMN orders.order_number IS 'Order number assigned after payment (nullable until payment complete)';

-- Notify PostgREST to reload schema
NOTIFY pgrst, 'reload schema';
