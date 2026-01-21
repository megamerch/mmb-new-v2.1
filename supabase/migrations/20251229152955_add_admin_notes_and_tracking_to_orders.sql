/*
  # Add Admin Notes and Tracking Number to Orders

  1. New Columns
    - `orders.admin_notes` (text, nullable) - Internal notes visible only to admins
    - `orders.tracking_number` (text, nullable) - Shipping tracking number

  2. Purpose
    - Allow admins to add internal notes to orders for staff communication
    - Store tracking numbers for shipments

  3. Security
    - No changes to RLS policies needed as these are additional columns
    - Admin notes should only be displayed to admin users (handled in frontend)
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'orders' AND column_name = 'admin_notes'
  ) THEN
    ALTER TABLE orders ADD COLUMN admin_notes text;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'orders' AND column_name = 'tracking_number'
  ) THEN
    ALTER TABLE orders ADD COLUMN tracking_number text;
  END IF;
END $$;

NOTIFY pgrst, 'reload schema';
