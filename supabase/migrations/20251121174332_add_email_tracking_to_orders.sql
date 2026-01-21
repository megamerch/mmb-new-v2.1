/*
  # Add Email Tracking to Orders Table

  1. Changes to orders table
    - Add `confirmation_email_sent` (boolean) - Tracks if customer confirmation email was sent
    - Add `confirmation_email_sent_at` (timestamptz, nullable) - When confirmation email was sent
    - Add `admin_notification_sent` (boolean) - Tracks if admin notification was sent
    - Add `admin_notification_sent_at` (timestamptz, nullable) - When admin notification was sent

  2. Purpose
    - Track email delivery status per order
    - Enable resending emails if needed
    - Provide audit trail for order communications
    - Support troubleshooting email issues
*/

-- Add email tracking columns to orders table
DO $$
BEGIN
  -- Add confirmation_email_sent column
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'orders' AND column_name = 'confirmation_email_sent'
  ) THEN
    ALTER TABLE orders ADD COLUMN confirmation_email_sent boolean DEFAULT false NOT NULL;
  END IF;

  -- Add confirmation_email_sent_at column
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'orders' AND column_name = 'confirmation_email_sent_at'
  ) THEN
    ALTER TABLE orders ADD COLUMN confirmation_email_sent_at timestamptz;
  END IF;

  -- Add admin_notification_sent column
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'orders' AND column_name = 'admin_notification_sent'
  ) THEN
    ALTER TABLE orders ADD COLUMN admin_notification_sent boolean DEFAULT false NOT NULL;
  END IF;

  -- Add admin_notification_sent_at column
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'orders' AND column_name = 'admin_notification_sent_at'
  ) THEN
    ALTER TABLE orders ADD COLUMN admin_notification_sent_at timestamptz;
  END IF;
END $$;

-- Add helpful comments
COMMENT ON COLUMN orders.confirmation_email_sent IS 'Whether customer order confirmation email was successfully sent';
COMMENT ON COLUMN orders.confirmation_email_sent_at IS 'Timestamp when customer confirmation email was sent';
COMMENT ON COLUMN orders.admin_notification_sent IS 'Whether admin notification email was successfully sent';
COMMENT ON COLUMN orders.admin_notification_sent_at IS 'Timestamp when admin notification email was sent';
