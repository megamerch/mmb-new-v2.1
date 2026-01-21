/*
  # QR Code Management and Tracking System

  This migration creates a comprehensive QR code management system with scan tracking.

  ## New Tables

  1. `qr_codes` - Stores QR code configurations
    - `id` (uuid, primary key)
    - `user_id` (uuid, references auth.users)
    - `name` (text, user-friendly name)
    - `short_code` (text, unique, for tracking URLs)
    - `target_url` (text, the actual destination URL)
    - `qr_content` (text, the content encoded in QR - may be tracking URL)
    - `qr_type` (text, type: url, text, email, phone, wifi, sms, location, vcard)
    - `description` (text, optional notes)
    - `fg_color` (text, foreground color)
    - `bg_color` (text, background color)
    - `size` (integer, QR code size)
    - `error_correction` (text, L/M/Q/H)
    - `include_margin` (boolean)
    - `is_active` (boolean, whether tracking is active)
    - `scan_count` (integer, total scans)
    - `last_scanned_at` (timestamptz)
    - `tags` (text array, for organization)
    - `created_at`, `updated_at` (timestamptz)

  2. `qr_code_scans` - Stores individual scan events
    - `id` (uuid, primary key)
    - `qr_code_id` (uuid, references qr_codes)
    - `scanned_at` (timestamptz)
    - `ip_address` (text, anonymized)
    - `user_agent` (text)
    - `referer` (text)
    - `country` (text, from IP geolocation if available)
    - `city` (text)
    - `device_type` (text, mobile/desktop/tablet)
    - `browser` (text)
    - `os` (text)

  ## Security
  - RLS enabled with admin-only access for full management
  - Scan events can be inserted without authentication (for tracking)
*/

-- Create qr_codes table
CREATE TABLE IF NOT EXISTS qr_codes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL,
  short_code text UNIQUE NOT NULL,
  target_url text NOT NULL,
  qr_content text NOT NULL,
  qr_type text NOT NULL DEFAULT 'url',
  description text,
  fg_color text NOT NULL DEFAULT '#000000',
  bg_color text NOT NULL DEFAULT '#FFFFFF',
  size integer NOT NULL DEFAULT 256,
  error_correction text NOT NULL DEFAULT 'M',
  include_margin boolean NOT NULL DEFAULT true,
  is_active boolean NOT NULL DEFAULT true,
  scan_count integer NOT NULL DEFAULT 0,
  last_scanned_at timestamptz,
  tags text[] DEFAULT '{}',
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Create qr_code_scans table
CREATE TABLE IF NOT EXISTS qr_code_scans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  qr_code_id uuid NOT NULL REFERENCES qr_codes(id) ON DELETE CASCADE,
  scanned_at timestamptz DEFAULT now(),
  ip_address text,
  user_agent text,
  referer text,
  country text,
  city text,
  device_type text,
  browser text,
  os text
);

-- Enable RLS
ALTER TABLE qr_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE qr_code_scans ENABLE ROW LEVEL SECURITY;

-- QR Codes policies (admin only for management)
CREATE POLICY "Admins can view all QR codes"
  ON qr_codes FOR SELECT
  TO authenticated
  USING (
    COALESCE((auth.jwt() -> 'app_metadata' ->> 'is_admin')::boolean, false) = true
  );

CREATE POLICY "Admins can insert QR codes"
  ON qr_codes FOR INSERT
  TO authenticated
  WITH CHECK (
    COALESCE((auth.jwt() -> 'app_metadata' ->> 'is_admin')::boolean, false) = true
  );

CREATE POLICY "Admins can update QR codes"
  ON qr_codes FOR UPDATE
  TO authenticated
  USING (
    COALESCE((auth.jwt() -> 'app_metadata' ->> 'is_admin')::boolean, false) = true
  )
  WITH CHECK (
    COALESCE((auth.jwt() -> 'app_metadata' ->> 'is_admin')::boolean, false) = true
  );

CREATE POLICY "Admins can delete QR codes"
  ON qr_codes FOR DELETE
  TO authenticated
  USING (
    COALESCE((auth.jwt() -> 'app_metadata' ->> 'is_admin')::boolean, false) = true
  );

-- QR Code Scans policies
CREATE POLICY "Admins can view all scans"
  ON qr_code_scans FOR SELECT
  TO authenticated
  USING (
    COALESCE((auth.jwt() -> 'app_metadata' ->> 'is_admin')::boolean, false) = true
  );

-- Allow anonymous inserts for scan tracking (edge function uses service role)
CREATE POLICY "Service role can insert scans"
  ON qr_code_scans FOR INSERT
  TO authenticated
  WITH CHECK (true);

-- Allow public select of qr_codes for the redirect function (only active ones by short_code)
CREATE POLICY "Public can lookup active QR codes by short_code"
  ON qr_codes FOR SELECT
  TO anon
  USING (is_active = true);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_qr_codes_short_code ON qr_codes(short_code);
CREATE INDEX IF NOT EXISTS idx_qr_codes_user_id ON qr_codes(user_id);
CREATE INDEX IF NOT EXISTS idx_qr_codes_created_at ON qr_codes(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_qr_codes_is_active ON qr_codes(is_active);
CREATE INDEX IF NOT EXISTS idx_qr_code_scans_qr_code_id ON qr_code_scans(qr_code_id);
CREATE INDEX IF NOT EXISTS idx_qr_code_scans_scanned_at ON qr_code_scans(scanned_at DESC);

-- Function to generate unique short codes
CREATE OR REPLACE FUNCTION generate_qr_short_code()
RETURNS text AS $$
DECLARE
  chars text := 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  result text := '';
  i integer;
BEGIN
  FOR i IN 1..8 LOOP
    result := result || substr(chars, floor(random() * length(chars) + 1)::integer, 1);
  END LOOP;
  RETURN result;
END;
$$ LANGUAGE plpgsql;

-- Function to increment scan count
CREATE OR REPLACE FUNCTION increment_qr_scan_count(code_id uuid)
RETURNS void AS $$
BEGIN
  UPDATE qr_codes 
  SET scan_count = scan_count + 1,
      last_scanned_at = now(),
      updated_at = now()
  WHERE id = code_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
