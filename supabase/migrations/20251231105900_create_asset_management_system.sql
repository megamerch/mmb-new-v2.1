/*
  # Asset Management System Database Schema

  1. New Tables
    - `asset_businesses` - Companies/businesses that own assets, each with unique ID prefix
      - `id` (uuid, primary key)
      - `name` (text) - Business name
      - `id_prefix` (text, unique) - Prefix for asset IDs (e.g., "MMB", "ABC")
      - `address` (text) - Business address
      - `contact_person` (text)
      - `contact_email` (text)
      - `contact_phone` (text)
      - `logo_url` (text) - Business logo
      - `next_asset_number` (integer) - Auto-incrementing counter for asset IDs
      - `created_at`, `updated_at` (timestamps)

    - `asset_categories` - Categories for organizing assets
      - `id` (uuid, primary key)
      - `business_id` (uuid, FK) - Which business this category belongs to
      - `name` (text) - Category name (Computers, Furniture, Vehicles, etc.)
      - `description` (text)
      - `icon` (text) - Icon identifier
      - `created_at` (timestamp)

    - `asset_locations` - Physical locations where assets can be stored/assigned
      - `id` (uuid, primary key)
      - `business_id` (uuid, FK)
      - `name` (text) - Location name (Office A, Warehouse, Vehicle Fleet, etc.)
      - `address` (text)
      - `description` (text)
      - `created_at` (timestamp)

    - `assets` - Main asset tracking table
      - `id` (uuid, primary key)
      - `business_id` (uuid, FK)
      - `category_id` (uuid, FK)
      - `location_id` (uuid, FK, nullable)
      - `asset_tag` (text, unique) - Full asset ID (prefix + number, e.g., "MMB-0001")
      - `name` (text) - Asset name/description
      - `description` (text) - Detailed description
      - `serial_number` (text) - Manufacturer serial number
      - `model` (text) - Model name/number
      - `manufacturer` (text)
      - `purchase_date` (date)
      - `purchase_price` (numeric)
      - `currency` (text)
      - `warranty_expiry` (date)
      - `status` (text) - Available, In Use, Maintenance, Retired, Lost
      - `condition` (text) - Excellent, Good, Fair, Poor
      - `image_url` (text) - Photo of the asset
      - `notes` (text)
      - `custom_fields` (jsonb) - For any additional custom data
      - `created_at`, `updated_at` (timestamps)
      - `created_by` (uuid, FK to auth.users)

    - `asset_assignments` - Track who/where assets are assigned
      - `id` (uuid, primary key)
      - `asset_id` (uuid, FK)
      - `assigned_to_name` (text) - Person or department name
      - `assigned_to_email` (text)
      - `assigned_date` (date)
      - `expected_return_date` (date, nullable)
      - `actual_return_date` (date, nullable)
      - `notes` (text)
      - `assigned_by` (uuid, FK to auth.users)
      - `created_at` (timestamp)

    - `asset_history` - Audit log for all asset changes
      - `id` (uuid, primary key)
      - `asset_id` (uuid, FK)
      - `action` (text) - Created, Updated, Assigned, Returned, StatusChanged, etc.
      - `details` (jsonb) - What changed
      - `performed_by` (uuid, FK to auth.users)
      - `performed_at` (timestamp)

  2. Security
    - Enable RLS on all tables
    - Admin-only access for all operations
*/

-- Create asset_businesses table
CREATE TABLE IF NOT EXISTS asset_businesses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  id_prefix text NOT NULL UNIQUE,
  address text DEFAULT '',
  contact_person text DEFAULT '',
  contact_email text DEFAULT '',
  contact_phone text DEFAULT '',
  logo_url text,
  next_asset_number integer NOT NULL DEFAULT 1,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Create asset_categories table
CREATE TABLE IF NOT EXISTS asset_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES asset_businesses(id) ON DELETE CASCADE,
  name text NOT NULL,
  description text DEFAULT '',
  icon text DEFAULT 'Package',
  created_at timestamptz DEFAULT now()
);

-- Create asset_locations table
CREATE TABLE IF NOT EXISTS asset_locations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES asset_businesses(id) ON DELETE CASCADE,
  name text NOT NULL,
  address text DEFAULT '',
  description text DEFAULT '',
  created_at timestamptz DEFAULT now()
);

-- Create assets table
CREATE TABLE IF NOT EXISTS assets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES asset_businesses(id) ON DELETE CASCADE,
  category_id uuid REFERENCES asset_categories(id) ON DELETE SET NULL,
  location_id uuid REFERENCES asset_locations(id) ON DELETE SET NULL,
  asset_tag text NOT NULL UNIQUE,
  name text NOT NULL,
  description text DEFAULT '',
  serial_number text DEFAULT '',
  model text DEFAULT '',
  manufacturer text DEFAULT '',
  purchase_date date,
  purchase_price numeric(12,2) DEFAULT 0,
  currency text DEFAULT 'GBP',
  warranty_expiry date,
  status text NOT NULL DEFAULT 'Available',
  condition text DEFAULT 'Good',
  image_url text,
  notes text DEFAULT '',
  custom_fields jsonb DEFAULT '{}',
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL
);

-- Create asset_assignments table
CREATE TABLE IF NOT EXISTS asset_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  asset_id uuid NOT NULL REFERENCES assets(id) ON DELETE CASCADE,
  assigned_to_name text NOT NULL,
  assigned_to_email text DEFAULT '',
  assigned_date date NOT NULL DEFAULT CURRENT_DATE,
  expected_return_date date,
  actual_return_date date,
  notes text DEFAULT '',
  assigned_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz DEFAULT now()
);

-- Create asset_history table
CREATE TABLE IF NOT EXISTS asset_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  asset_id uuid NOT NULL REFERENCES assets(id) ON DELETE CASCADE,
  action text NOT NULL,
  details jsonb DEFAULT '{}',
  performed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  performed_at timestamptz DEFAULT now()
);

-- Create indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_assets_business_id ON assets(business_id);
CREATE INDEX IF NOT EXISTS idx_assets_category_id ON assets(category_id);
CREATE INDEX IF NOT EXISTS idx_assets_location_id ON assets(location_id);
CREATE INDEX IF NOT EXISTS idx_assets_status ON assets(status);
CREATE INDEX IF NOT EXISTS idx_assets_asset_tag ON assets(asset_tag);
CREATE INDEX IF NOT EXISTS idx_asset_assignments_asset_id ON asset_assignments(asset_id);
CREATE INDEX IF NOT EXISTS idx_asset_history_asset_id ON asset_history(asset_id);
CREATE INDEX IF NOT EXISTS idx_asset_categories_business_id ON asset_categories(business_id);
CREATE INDEX IF NOT EXISTS idx_asset_locations_business_id ON asset_locations(business_id);

-- Enable RLS on all tables
ALTER TABLE asset_businesses ENABLE ROW LEVEL SECURITY;
ALTER TABLE asset_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE asset_locations ENABLE ROW LEVEL SECURITY;
ALTER TABLE assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE asset_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE asset_history ENABLE ROW LEVEL SECURITY;

-- RLS Policies for asset_businesses
CREATE POLICY "Admins can view all asset businesses"
  ON asset_businesses FOR SELECT
  TO authenticated
  USING (COALESCE((auth.jwt() -> 'app_metadata' ->> 'is_admin')::boolean, false) = true);

CREATE POLICY "Admins can insert asset businesses"
  ON asset_businesses FOR INSERT
  TO authenticated
  WITH CHECK (COALESCE((auth.jwt() -> 'app_metadata' ->> 'is_admin')::boolean, false) = true);

CREATE POLICY "Admins can update asset businesses"
  ON asset_businesses FOR UPDATE
  TO authenticated
  USING (COALESCE((auth.jwt() -> 'app_metadata' ->> 'is_admin')::boolean, false) = true)
  WITH CHECK (COALESCE((auth.jwt() -> 'app_metadata' ->> 'is_admin')::boolean, false) = true);

CREATE POLICY "Admins can delete asset businesses"
  ON asset_businesses FOR DELETE
  TO authenticated
  USING (COALESCE((auth.jwt() -> 'app_metadata' ->> 'is_admin')::boolean, false) = true);

-- RLS Policies for asset_categories
CREATE POLICY "Admins can view all asset categories"
  ON asset_categories FOR SELECT
  TO authenticated
  USING (COALESCE((auth.jwt() -> 'app_metadata' ->> 'is_admin')::boolean, false) = true);

CREATE POLICY "Admins can insert asset categories"
  ON asset_categories FOR INSERT
  TO authenticated
  WITH CHECK (COALESCE((auth.jwt() -> 'app_metadata' ->> 'is_admin')::boolean, false) = true);

CREATE POLICY "Admins can update asset categories"
  ON asset_categories FOR UPDATE
  TO authenticated
  USING (COALESCE((auth.jwt() -> 'app_metadata' ->> 'is_admin')::boolean, false) = true)
  WITH CHECK (COALESCE((auth.jwt() -> 'app_metadata' ->> 'is_admin')::boolean, false) = true);

CREATE POLICY "Admins can delete asset categories"
  ON asset_categories FOR DELETE
  TO authenticated
  USING (COALESCE((auth.jwt() -> 'app_metadata' ->> 'is_admin')::boolean, false) = true);

-- RLS Policies for asset_locations
CREATE POLICY "Admins can view all asset locations"
  ON asset_locations FOR SELECT
  TO authenticated
  USING (COALESCE((auth.jwt() -> 'app_metadata' ->> 'is_admin')::boolean, false) = true);

CREATE POLICY "Admins can insert asset locations"
  ON asset_locations FOR INSERT
  TO authenticated
  WITH CHECK (COALESCE((auth.jwt() -> 'app_metadata' ->> 'is_admin')::boolean, false) = true);

CREATE POLICY "Admins can update asset locations"
  ON asset_locations FOR UPDATE
  TO authenticated
  USING (COALESCE((auth.jwt() -> 'app_metadata' ->> 'is_admin')::boolean, false) = true)
  WITH CHECK (COALESCE((auth.jwt() -> 'app_metadata' ->> 'is_admin')::boolean, false) = true);

CREATE POLICY "Admins can delete asset locations"
  ON asset_locations FOR DELETE
  TO authenticated
  USING (COALESCE((auth.jwt() -> 'app_metadata' ->> 'is_admin')::boolean, false) = true);

-- RLS Policies for assets
CREATE POLICY "Admins can view all assets"
  ON assets FOR SELECT
  TO authenticated
  USING (COALESCE((auth.jwt() -> 'app_metadata' ->> 'is_admin')::boolean, false) = true);

CREATE POLICY "Admins can insert assets"
  ON assets FOR INSERT
  TO authenticated
  WITH CHECK (COALESCE((auth.jwt() -> 'app_metadata' ->> 'is_admin')::boolean, false) = true);

CREATE POLICY "Admins can update assets"
  ON assets FOR UPDATE
  TO authenticated
  USING (COALESCE((auth.jwt() -> 'app_metadata' ->> 'is_admin')::boolean, false) = true)
  WITH CHECK (COALESCE((auth.jwt() -> 'app_metadata' ->> 'is_admin')::boolean, false) = true);

CREATE POLICY "Admins can delete assets"
  ON assets FOR DELETE
  TO authenticated
  USING (COALESCE((auth.jwt() -> 'app_metadata' ->> 'is_admin')::boolean, false) = true);

-- RLS Policies for asset_assignments
CREATE POLICY "Admins can view all asset assignments"
  ON asset_assignments FOR SELECT
  TO authenticated
  USING (COALESCE((auth.jwt() -> 'app_metadata' ->> 'is_admin')::boolean, false) = true);

CREATE POLICY "Admins can insert asset assignments"
  ON asset_assignments FOR INSERT
  TO authenticated
  WITH CHECK (COALESCE((auth.jwt() -> 'app_metadata' ->> 'is_admin')::boolean, false) = true);

CREATE POLICY "Admins can update asset assignments"
  ON asset_assignments FOR UPDATE
  TO authenticated
  USING (COALESCE((auth.jwt() -> 'app_metadata' ->> 'is_admin')::boolean, false) = true)
  WITH CHECK (COALESCE((auth.jwt() -> 'app_metadata' ->> 'is_admin')::boolean, false) = true);

CREATE POLICY "Admins can delete asset assignments"
  ON asset_assignments FOR DELETE
  TO authenticated
  USING (COALESCE((auth.jwt() -> 'app_metadata' ->> 'is_admin')::boolean, false) = true);

-- RLS Policies for asset_history
CREATE POLICY "Admins can view all asset history"
  ON asset_history FOR SELECT
  TO authenticated
  USING (COALESCE((auth.jwt() -> 'app_metadata' ->> 'is_admin')::boolean, false) = true);

CREATE POLICY "Admins can insert asset history"
  ON asset_history FOR INSERT
  TO authenticated
  WITH CHECK (COALESCE((auth.jwt() -> 'app_metadata' ->> 'is_admin')::boolean, false) = true);

-- Function to generate next asset tag for a business
CREATE OR REPLACE FUNCTION generate_asset_tag(p_business_id uuid)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_prefix text;
  v_number integer;
  v_tag text;
BEGIN
  SELECT id_prefix, next_asset_number INTO v_prefix, v_number
  FROM asset_businesses
  WHERE id = p_business_id
  FOR UPDATE;

  IF v_prefix IS NULL THEN
    RAISE EXCEPTION 'Business not found';
  END IF;

  v_tag := v_prefix || '-' || LPAD(v_number::text, 4, '0');

  UPDATE asset_businesses
  SET next_asset_number = next_asset_number + 1,
      updated_at = now()
  WHERE id = p_business_id;

  RETURN v_tag;
END;
$$;

-- Function to log asset history
CREATE OR REPLACE FUNCTION log_asset_history()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO asset_history (asset_id, action, details, performed_by)
    VALUES (NEW.id, 'Created', to_jsonb(NEW), NEW.created_by);
  ELSIF TG_OP = 'UPDATE' THEN
    INSERT INTO asset_history (asset_id, action, details, performed_by)
    VALUES (NEW.id, 'Updated', jsonb_build_object('old', to_jsonb(OLD), 'new', to_jsonb(NEW)), auth.uid());
  END IF;
  RETURN NEW;
END;
$$;

-- Create trigger for asset history logging
DROP TRIGGER IF EXISTS asset_history_trigger ON assets;
CREATE TRIGGER asset_history_trigger
  AFTER INSERT OR UPDATE ON assets
  FOR EACH ROW
  EXECUTE FUNCTION log_asset_history();

-- Force PostgREST to reload schema
NOTIFY pgrst, 'reload schema';