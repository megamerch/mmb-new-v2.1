# Login Testing Guide

## Critical Fixes Applied

### 1. Fixed Redirect Loop
**Problem:** After successful login, the app was redirecting to `/` which immediately redirected back to `/signin`

**Solution:**
- SignIn now navigates to `/dashboard` instead of `/`
- Root route `/` now properly handles authenticated users via RootRedirect
- SignUp now navigates to `/dashboard` for consistency

### 2. Database Status
- Profiles table: ✅ Working
- RLS Policies: ✅ Configured correctly
- Admin JWT sync: ✅ Working
- Profile trigger: ✅ Working

## Test Accounts

### Admin Account
- Email: `hello@megamerchbranding.co.uk`
- Profile exists: ✅ Yes
- is_admin: ✅ true
- JWT metadata: ✅ Synced

### Recent Test Users
1. `test1111@wizardprinters.co.uk` - Regular user
2. `test6@wizardprinter.co.uk` - Regular user
3. `robreid100@gmail.com` - Regular user

## Testing Steps

### 1. Clear Browser Cache
- Open DevTools (F12)
- Go to Application/Storage tab
- Clear all site data
- Close and reopen browser

### 2. Test Regular User Login
1. Go to `/signin`
2. Enter test user credentials
3. Click "Sign In"
4. Expected: Redirect to `/dashboard` → then to `/orders/new` (order form)
5. Check console for errors

### 3. Test Admin Login
1. Go to `/signin`
2. Enter admin credentials
3. Click "Sign In"
4. Expected: Redirect to `/dashboard` → then to `/admin` (admin dashboard)
5. Check console for errors

### 4. Check Console Logs
Look for these key log messages:
- `SignIn form: Starting sign in process`
- `SignIn form: Sign in successful`
- `RootRedirect: Checking role redirect`
- `PrivateRoute: Access granted`

## Common Issues & Solutions

### Issue: Still seeing redirect loop
**Solution:** Hard refresh the page (Ctrl+Shift+R) to clear cached JavaScript

### Issue: "Invalid login credentials"
**Solution:**
- Verify email is correct
- Check password
- Try "Forgot Password" feature

### Issue: Console shows CORS errors
**Solution:** This is expected if accessing from a different domain

### Issue: Stuck on loading screen
**Solution:**
- Check browser console for errors
- Verify Supabase environment variables are set
- Check network tab for failed API calls

## What Changed

### Before
```typescript
// SignIn.tsx - Line 42
navigate('/', { replace: true }); // ❌ Wrong - causes redirect loop

// App.tsx - Line 82
<Route path="/" element={<Navigate to="/signin" replace />} /> // ❌ Always redirects
```

### After
```typescript
// SignIn.tsx - Line 42
navigate('/dashboard', { replace: true }); // ✅ Correct - goes to dashboard

// App.tsx - Line 82-86
<Route path="/" element={
  <PrivateRoute>
    <RootRedirect /> // ✅ Correct - checks user role and redirects
  </PrivateRoute>
} />
```

## Authentication Flow

```
User enters credentials
    ↓
SignIn component validates
    ↓
Calls AuthContext.signIn()
    ↓
Supabase authenticates
    ↓
Profile fetched from database
    ↓
Navigate to /dashboard
    ↓
PrivateRoute checks auth
    ↓
RootRedirect checks is_admin
    ↓
    ├─→ Admin: Navigate to /admin
    └─→ User: Show OrderForm at /
```

## Next Steps

1. Open the app in browser
2. Try logging in with any test account
3. Check if it properly redirects based on role
4. Report any errors you see in the console
