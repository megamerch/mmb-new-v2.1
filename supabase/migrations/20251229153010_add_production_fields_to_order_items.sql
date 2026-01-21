/*
  # Add Production Fields to Order Items

  1. New Columns
    - `order_items.printer_assigned` (text, nullable) - Which printer to use (DTF2, DTF4, etc.)
    - `order_items.choke` (integer, nullable) - Choke setting (1-15)
    - `order_items.eclosion_mode` (text, nullable) - Eclosion mode (Normal, Off, Light, Depth, Super)
    - `order_items.eclosion_type` (text, nullable) - Eclosion type (Fog Type, Strong A, etc.)

  2. Purpose
    - Track production settings for each order item
    - Allow admins to assign items to specific printers
    - Store print quality settings
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'order_items' AND column_name = 'printer_assigned'
  ) THEN
    ALTER TABLE order_items ADD COLUMN printer_assigned text;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'order_items' AND column_name = 'choke'
  ) THEN
    ALTER TABLE order_items ADD COLUMN choke integer;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'order_items' AND column_name = 'eclosion_mode'
  ) THEN
    ALTER TABLE order_items ADD COLUMN eclosion_mode text;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'order_items' AND column_name = 'eclosion_type'
  ) THEN
    ALTER TABLE order_items ADD COLUMN eclosion_type text;
  END IF;
END $$;

NOTIFY pgrst, 'reload schema';
