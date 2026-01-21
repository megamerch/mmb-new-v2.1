/*
  # Fix Signup Profile Creation and Create Customer Feedback Table

  1. Fixes
    - Recreates handle_new_user function with proper search_path for security
    - Adds SET search_path to prevent search_path injection attacks
    - Ensures function properly creates profiles on signup

  2. New Tables
    - `customer_feedback`
      - `id` (uuid, primary key)
      - `user_id` (uuid, references auth.users)
      - `feedback_type` (text) - type of feedback (bug, feature, general)
      - `subject` (text) - feedback subject
      - `message` (text) - feedback content
      - `status` (text) - feedback status (pending, reviewed, resolved)
      - `admin_response` (text) - admin response to feedback
      - `created_at` (timestamptz)
      - `updated_at` (timestamptz)

  3. Security
    - Enable RLS on customer_feedback
    - Users can insert and view their own feedback
    - Admins can view and update all feedback
*/

-- Recreate handle_new_user function with proper security settings
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, company_name, customer_name, is_admin, created_at, updated_at)
  VALUES (
    NEW.id,
    NEW.email,
    '',
    '',
    false,
    NOW(),
    NOW()
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

-- Create customer_feedback table if it doesn't exist
CREATE TABLE IF NOT EXISTS customer_feedback (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  feedback_type text NOT NULL DEFAULT 'general',
  subject text NOT NULL,
  message text NOT NULL,
  status text NOT NULL DEFAULT 'pending',
  admin_response text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Enable RLS on customer_feedback
ALTER TABLE customer_feedback ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if they exist (to avoid conflicts)
DROP POLICY IF EXISTS "Users can insert own feedback" ON customer_feedback;
DROP POLICY IF EXISTS "Users can view own feedback" ON customer_feedback;
DROP POLICY IF EXISTS "Admins can view all feedback" ON customer_feedback;
DROP POLICY IF EXISTS "Admins can update all feedback" ON customer_feedback;

-- Users can insert their own feedback
CREATE POLICY "Users can insert own feedback"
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

-- Admins can view all feedback (using JWT app_metadata)
CREATE POLICY "Admins can view all feedback"
  ON customer_feedback
  FOR SELECT
  TO authenticated
  USING (
    COALESCE(((auth.jwt() -> 'app_metadata'::text) ->> 'is_admin'::text)::boolean, false) = true
  );

-- Admins can update all feedback
CREATE POLICY "Admins can update all feedback"
  ON customer_feedback
  FOR UPDATE
  TO authenticated
  USING (
    COALESCE(((auth.jwt() -> 'app_metadata'::text) ->> 'is_admin'::text)::boolean, false) = true
  )
  WITH CHECK (
    COALESCE(((auth.jwt() -> 'app_metadata'::text) ->> 'is_admin'::text)::boolean, false) = true
  );

-- Admins can delete feedback
CREATE POLICY "Admins can delete feedback"
  ON customer_feedback
  FOR DELETE
  TO authenticated
  USING (
    COALESCE(((auth.jwt() -> 'app_metadata'::text) ->> 'is_admin'::text)::boolean, false) = true
  );

-- Create index for faster queries
CREATE INDEX IF NOT EXISTS idx_customer_feedback_user_id ON customer_feedback(user_id);
CREATE INDEX IF NOT EXISTS idx_customer_feedback_status ON customer_feedback(status);
CREATE INDEX IF NOT EXISTS idx_customer_feedback_created_at ON customer_feedback(created_at DESC);