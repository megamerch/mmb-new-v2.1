/*
  # Create Email Logs Table

  1. New Tables
    - `email_logs`
      - `id` (uuid, primary key) - Unique identifier for each email log entry
      - `email_type` (text) - Type of email (verification, password_reset, order_confirmation, admin_notification)
      - `recipient_email` (text) - Email address of the recipient
      - `order_id` (uuid, nullable, foreign key) - References orders table if email is order-related
      - `user_id` (uuid, nullable, foreign key) - References auth.users if email is user-related
      - `sent_at` (timestamptz) - When the email was sent
      - `success` (boolean) - Whether the email was sent successfully
      - `error_message` (text, nullable) - Error message if sending failed
      - `retry_count` (integer) - Number of retry attempts
      - `metadata` (jsonb, nullable) - Additional metadata about the email
      - `created_at` (timestamptz) - When the log entry was created

  2. Security
    - Enable RLS on `email_logs` table
    - Only admins can view email logs
    - System can insert logs without authentication

  3. Indexes
    - Index on email_type for filtering by type
    - Index on order_id for order-related queries
    - Index on sent_at for time-based queries
    - Index on success for filtering by status

  4. Purpose
    - Track all email sending attempts for monitoring and debugging
    - Provide audit trail for email communications
    - Enable retry logic for failed emails
    - Support compliance and troubleshooting
*/

-- Create email_logs table
CREATE TABLE IF NOT EXISTS email_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email_type text NOT NULL CHECK (email_type IN ('verification', 'password_reset', 'order_confirmation', 'admin_notification', 'test')),
  recipient_email text NOT NULL,
  order_id uuid REFERENCES orders(id) ON DELETE SET NULL,
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  sent_at timestamptz DEFAULT now() NOT NULL,
  success boolean NOT NULL DEFAULT false,
  error_message text,
  retry_count integer NOT NULL DEFAULT 0,
  metadata jsonb,
  created_at timestamptz DEFAULT now() NOT NULL
);

-- Enable RLS
ALTER TABLE email_logs ENABLE ROW LEVEL SECURITY;

-- Admin can view all email logs
CREATE POLICY "Admins can view all email logs"
  ON email_logs
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.is_admin = true
    )
  );

-- System can insert email logs (for edge functions using service role)
CREATE POLICY "Service role can insert email logs"
  ON email_logs
  FOR INSERT
  WITH CHECK (true);

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_email_logs_type ON email_logs(email_type);
CREATE INDEX IF NOT EXISTS idx_email_logs_order_id ON email_logs(order_id) WHERE order_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_email_logs_user_id ON email_logs(user_id) WHERE user_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_email_logs_sent_at ON email_logs(sent_at DESC);
CREATE INDEX IF NOT EXISTS idx_email_logs_success ON email_logs(success);
CREATE INDEX IF NOT EXISTS idx_email_logs_recipient ON email_logs(recipient_email);

-- Add helpful comments
COMMENT ON TABLE email_logs IS 'Tracks all email sending attempts for monitoring, debugging, and compliance';
COMMENT ON COLUMN email_logs.email_type IS 'Type of email sent (verification, password_reset, order_confirmation, admin_notification)';
COMMENT ON COLUMN email_logs.retry_count IS 'Number of retry attempts for failed emails';
COMMENT ON COLUMN email_logs.metadata IS 'Additional context about the email (subject, template used, etc.)';
