/*
  # Fix Admin Permissions and Order Number Generation

  1. Fixes
    - Recreates is_admin_user() function with more robust admin detection
    - Updates all admin RLS policies to use the improved function
    - Fixes order_number column to allow NULL initially (trigger will set it)
    - Ensures order_sequence table has proper data
    
  2. Tables Affected
    - profiles: Updated RLS policies for admin access
    - companies: Updated RLS policies  
    - asset_businesses: Updated RLS policies
    - qr_codes: Updated RLS policies
    - orders: Fixed order_number constraint

  3. Security
    - Admin detection now checks both JWT app_metadata and profiles table
    - All admin policies updated for consistency
*/

-- Drop and recreate is_admin_user function with better logic
CREATE OR REPLACE FUNCTION public.is_admin_user()
RETURNS boolean
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  jwt_admin boolean;
  profile_admin boolean;
  current_user_id uuid;
BEGIN
  -- Get current user ID
  current_user_id := auth.uid();
  
  -- If no user is logged in, return false
  IF current_user_id IS NULL THEN
    RETURN false;
  END IF;
  
  -- Check JWT app_metadata for is_admin (primary method)
  BEGIN
    jwt_admin := COALESCE(
      (current_setting('request.jwt.claims', true)::jsonb -> 'app_metadata' ->> 'is_admin')::boolean,
      false
    );
  EXCEPTION WHEN OTHERS THEN
    jwt_admin := false;
  END;
  
  -- If JWT says admin, return true immediately
  IF jwt_admin THEN
    RETURN true;
  END IF;
  
  -- Fallback: check profiles table directly (bypass RLS with SECURITY DEFINER)
  SELECT COALESCE(is_admin, false) INTO profile_admin
  FROM profiles
  WHERE id = current_user_id;
  
  RETURN COALESCE(profile_admin, false);
END;
$$;

-- Fix orders table: make order_number nullable so trigger can set it
ALTER TABLE orders ALTER COLUMN order_number DROP NOT NULL;

-- Ensure order_sequence table exists and has data
CREATE TABLE IF NOT EXISTS order_sequence (
  id integer PRIMARY KEY DEFAULT 1,
  current_number integer NOT NULL DEFAULT 0,
  updated_at timestamptz DEFAULT now(),
  CONSTRAINT single_row CHECK (id = 1)
);

-- Insert initial row if not exists
INSERT INTO order_sequence (id, current_number, updated_at)
VALUES (1, 0, now())
ON CONFLICT (id) DO NOTHING;

-- Recreate set_order_number trigger function
CREATE OR REPLACE FUNCTION public.set_order_number()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Only set order_number if it's NULL
  IF NEW.order_number IS NULL THEN
    NEW.order_number := get_next_order_number();
  END IF;
  RETURN NEW;
END;
$$;

-- Recreate get_next_order_number function  
CREATE OR REPLACE FUNCTION public.get_next_order_number()
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  next_num integer;
  order_num text;
BEGIN
  -- Lock the row and increment the number atomically
  UPDATE order_sequence
  SET 
    current_number = current_number + 1,
    updated_at = now()
  WHERE id = 1
  RETURNING current_number INTO next_num;
  
  -- If no row exists, create one
  IF next_num IS NULL THEN
    INSERT INTO order_sequence (id, current_number, updated_at)
    VALUES (1, 1, now())
    ON CONFLICT (id) DO UPDATE SET current_number = order_sequence.current_number + 1
    RETURNING current_number INTO next_num;
  END IF;
  
  -- Format as MMB-P-00001, MMB-P-00002, etc.
  order_num := 'MMB-P-' || LPAD(COALESCE(next_num, 1)::text, 5, '0');
  
  RETURN order_num;
END;
$$;

-- Ensure trigger exists
DROP TRIGGER IF EXISTS trigger_set_order_number ON orders;
CREATE TRIGGER trigger_set_order_number
  BEFORE INSERT ON orders
  FOR EACH ROW
  EXECUTE FUNCTION set_order_number();

-- Update profiles RLS policies for admin access
DROP POLICY IF EXISTS "Admins can view all profiles via JWT" ON profiles;
DROP POLICY IF EXISTS "Admins can update all profiles via JWT" ON profiles;
DROP POLICY IF EXISTS "Admins can view all profiles" ON profiles;
DROP POLICY IF EXISTS "Admins can update all profiles" ON profiles;

CREATE POLICY "Admins can view all profiles"
  ON profiles FOR SELECT
  TO authenticated
  USING (is_admin_user());

CREATE POLICY "Admins can update all profiles"
  ON profiles FOR UPDATE
  TO authenticated
  USING (is_admin_user())
  WITH CHECK (is_admin_user());

-- Update companies RLS policies
DROP POLICY IF EXISTS "Admins can view all companies" ON companies;
DROP POLICY IF EXISTS "Admins can insert companies" ON companies;
DROP POLICY IF EXISTS "Admins can update companies" ON companies;
DROP POLICY IF EXISTS "Admins can delete companies" ON companies;

CREATE POLICY "Admins can view all companies"
  ON companies FOR SELECT
  TO authenticated
  USING (is_admin_user());

CREATE POLICY "Admins can insert companies"
  ON companies FOR INSERT
  TO authenticated
  WITH CHECK (is_admin_user());

CREATE POLICY "Admins can update companies"
  ON companies FOR UPDATE
  TO authenticated
  USING (is_admin_user())
  WITH CHECK (is_admin_user());

CREATE POLICY "Admins can delete companies"
  ON companies FOR DELETE
  TO authenticated
  USING (is_admin_user());

-- Update asset_businesses RLS policies
DROP POLICY IF EXISTS "Admins can view asset businesses" ON asset_businesses;
DROP POLICY IF EXISTS "Admins can insert asset businesses" ON asset_businesses;
DROP POLICY IF EXISTS "Admins can update asset businesses" ON asset_businesses;
DROP POLICY IF EXISTS "Admins can delete asset businesses" ON asset_businesses;

CREATE POLICY "Admins can view asset businesses"
  ON asset_businesses FOR SELECT
  TO authenticated
  USING (is_admin_user());

CREATE POLICY "Admins can insert asset businesses"
  ON asset_businesses FOR INSERT
  TO authenticated
  WITH CHECK (is_admin_user());

CREATE POLICY "Admins can update asset businesses"
  ON asset_businesses FOR UPDATE
  TO authenticated
  USING (is_admin_user())
  WITH CHECK (is_admin_user());

CREATE POLICY "Admins can delete asset businesses"
  ON asset_businesses FOR DELETE
  TO authenticated
  USING (is_admin_user());

-- Update qr_codes RLS policies
DROP POLICY IF EXISTS "Admins can view all QR codes" ON qr_codes;
DROP POLICY IF EXISTS "Admins can insert QR codes" ON qr_codes;
DROP POLICY IF EXISTS "Admins can update QR codes" ON qr_codes;
DROP POLICY IF EXISTS "Admins can delete QR codes" ON qr_codes;

CREATE POLICY "Admins can view all QR codes"
  ON qr_codes FOR SELECT
  TO authenticated
  USING (is_admin_user());

CREATE POLICY "Admins can insert QR codes"
  ON qr_codes FOR INSERT
  TO authenticated
  WITH CHECK (is_admin_user());

CREATE POLICY "Admins can update QR codes"
  ON qr_codes FOR UPDATE
  TO authenticated
  USING (is_admin_user())
  WITH CHECK (is_admin_user());

CREATE POLICY "Admins can delete QR codes"
  ON qr_codes FOR DELETE
  TO authenticated
  USING (is_admin_user());

-- Notify PostgREST to reload schema cache
NOTIFY pgrst, 'reload schema';