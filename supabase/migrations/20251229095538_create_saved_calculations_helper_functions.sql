/*
  # Create helper functions for saved_calculations
  
  1. Functions
    - `toggle_calculation_favorite` - Toggles favorite status, returns new state
    - `archive_calculation` - Sets is_archived to true
    - `unarchive_calculation` - Sets is_archived to false
  
  2. Security
    - All functions check ownership via auth.uid()
*/

CREATE OR REPLACE FUNCTION toggle_calculation_favorite(calculation_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  new_value boolean;
BEGIN
  UPDATE saved_calculations
  SET is_favorite = NOT COALESCE(is_favorite, false),
      updated_at = now()
  WHERE id = calculation_id
    AND user_id = auth.uid()
  RETURNING is_favorite INTO new_value;
  
  RETURN new_value;
END;
$$;

CREATE OR REPLACE FUNCTION archive_calculation(calculation_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  UPDATE saved_calculations
  SET is_archived = true,
      updated_at = now()
  WHERE id = calculation_id
    AND user_id = auth.uid();
END;
$$;

CREATE OR REPLACE FUNCTION unarchive_calculation(calculation_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  UPDATE saved_calculations
  SET is_archived = false,
      updated_at = now()
  WHERE id = calculation_id
    AND user_id = auth.uid();
END;
$$;