/*
  # Create System Settings Table

  1. New Tables
    - `system_settings`
      - `id` (uuid, primary key) - Unique identifier for each setting
      - `setting_key` (text, unique, not null) - Unique key for the setting (e.g., 'app_version')
      - `setting_value` (text, not null) - Value of the setting
      - `updated_at` (timestamptz) - Timestamp of last update
      - `updated_by` (uuid, foreign key to auth.users) - User who last updated the setting
      - `created_at` (timestamptz) - Timestamp of creation

  2. Security
    - Enable RLS on `system_settings` table
    - Add policy for admins to read all settings
    - Add policy for admins to update all settings
    - Add policy for admins to insert new settings

  3. Initial Data
    - Insert initial app version setting with value 'mmb-v2.0'
*/

CREATE TABLE IF NOT EXISTS system_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  setting_key text UNIQUE NOT NULL,
  setting_value text NOT NULL,
  updated_at timestamptz DEFAULT now(),
  updated_by uuid REFERENCES auth.users(id),
  created_at timestamptz DEFAULT now()
);

ALTER TABLE system_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can read all settings"
  ON system_settings
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.is_admin = true
    )
  );

CREATE POLICY "Admins can insert settings"
  ON system_settings
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.is_admin = true
    )
  );

CREATE POLICY "Admins can update settings"
  ON system_settings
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

CREATE INDEX IF NOT EXISTS idx_system_settings_key ON system_settings(setting_key);

INSERT INTO system_settings (setting_key, setting_value)
VALUES ('app_version', 'mmb-v2.0')
ON CONFLICT (setting_key) DO NOTHING;