/*
  # Gang Sheet Builder System

  1. New Tables
    - gang_sheet_builds: Store gang sheet projects
    - gang_sheet_items: Store individual artwork items in each gang sheet

  2. Security
    - Enable RLS on both tables
    - Users can manage their own gang sheets
    - Admins can view all gang sheets
*/

-- Create gang_sheet_builds table
CREATE TABLE IF NOT EXISTS gang_sheet_builds (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  name text NOT NULL,
  sheet_width numeric NOT NULL DEFAULT 560,
  sheet_height numeric NOT NULL DEFAULT 1000,
  total_items integer NOT NULL DEFAULT 0,
  efficiency_percentage numeric DEFAULT 0,
  layout_data jsonb DEFAULT '{}'::jsonb,
  is_draft boolean DEFAULT false,
  is_archived boolean DEFAULT false,
  session_id text,
  last_auto_saved_at timestamptz,
  thumbnail_url text,
  production_file_url text,
  company_name text,
  tags text[] DEFAULT '{}'::text[],
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Create gang_sheet_items table
CREATE TABLE IF NOT EXISTS gang_sheet_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  gang_sheet_id uuid REFERENCES gang_sheet_builds(id) ON DELETE CASCADE NOT NULL,
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  artwork_file_name text NOT NULL,
  artwork_file_url text NOT NULL,
  artwork_storage_path text,
  source_file_name text,
  source_file_url text,
  source_storage_path text,
  file_size bigint DEFAULT 0,
  source_file_size bigint DEFAULT 0,
  artwork_width numeric NOT NULL,
  artwork_height numeric NOT NULL,
  quantity integer NOT NULL DEFAULT 1,
  spacing_top numeric NOT NULL DEFAULT 8,
  spacing_right numeric NOT NULL DEFAULT 8,
  spacing_bottom numeric NOT NULL DEFAULT 8,
  spacing_left numeric NOT NULL DEFAULT 8,
  rotation integer NOT NULL DEFAULT 0 CHECK (rotation IN (0, 90, 180, 270)),
  position_data jsonb DEFAULT '[]'::jsonb,
  sort_order integer DEFAULT 0,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_gang_sheet_builds_user_id ON gang_sheet_builds(user_id);
CREATE INDEX IF NOT EXISTS idx_gang_sheet_builds_session_id ON gang_sheet_builds(session_id);
CREATE INDEX IF NOT EXISTS idx_gang_sheet_builds_created_at ON gang_sheet_builds(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_gang_sheet_items_gang_sheet_id ON gang_sheet_items(gang_sheet_id);
CREATE INDEX IF NOT EXISTS idx_gang_sheet_items_user_id ON gang_sheet_items(user_id);

-- Enable Row Level Security
ALTER TABLE gang_sheet_builds ENABLE ROW LEVEL SECURITY;
ALTER TABLE gang_sheet_items ENABLE ROW LEVEL SECURITY;

-- RLS Policies for gang_sheet_builds
CREATE POLICY "Users can view own gang sheets"
  ON gang_sheet_builds FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can create own gang sheets"
  ON gang_sheet_builds FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own gang sheets"
  ON gang_sheet_builds FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own gang sheets"
  ON gang_sheet_builds FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Admins can view all gang sheets"
  ON gang_sheet_builds FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.is_admin = true
    )
  );

-- RLS Policies for gang_sheet_items
CREATE POLICY "Users can view own gang sheet items"
  ON gang_sheet_items FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can create own gang sheet items"
  ON gang_sheet_items FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own gang sheet items"
  ON gang_sheet_items FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own gang sheet items"
  ON gang_sheet_items FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Admins can view all gang sheet items"
  ON gang_sheet_items FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.is_admin = true
    )
  );