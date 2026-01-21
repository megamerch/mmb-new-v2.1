# Authentication System Complete Guide

Comprehensive documentation for the MMB Robotics Order System authentication flow, troubleshooting, and maintenance.

## System Overview

The authentication system uses **Supabase Auth** with automatic profile creation, role-based access control (RBAC), and Row Level Security (RLS) policies.

### Key Components

1. **Supabase Auth** - Handles user authentication and session management
2. **Profiles Table** - Stores user metadata (company, name, admin status)
3. **Database Trigger** - Automatically creates profiles for new users
4. **RLS Policies** - Enforces data access control
5. **AuthContext** - React context for managing auth state
6. **Auth Logger** - Structured logging for debugging

---

## Authentication Flows

### 1. Sign Up Flow

```
User fills signup form
    ↓
Frontend validation
    ↓
supabase.auth.signUp()
    ├─→ Creates auth.users record
    ├─→ Generates user UUID
    └─→ Sends confirmation email (if enabled)
    ↓
Database trigger fires: handle_new_user()
    ├─→ Inserts into profiles table
    ├─→ Sets default values
    └─→ Uses ON CONFLICT DO NOTHING
    ↓
Frontend updates profile
    ├─→ Retry logic (5 attempts, 500ms delay)
    ├─→ Sets company_name
    └─→ Sets customer_name
    ↓
Session created
    ├─→ AuthContext updates
    ├─→ Profile loaded
    └─→ User redirected to dashboard
```

**Key Files:**
- Frontend: `src/components/Auth/SignUp.tsx`
- Context: `src/contexts/AuthContext.tsx`
- Migration: `supabase/migrations/*handle_new_user*.sql`

### 2. Sign In Flow

```
User enters credentials
    ↓
supabase.auth.signInWithPassword()
    ├─→ Validates email/password
    ├─→ Checks email_confirmed_at
    └─→ Generates JWT tokens
    ↓
Session created
    ├─→ Access token (JWT)
    ├─→ Refresh token
    └─→ Stored in auth.sessions
    ↓
AuthContext updates
    ├─→ Sets user state
    ├─→ Sets session state
    ├─→ Fetches profile
    └─→ Updates profile state
    ↓
Navigation
    ├─→ Admin → Admin Dashboard
    └─→ Regular → Customer View
```

**Key Files:**
- Frontend: `src/components/Auth/SignIn.tsx`
- Context: `src/contexts/AuthContext.tsx`

### 3. Sign Out Flow

```
User clicks Sign Out
    ↓
Clear browser storage
    ├─→ localStorage cleared
    └─→ sessionStorage cleared
    ↓
Clear auth state
    ├─→ setSession(null)
    ├─→ setUser(null)
    └─→ setProfile(null)
    ↓
supabase.auth.signOut()
    ├─→ Invalidates session
    └─→ Removes tokens
    ↓
Redirect to login
```

**Key Files:**
- Context: `src/contexts/AuthContext.tsx`

### 4. Session Restoration Flow

```
Page loads/refreshes
    ↓
AuthContext initializes
    ↓
supabase.auth.getSession()
    ├─→ Checks stored tokens
    ├─→ Validates expiration
    └─→ Refreshes if needed
    ↓
If session valid:
    ├─→ Fetch profile
    ├─→ Update auth state
    └─→ Continue to app
    ↓
If session invalid:
    └─→ Redirect to login
```

**Key Files:**
- Context: `src/contexts/AuthContext.tsx` (useEffect initialization)

---

## Database Architecture

### Tables

#### auth.users (Managed by Supabase)
```sql
- id (uuid, PK)
- email (text)
- encrypted_password (text)
- email_confirmed_at (timestamptz)
- raw_app_meta_data (jsonb)  -- Stores { is_admin: true }
- raw_user_meta_data (jsonb)
- created_at (timestamptz)
- last_sign_in_at (timestamptz)
```

#### public.profiles
```sql
- id (uuid, PK, FK → auth.users.id)
- email (text)
- company_name (text)
- customer_name (text)
- is_admin (boolean, default: false)
- company_logo_url (text)
- total_meters_ordered (numeric, default: 0)
- created_at (timestamptz)
- updated_at (timestamptz)
```

### Database Trigger

```sql
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();
```

Function: `handle_new_user()`
- **Security**: DEFINER
- **Search Path**: public
- **Purpose**: Auto-create profile when user signs up

### Row Level Security (RLS)

#### profiles Table Policies

**SELECT Policies:**
1. "Users can read own profile" - `auth.uid() = id`
2. "Admins can view all profiles" - `is_admin_user()`

**INSERT Policies:**
1. "Users can insert own profile" - `auth.uid() = id`

**UPDATE Policies:**
1. "Users can update own profile" - Restricted fields (can't change is_admin, total_meters_ordered)
2. "Admins can update all profiles" - `is_admin_user()`

#### Helper Functions

```sql
CREATE FUNCTION is_admin_user()
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  RETURN COALESCE(
    (auth.jwt() -> 'app_metadata' ->> 'is_admin')::boolean,
    false
  );
END;
$$;
```

---

## Admin User Management

### Creating an Admin User

**Step 1**: User signs up normally through the signup form

**Step 2**: Promote to admin via SQL

```sql
-- Update profile table
UPDATE profiles
SET is_admin = true
WHERE email = 'admin@example.com';

-- Update JWT metadata (CRITICAL!)
UPDATE auth.users
SET raw_app_meta_data = raw_app_meta_data || '{"is_admin": true}'::jsonb
WHERE email = 'admin@example.com';

-- Force schema cache reload
NOTIFY pgrst, 'reload schema';
```

**Step 3**: User must sign out and sign in again for JWT to update

### Admin vs Regular User

| Feature | Regular User | Admin User |
|---------|-------------|------------|
| View own profile | ✅ | ✅ |
| View all profiles | ❌ | ✅ |
| Update own profile | ✅ (restricted) | ✅ |
| Update any profile | ❌ | ✅ |
| Access admin panel | ❌ | ✅ |
| View all orders | ❌ | ✅ |
| Manage stock | ❌ | ✅ |

---

## Debugging and Monitoring

### Auth System Debug Panel

Access at: `/debug`

**Features:**
- Real-time health checks
- Session status monitoring
- Profile sync verification
- RLS policy testing
- Flow documentation
- Error log viewing

### Auth Logger

Structured logging system for all auth events:

```typescript
import { authLogger } from './utils/authLogger';

// Log events with context
authLogger.log('SIGNIN_START', 'Starting authentication', {
  email: 'user@example.com'
});

// View logs
authLogger.getLogs();

// Get statistics
authLogger.getStats();

// Export logs
authLogger.exportLogs();
```

### Console Logging

All auth events are logged to the browser console with color-coded indicators:

- 🔄 Blue - Process started
- ✅ Green - Success
- ❌ Red - Error
- ⏰ Yellow - Session events
- ♻️ Cyan - Session restored

---

## Common Issues and Solutions

### Issue 1: "User already registered" Error

**Cause**: Email already exists in database

**Solution**:
```typescript
// In SignUp.tsx, error is caught and user-friendly message shown:
"This email address is already registered. Please sign in instead or use a different email."
```

**User Action**: Use sign in page or different email

### Issue 2: Profile Not Created After Signup

**Symptoms**:
- User can sign in but has no profile data
- Errors when accessing protected routes

**Diagnosis**:
```sql
SELECT u.id, u.email, p.id as profile_id
FROM auth.users u
LEFT JOIN profiles p ON u.id = p.id
WHERE u.email = 'user@example.com';
```

**Solution 1**: Check trigger is enabled
```sql
SELECT tgname, tgenabled
FROM pg_trigger
JOIN pg_proc ON pg_trigger.tgfoid = pg_proc.oid
WHERE proname = 'handle_new_user';
```

**Solution 2**: Manually create profile
```sql
INSERT INTO profiles (id, email, company_name, customer_name, is_admin)
SELECT id, email, '', '', false
FROM auth.users
WHERE email = 'user@example.com';
```

### Issue 3: Admin Can't Access Admin Panel

**Cause**: is_admin flag not set in JWT metadata

**Diagnosis**:
```sql
SELECT
  email,
  (raw_app_meta_data->>'is_admin')::boolean as jwt_admin,
  (SELECT is_admin FROM profiles WHERE id = auth.users.id) as profile_admin
FROM auth.users
WHERE email = 'admin@example.com';
```

**Solution**:
```sql
-- Set both flags
UPDATE profiles SET is_admin = true WHERE email = 'admin@example.com';
UPDATE auth.users
SET raw_app_meta_data = raw_app_meta_data || '{"is_admin": true}'::jsonb
WHERE email = 'admin@example.com';
```

**Important**: User must sign out and sign in again!

### Issue 4: Session Expired/Invalid

**Symptoms**:
- User suddenly logged out
- "Session error" in console
- Redirect to login page

**Causes**:
- Refresh token expired (default: 7 days)
- Token manually invalidated
- Session cleared from browser

**Solution**:
- User signs in again
- Check Supabase Auth settings for token expiration time
- Ensure browser allows cookies

### Issue 5: Email Confirmation Required

**Symptoms**:
- Signup successful but can't sign in
- "Email not confirmed" error

**Diagnosis**:
```sql
SELECT email, email_confirmed_at
FROM auth.users
WHERE email = 'user@example.com';
```

**Solution**:
- Check email for confirmation link
- Resend confirmation email via Supabase Dashboard
- Disable email confirmation in Supabase settings (if appropriate)

### Issue 6: RLS Policy Denying Access

**Symptoms**:
- "Row Level Security policy violation" error
- Can't read own profile data

**Diagnosis**:
```sql
-- Test if RLS is enabled
SELECT tablename, rowsecurity
FROM pg_tables
WHERE tablename = 'profiles';

-- List active policies
SELECT policyname, cmd, qual
FROM pg_policies
WHERE tablename = 'profiles';
```

**Solution**:
- Verify policies exist and are correctly written
- Check auth.uid() matches user's ID
- Ensure user has valid session

---

## Security Best Practices

### 1. Password Requirements

- Minimum 6 characters (enforced by Supabase)
- Consider implementing client-side strength checker
- Encourage unique passwords

### 2. Session Management

- Sessions expire after inactivity (configurable in Supabase)
- Refresh tokens used for extending sessions
- Always call `signOut()` when user logs out

### 3. Admin Access Control

- Store is_admin in both `profiles.is_admin` AND `auth.users.raw_app_meta_data`
- JWT metadata is tamper-proof (signed by Supabase)
- Use JWT metadata for RLS policies
- Never trust client-side is_admin checks

### 4. Data Protection

- All sensitive data protected by RLS
- Users can only access their own data
- Admins have controlled elevated access
- Never expose API keys or secrets in client code

### 5. Error Handling

- Never expose sensitive error details to users
- Log detailed errors server-side
- Show user-friendly messages client-side
- Use authLogger for debugging

---

## Testing Checklist

### Signup Tests
- [ ] Successful signup with valid data
- [ ] Duplicate email rejection
- [ ] Invalid email format rejection
- [ ] Weak password rejection
- [ ] Profile automatically created
- [ ] Company/customer name saved correctly
- [ ] User redirected to dashboard

### Sign In Tests
- [ ] Successful login with correct credentials
- [ ] Invalid credentials rejection
- [ ] Email not confirmed error (if enabled)
- [ ] Profile loaded after login
- [ ] Admin users redirected to admin panel
- [ ] Regular users redirected to customer view

### Sign Out Tests
- [ ] User session cleared
- [ ] Browser storage cleared
- [ ] Redirect to login page
- [ ] Can't access protected routes after logout

### Session Tests
- [ ] Session persists across page refreshes
- [ ] Session restored on browser restart
- [ ] Session expires after timeout
- [ ] Refresh token updates session
- [ ] Invalid session redirects to login

### RLS Tests
- [ ] Users can read own profile
- [ ] Users can't read other profiles
- [ ] Admins can read all profiles
- [ ] Users can update own profile (restricted fields)
- [ ] Admins can update any profile

### Profile Tests
- [ ] Profile created on signup
- [ ] Profile synced with auth.users email
- [ ] Profile update triggers work
- [ ] Default values applied correctly

---

## Maintenance Tasks

### Weekly
- [ ] Review auth logs for suspicious activity
- [ ] Check for failed login attempts
- [ ] Verify all admin accounts are legitimate

### Monthly
- [ ] Audit admin user list
- [ ] Review and update RLS policies if needed
- [ ] Check for orphaned profiles
- [ ] Test signup/login flows

### Quarterly
- [ ] Review and update password policies
- [ ] Update authentication documentation
- [ ] Review session timeout settings
- [ ] Performance audit of auth queries

---

## Environment Variables

Required for production:

```env
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key
```

**CRITICAL**: Never commit `.env` files to git!

---

## Support and Resources

### Internal Resources
- Auth Debug Panel: `/debug`
- Admin Guide: `ADMIN_USER_MANAGEMENT.md`
- This Guide: `AUTHENTICATION_SYSTEM_GUIDE.md`

### External Resources
- [Supabase Auth Docs](https://supabase.com/docs/guides/auth)
- [Supabase RLS Guide](https://supabase.com/docs/guides/auth/row-level-security)
- [JWT Debugger](https://jwt.io/)

### Contact
- Support: hello@megamerchbranding.co.uk
- Emergency: Check Supabase Dashboard logs

---

## Appendix: SQL Quick Reference

### View All Users
```sql
SELECT u.email, u.created_at, u.last_sign_in_at, p.company_name, p.is_admin
FROM auth.users u
LEFT JOIN profiles p ON u.id = p.id
ORDER BY u.created_at DESC;
```

### Find User By Email
```sql
SELECT * FROM profiles WHERE email = 'user@example.com';
```

### Count Users by Type
```sql
SELECT
  COUNT(*) FILTER (WHERE is_admin = true) as admin_count,
  COUNT(*) FILTER (WHERE is_admin = false) as user_count,
  COUNT(*) as total_count
FROM profiles;
```

### Recent Signups
```sql
SELECT email, created_at
FROM auth.users
WHERE created_at > NOW() - INTERVAL '7 days'
ORDER BY created_at DESC;
```

### Users Who Haven't Confirmed Email
```sql
SELECT email, created_at
FROM auth.users
WHERE email_confirmed_at IS NULL
ORDER BY created_at DESC;
```

---

*Last Updated: January 2026*
*Version: 2.0*
