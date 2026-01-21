# Admin User Management Guide

This guide explains how to manage admin users, create new admin accounts, and troubleshoot user-related issues in the MMB Robotics Order System.

## Table of Contents

1. [Creating Admin Users](#creating-admin-users)
2. [Revoking Admin Access](#revoking-admin-access)
3. [User Account Troubleshooting](#user-account-troubleshooting)
4. [Profile Management](#profile-management)
5. [Security Best Practices](#security-best-practices)

---

## Creating Admin Users

### Method 1: Promote Existing User to Admin

If a user has already signed up and you want to make them an admin:

```sql
-- Update the profile table
UPDATE profiles
SET is_admin = true
WHERE email = 'user@example.com';

-- Update the auth JWT metadata (required for JWT-based policies)
UPDATE auth.users
SET raw_app_meta_data =
  raw_app_meta_data || '{"is_admin": true}'::jsonb
WHERE email = 'user@example.com';

-- Force a schema cache refresh to ensure RLS policies recognize the change
NOTIFY pgrst, 'reload schema';
```

### Method 2: Create New Admin User via Supabase Dashboard

1. Go to Supabase Dashboard > Authentication > Users
2. Click "Add User"
3. Fill in email and password
4. After creating the user, run the SQL from Method 1 to promote them to admin

### Method 3: Bulk Admin Creation Script

```sql
-- Function to create an admin user
CREATE OR REPLACE FUNCTION create_admin_user(
  user_email TEXT,
  user_password TEXT,
  company_name TEXT DEFAULT '',
  customer_name TEXT DEFAULT ''
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  new_user_id UUID;
  result jsonb;
BEGIN
  -- This function should be called via Supabase Edge Function or Dashboard
  -- It requires elevated permissions that regular users don't have

  -- Note: Direct user creation via SQL is not recommended
  -- Use Supabase Dashboard or Admin API instead

  result := jsonb_build_object(
    'success', false,
    'message', 'Please use Supabase Dashboard or Admin API to create users'
  );

  RETURN result;
END;
$$;
```

---

## Revoking Admin Access

To remove admin privileges from a user:

```sql
-- Remove admin flag from profile
UPDATE profiles
SET is_admin = false
WHERE email = 'user@example.com';

-- Remove admin flag from JWT metadata
UPDATE auth.users
SET raw_app_meta_data =
  raw_app_meta_data - 'is_admin'
WHERE email = 'user@example.com';

-- Force schema cache refresh
NOTIFY pgrst, 'reload schema';
```

---

## User Account Troubleshooting

### Check if User Profile Exists

```sql
SELECT
  u.id,
  u.email,
  u.created_at,
  u.email_confirmed_at,
  u.last_sign_in_at,
  p.company_name,
  p.customer_name,
  p.is_admin
FROM auth.users u
LEFT JOIN profiles p ON u.id = p.id
WHERE u.email = 'user@example.com';
```

### Find Users Without Profiles

```sql
SELECT
  u.id,
  u.email,
  u.created_at
FROM auth.users u
LEFT JOIN profiles p ON u.id = p.id
WHERE p.id IS NULL;
```

### Create Missing Profile Manually

```sql
-- If a user exists but has no profile
INSERT INTO profiles (id, email, company_name, customer_name, is_admin, created_at, updated_at)
SELECT
  u.id,
  u.email,
  '',
  '',
  false,
  NOW(),
  NOW()
FROM auth.users u
LEFT JOIN profiles p ON u.id = p.id
WHERE u.email = 'user@example.com'
  AND p.id IS NULL;
```

### Check Profile Creation Trigger

```sql
-- Verify the trigger exists and is enabled
SELECT
  tgname as trigger_name,
  tgrelid::regclass as table_name,
  proname as function_name,
  tgenabled as enabled
FROM pg_trigger
JOIN pg_proc ON pg_trigger.tgfoid = pg_proc.oid
WHERE proname LIKE '%handle_new_user%';

-- Expected result: trigger should be enabled (O = enabled in origin and replica)
```

### Test Profile Creation Trigger

```sql
-- View the trigger function definition
SELECT pg_get_functiondef(oid)
FROM pg_proc
WHERE proname = 'handle_new_user';

-- The function should:
-- 1. Be SECURITY DEFINER
-- 2. Set search_path = public
-- 3. Insert into profiles with default values
-- 4. Use ON CONFLICT DO NOTHING
```

---

## Profile Management

### Update User Profile Information

```sql
-- Update company and customer name
UPDATE profiles
SET
  company_name = 'New Company Name',
  customer_name = 'New Customer Name',
  updated_at = NOW()
WHERE email = 'user@example.com';
```

### View User Order History

```sql
SELECT
  o.order_number,
  o.status,
  o.total_amount,
  o.created_at,
  COUNT(oi.id) as item_count
FROM orders o
JOIN order_items oi ON o.id = oi.id
WHERE o.user_id = (SELECT id FROM profiles WHERE email = 'user@example.com')
GROUP BY o.id
ORDER BY o.created_at DESC;
```

### Check User's Total Orders

```sql
SELECT
  p.email,
  p.company_name,
  p.total_meters_ordered,
  COUNT(o.id) as total_orders,
  SUM(o.total_amount) as total_spent
FROM profiles p
LEFT JOIN orders o ON p.id = o.user_id
WHERE p.email = 'user@example.com'
GROUP BY p.id;
```

---

## Security Best Practices

### 1. Admin User Best Practices

- Never share admin credentials
- Use strong, unique passwords for admin accounts
- Regularly audit admin user list
- Remove admin access when no longer needed
- Use separate admin accounts (don't use customer accounts as admin)

### 2. Verify Admin Access is Working

```sql
-- Check which users have admin access
SELECT
  email,
  company_name,
  is_admin,
  created_at
FROM profiles
WHERE is_admin = true
ORDER BY created_at;

-- Verify JWT metadata includes admin flag
SELECT
  email,
  (raw_app_meta_data->>'is_admin')::boolean as jwt_admin_flag,
  raw_app_meta_data
FROM auth.users
WHERE (raw_app_meta_data->>'is_admin')::boolean = true;
```

### 3. Audit Admin Actions

```sql
-- View recent admin activity (if audit logging is enabled)
-- This requires setting up audit triggers separately
SELECT
  table_name,
  operation,
  changed_at,
  changed_by
FROM audit_log
WHERE changed_by IN (
  SELECT id FROM profiles WHERE is_admin = true
)
ORDER BY changed_at DESC
LIMIT 50;
```

### 4. Row Level Security (RLS) Verification

```sql
-- List all RLS policies for profiles table
SELECT
  schemaname,
  tablename,
  policyname,
  cmd,
  qual,
  with_check
FROM pg_policies
WHERE tablename = 'profiles'
ORDER BY cmd;

-- Verify is_admin_user function exists
SELECT
  proname,
  pg_get_functiondef(oid)
FROM pg_proc
WHERE proname = 'is_admin_user';
```

---

## Common Issues and Solutions

### Issue 1: User Can't Sign In

**Symptoms**: User gets "Invalid credentials" error

**Diagnosis**:
```sql
SELECT
  email,
  email_confirmed_at,
  last_sign_in_at
FROM auth.users
WHERE email = 'user@example.com';
```

**Solutions**:
- If `email_confirmed_at` is NULL, user needs to confirm their email
- If user forgot password, use password reset flow
- Check if account is locked or banned

### Issue 2: Admin Can't Access Admin Panel

**Symptoms**: Admin user redirected to customer view

**Diagnosis**:
```sql
-- Check if is_admin is set in both places
SELECT
  u.email,
  p.is_admin as profile_admin,
  (u.raw_app_meta_data->>'is_admin')::boolean as jwt_admin
FROM auth.users u
JOIN profiles p ON u.id = p.id
WHERE u.email = 'admin@example.com';
```

**Solution**:
```sql
-- Ensure both flags are set
UPDATE profiles SET is_admin = true WHERE email = 'admin@example.com';
UPDATE auth.users
SET raw_app_meta_data = raw_app_meta_data || '{"is_admin": true}'::jsonb
WHERE email = 'admin@example.com';

-- User needs to sign out and sign in again for JWT to update
```

### Issue 3: New User Profile Not Created

**Symptoms**: User signed up but has no profile

**Diagnosis**:
```sql
-- Check if trigger fired
SELECT
  u.id,
  u.email,
  u.created_at,
  p.id as profile_id
FROM auth.users u
LEFT JOIN profiles p ON u.id = p.id
WHERE u.email = 'user@example.com';
```

**Solution**:
```sql
-- Manually create the missing profile
INSERT INTO profiles (id, email, company_name, customer_name, is_admin, created_at, updated_at)
VALUES (
  (SELECT id FROM auth.users WHERE email = 'user@example.com'),
  'user@example.com',
  '',
  '',
  false,
  NOW(),
  NOW()
);
```

---

## Quick Reference

### List All Users
```sql
SELECT email, company_name, is_admin, created_at
FROM profiles
ORDER BY created_at DESC;
```

### List All Admins
```sql
SELECT email, company_name, created_at
FROM profiles
WHERE is_admin = true;
```

### Delete User Account (Careful!)
```sql
-- This will cascade delete orders, files, etc.
DELETE FROM auth.users WHERE email = 'user@example.com';
-- Profile will be automatically deleted via foreign key cascade
```

### Reset User Password (via Supabase Dashboard)
1. Go to Authentication > Users
2. Find the user
3. Click "..." menu > "Reset password"
4. User will receive password reset email

---

## Emergency Recovery

If you get locked out of admin accounts:

1. Access Supabase Dashboard directly (you have project owner access)
2. Go to SQL Editor
3. Run emergency admin creation:

```sql
-- Make ANY user an admin (use carefully!)
UPDATE profiles
SET is_admin = true
WHERE email = 'your-email@example.com';

UPDATE auth.users
SET raw_app_meta_data = raw_app_meta_data || '{"is_admin": true}'::jsonb
WHERE email = 'your-email@example.com';
```

4. Sign out and sign in again to refresh JWT

---

## Support

For issues not covered in this guide:
- Check the Auth System Debug panel: `/debug`
- Review auth logs in browser console
- Contact support: hello@megamerchbranding.co.uk
