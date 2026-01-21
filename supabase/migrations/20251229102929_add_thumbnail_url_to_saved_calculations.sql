/*
  # Add Thumbnail URL to Saved Calculations

  1. Changes
    - Add `thumbnail_url` column to `saved_calculations` table
      - Type: text (nullable)
      - Stores the generated sheet layout preview as a data URL
      - Shows how logos are arranged on the sheet

  2. Purpose
    - Enable display of sheet layout previews in the Saved Calculations page
    - Users can see the calculated arrangement without opening the calculator
    - Improves visual identification of saved calculations

  3. Notes
    - Column is nullable to support existing calculations
    - Stores base64 data URL of the canvas-generated preview
    - No default value needed
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'saved_calculations' AND column_name = 'thumbnail_url'
  ) THEN
    ALTER TABLE saved_calculations ADD COLUMN thumbnail_url text;
  END IF;
END $$;