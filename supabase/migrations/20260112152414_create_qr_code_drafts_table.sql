/*
  # Create QR Code Drafts Table

  ## Description
  Creates a table to store auto-saved QR code drafts for users, enabling
  seamless recovery of work-in-progress QR codes.

  ## New Tables
  1. `qr_code_drafts`
    - `id` (uuid, primary key) - Unique identifier for the draft
    - `user_id` (uuid, references auth.users) - Owner of the draft
    - `session_id` (text) - Session identifier for draft tracking
    - `name` (text) - QR code name
    - `target_url` (text) - Target URL or content
    - `qr_type` (text) - Type of QR code (url, text, email, etc.)
    - `description` (text) - Optional description
    - `fg_color` (text) - Foreground color
    - `bg_color` (text) - Background color
    - `size` (integer) - QR code size in pixels
    - `error_correction` (text) - Error correction level (L, M, Q, H)
    - `include_margin` (boolean) - Whether to include margin
    - `tags` (text[]) - Array of tags
    - `enable_tracking` (boolean) - Whether tracking is enabled
    - `is_draft` (boolean) - Always true for drafts
    - `last_auto_saved_at` (timestamptz) - When draft was last saved
    - `created_at` (timestamptz) - When draft was first created
    - `updated_at` (timestamptz) - When draft was last updated

  ## Security
  - RLS enabled with policies for authenticated users to manage their own drafts
  - Admin users can view all drafts
*/

CREATE TABLE IF NOT EXISTS qr_code_drafts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  session_id text NOT NULL,
  name text DEFAULT '',
  target_url text DEFAULT '',
  qr_type text DEFAULT 'url',
  description text DEFAULT '',
  fg_color text DEFAULT '#000000',
  bg_color text DEFAULT '#FFFFFF',
  size integer DEFAULT 256,
  error_correction text DEFAULT 'M',
  include_margin boolean DEFAULT true,
  tags text[] DEFAULT '{}',
  enable_tracking boolean DEFAULT true,
  is_draft boolean DEFAULT true,
  last_auto_saved_at timestamptz DEFAULT now(),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_qr_code_drafts_user_id ON qr_code_drafts(user_id);
CREATE INDEX IF NOT EXISTS idx_qr_code_drafts_session_id ON qr_code_drafts(session_id);
CREATE INDEX IF NOT EXISTS idx_qr_code_drafts_last_auto_saved ON qr_code_drafts(last_auto_saved_at DESC);

ALTER TABLE qr_code_drafts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own QR code drafts"
  ON qr_code_drafts
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can create own QR code drafts"
  ON qr_code_drafts
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own QR code drafts"
  ON qr_code_drafts
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own QR code drafts"
  ON qr_code_drafts
  FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Admins can view all QR code drafts"
  ON qr_code_drafts
  FOR SELECT
  TO authenticated
  USING (is_admin_user());
