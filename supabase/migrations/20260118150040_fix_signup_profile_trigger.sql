/*
  # Fix User Profile Creation Trigger
  
  This migration ensures the trigger exists to automatically create profiles
  when new users sign up.
  
  1. Changes
    - Recreates the handle_new_user function with proper security
    - Drops and recreates the trigger on auth.users
    - Ensures all required profile fields have defaults
    - Adds exception handling to prevent signup failures
  
  2. Security
    - Function runs with SECURITY DEFINER to bypass RLS
    - Uses SET search_path for security
    - Only creates profile, doesn't grant additional permissions
*/

-- Recreate handle_new_user function with proper security settings
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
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
EXCEPTION WHEN OTHERS THEN
  -- Log the error but don't fail the signup
  RAISE WARNING 'Failed to create profile for user %: %', NEW.id, SQLERRM;
  RETURN NEW;
END;
$$;

-- Drop existing trigger if it exists
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;

-- Create trigger to automatically create profile on signup
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();