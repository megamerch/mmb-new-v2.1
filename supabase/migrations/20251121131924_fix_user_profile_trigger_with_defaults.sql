/*
  # Fix user profile creation trigger

  Updates the handle_new_user trigger to set default values for required fields.

  ## Changes
  - Drop and recreate handle_new_user function with default values for company_name and customer_name
  - These can be updated later by the user via UPDATE
*/

-- Drop existing function
DROP FUNCTION IF EXISTS handle_new_user() CASCADE;

-- Recreate with default values
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, email, company_name, customer_name, created_at, updated_at)
  VALUES (
    NEW.id,
    NEW.email,
    '',  -- Default empty string, will be updated by signup flow
    '',  -- Default empty string, will be updated by signup flow
    NOW(),
    NOW()
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Recreate trigger
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION handle_new_user();
