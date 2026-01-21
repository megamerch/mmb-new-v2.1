/*
  # Add Admin Policies for Saved Addresses

  1. Security Changes
    - Add SELECT policy for admins to view all user addresses
    - Add UPDATE policy for admins to modify any user address
    - Add DELETE policy for admins to remove any user address
    - Add INSERT policy for admins to create addresses for any user

  2. Notes
    - Admin status is checked via profiles table is_admin column
    - Uses security definer function to avoid recursion
*/

CREATE OR REPLACE FUNCTION public.is_admin_user()
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT COALESCE(
    (SELECT is_admin FROM public.profiles WHERE id = auth.uid()),
    false
  );
$$;

CREATE POLICY "Admins can view all addresses"
  ON public.saved_addresses
  FOR SELECT
  TO authenticated
  USING (public.is_admin_user());

CREATE POLICY "Admins can update any address"
  ON public.saved_addresses
  FOR UPDATE
  TO authenticated
  USING (public.is_admin_user())
  WITH CHECK (public.is_admin_user());

CREATE POLICY "Admins can delete any address"
  ON public.saved_addresses
  FOR DELETE
  TO authenticated
  USING (public.is_admin_user());

CREATE POLICY "Admins can insert addresses for any user"
  ON public.saved_addresses
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_admin_user() OR auth.uid() = user_id);