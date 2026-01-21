/*
  # Increase Storage File Size Limits

  1. Changes
    - Update user-files bucket to allow files up to 50MB (for large 300 DPI production PNG files)
    - Update order-files bucket to allow files up to 50MB
    - Update company-logos bucket to allow files up to 10MB

  2. Notes
    - Production PNG files at 300 DPI can be 10-30MB for full sheets
    - This ensures smooth upload of high-resolution production files
*/

-- Update user-files bucket to allow 50MB files
UPDATE storage.buckets
SET file_size_limit = 52428800
WHERE id = 'user-files';

-- Update order-files bucket to allow 50MB files
UPDATE storage.buckets
SET file_size_limit = 52428800
WHERE id = 'order-files';

-- Update company-logos bucket to allow 10MB files
UPDATE storage.buckets
SET file_size_limit = 10485760
WHERE id = 'company-logos';
