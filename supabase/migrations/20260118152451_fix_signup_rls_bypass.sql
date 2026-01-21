/*
  # Fix Signup Profile Creation - Bypass RLS
  
  The issue: The trigger function has SECURITY DEFINER but RLS still applies.
  The INSERT policy requires authenticated role, but during trigger execution,
  the context may not be fully established yet.
  
  1. Changes
    - Modify handle_new_user function to explicitly bypass RLS using SET LOCAL
    - Remove silent exception handling to surface real errors in logs
    - Add better error handling that doesn't mask issues
  
  2. Security
    - Function still uses SECURITY DEFINER (runs as postgres)
    - Only creates profiles for new auth.users, no other permissions
    - SET LOCAL ensures RLS is only disabled for this transaction
*/

-- Recreate handle_new_user function with RLS bypass
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_error_detail text;
BEGIN
  -- Temporarily bypass RLS for this operation
  SET LOCAL row_security = off;
  
  -- Insert the profile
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
    '',
    '',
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

-- Ensure trigger exists
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- Grant necessary permissions to postgres role (function owner)
GRANT INSERT ON public.profiles TO postgres;

-- Notify PostgREST to reload schema cache
NOTIFY pgrst, 'reload schema';