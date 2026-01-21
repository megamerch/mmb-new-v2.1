/*
  # Fix Profile Trigger to Extract Signup Data
  
  This migration updates the handle_new_user trigger function to automatically
  extract company_name and customer_name from the user's metadata during signup,
  ensuring the account settings page is pre-populated with signup data.
  
  1. Changes
    - Extract company_name from raw_user_meta_data
    - Extract customer_name from raw_user_meta_data
    - Profile is created with correct data immediately
    - No need for additional UPDATE after signup
  
  2. Data Flow
    - User signs up with company and customer name
    - Data is stored in auth.users.raw_user_meta_data
    - Trigger extracts and saves to profiles table
    - Account Settings page automatically shows the data
  
  3. Security
    - Function maintains SECURITY DEFINER
    - Bypasses RLS during profile creation
    - Only reads from auth.users metadata
*/

-- Recreate handle_new_user function to extract metadata
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_error_detail text;
  v_company_name text;
  v_customer_name text;
BEGIN
  -- Temporarily bypass RLS for this operation
  SET LOCAL row_security = off;
  
  -- Extract company_name and customer_name from user metadata
  v_company_name := COALESCE(
    NEW.raw_user_meta_data->>'company_name',
    ''
  );
  
  v_customer_name := COALESCE(
    NEW.raw_user_meta_data->>'customer_name',
    ''
  );
  
  -- Insert the profile with extracted metadata
  INSERT INTO public.profiles (
    id, 
    email, 
    company_name, 
    customer_name, 
    is_admin, 
    total_meters_ordered,
    company_logo_url,
    created_at, 
    updated_at
  )
  VALUES (
    NEW.id,
    NEW.email,
    v_company_name,
    v_customer_name,
    false,
    0,
    NULL,
    NOW(),
    NOW()
  )
  ON CONFLICT (id) DO NOTHING;
  
  RETURN NEW;
EXCEPTION 
  WHEN unique_violation THEN
    -- Profile already exists, this is OK
    RETURN NEW;
  WHEN OTHERS THEN
    -- Log detailed error information
    GET STACKED DIAGNOSTICS v_error_detail = MESSAGE_TEXT;
    RAISE WARNING 'Failed to create profile for user % (email: %): % (SQLSTATE: %)', 
      NEW.id, NEW.email, v_error_detail, SQLSTATE;
    -- Don't fail the signup, but log the error
    RETURN NEW;
END;
$$;

-- Ensure trigger exists (should already exist, but we're being safe)
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- Grant necessary permissions
GRANT INSERT ON public.profiles TO postgres;

-- Notify PostgREST to reload schema cache
NOTIFY pgrst, 'reload schema';