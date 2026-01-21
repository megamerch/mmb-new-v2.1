/*
  # Create Customer Feedback Table

  1. New Tables
    - `customer_feedback`
      - `id` (uuid, primary key) - Unique identifier for feedback
      - `user_id` (uuid, foreign key) - References auth.users
      - `user_email` (text) - User's email for reference
      - `feedback_text` (text) - The feedback message
      - `page` (text, nullable) - Which page the feedback was submitted from
      - `status` (text) - Status: 'new', 'reviewed', 'resolved'
      - `admin_notes` (text, nullable) - Admin notes on the feedback
      - `created_at` (timestamptz) - When feedback was submitted
      - `updated_at` (timestamptz) - When feedback was last updated
      - `reviewed_by` (uuid, nullable) - Admin who reviewed it
      - `reviewed_at` (timestamptz, nullable) - When it was reviewed

  2. Security
    - Enable RLS on `customer_feedback` table
    - Users can insert their own feedback
    - Users can view their own feedback
    - Admins can view all feedback
    - Admins can update feedback (status, notes)
*/

CREATE TABLE IF NOT EXISTS customer_feedback (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  user_email text NOT NULL,
  feedback_text text NOT NULL,
  page text,
  status text DEFAULT 'new' NOT NULL CHECK (status IN ('new', 'reviewed', 'resolved')),
  admin_notes text,
  created_at timestamptz DEFAULT now() NOT NULL,
  updated_at timestamptz DEFAULT now() NOT NULL,
  reviewed_by uuid REFERENCES auth.users(id),
  reviewed_at timestamptz
);

ALTER TABLE customer_feedback ENABLE ROW LEVEL SECURITY;

-- Users can insert their own feedback
CREATE POLICY "Users can create feedback"
  ON customer_feedback
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- Users can view their own feedback
CREATE POLICY "Users can view own feedback"
  ON customer_feedback
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

-- Admins can view all feedback
CREATE POLICY "Admins can view all feedback"
  ON customer_feedback
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.is_admin = true
    )
  );

-- Admins can update feedback
CREATE POLICY "Admins can update feedback"
  ON customer_feedback
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.is_admin = true
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.is_admin = true
    )
  );

-- Create index for performance
CREATE INDEX IF NOT EXISTS idx_customer_feedback_user_id ON customer_feedback(user_id);
CREATE INDEX IF NOT EXISTS idx_customer_feedback_status ON customer_feedback(status);
CREATE INDEX IF NOT EXISTS idx_customer_feedback_created_at ON customer_feedback(created_at DESC);

-- Create updated_at trigger
CREATE OR REPLACE FUNCTION update_customer_feedback_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER customer_feedback_updated_at
  BEFORE UPDATE ON customer_feedback
  FOR EACH ROW
  EXECUTE FUNCTION update_customer_feedback_updated_at();
