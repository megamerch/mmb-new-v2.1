# Login Issues - Troubleshooting Guide

## Security Notice: CSP Blocking `infird.com`

### What is this error?

If you see this error in your browser console:

```
Loading the script 'https://infird.com/cdn/...' violates the following Content Security Policy directive: "script-src 'self' 'unsafe-inline' 'unsafe-eval' blob: https://js.stripe.com"
```

**This is GOOD news!** Your Content Security Policy is working correctly and blocking a suspicious third-party script.

### What is `infird.com`?

`infird.com` is NOT part of our application. This appears to be:
- A browser extension injecting scripts
- Potential malware or adware
- An unwanted tracking script

### What should you do?

1. **Don't panic** - The CSP blocked it successfully
2. **Check your browser extensions:**
   - Open Chrome/Edge: `chrome://extensions`
   - Look for unfamiliar extensions
   - Disable or remove suspicious extensions

3. **Scan for malware:**
   - Run a full antivirus scan
   - Use tools like Malwarebytes

4. **Check for hijacked browser:**
   - Reset browser settings if needed
   - Clear all cookies and cache

5. **This error does NOT affect login** - It's just blocking unwanted scripts

---

## Login Error: 400 Bad Request

### Common Causes

The `400 Bad Request` error from Supabase auth typically means:

1. **Empty or invalid email/password**
   - Email field is empty
   - Password field is empty
   - Email format is incorrect

2. **Environment variables not set**
   - `VITE_SUPABASE_URL` is missing
   - `VITE_SUPABASE_ANON_KEY` is missing

3. **Browser cache issues**
   - Old cached JavaScript files
   - Stale session tokens

### Troubleshooting Steps

#### Step 1: Check Browser Console

1. Open DevTools (F12)
2. Go to Console tab
3. Look for these log messages:
   ```
   SIGNIN_START: Starting authentication
   Email validation failed
   Password validation failed
   ```

4. Check what data is being sent:
   ```
   SignIn form: Email length: X, Password length: Y
   ```

#### Step 2: Verify Credentials

1. Make sure email and password fields are not empty
2. Check for extra spaces in email
3. Verify email format is correct: `user@example.com`
4. Password should not be empty

#### Step 3: Clear Browser Cache

1. **Chrome/Edge:**
   - Press `Ctrl + Shift + Delete` (Windows) or `Cmd + Shift + Delete` (Mac)
   - Select "Cached images and files"
   - Click "Clear data"

2. **Firefox:**
   - Press `Ctrl + Shift + Delete` (Windows) or `Cmd + Shift + Delete` (Mac)
   - Check "Cache"
   - Click "Clear"

3. **Hard refresh the page:**
   - Windows: `Ctrl + Shift + R`
   - Mac: `Cmd + Shift + R`

#### Step 4: Check Network Tab

1. Open DevTools (F12)
2. Go to Network tab
3. Try to sign in
4. Look for the request to:
   ```
   POST https://[your-project].supabase.co/auth/v1/token?grant_type=password
   ```

5. Click on it and check:
   - **Headers tab**: Should have `Content-Type: application/json`
   - **Payload tab**: Should show email and password (password will be hidden)
   - **Response tab**: Should show error details

#### Step 5: Test with Different Browser

Try logging in with:
- Incognito/Private mode (to bypass extensions)
- Different browser (Chrome, Firefox, Safari)
- Different device (phone, tablet)

If it works in incognito mode, the issue is likely a browser extension.

#### Step 6: Verify Environment Variables (For Deployment)

If you're the admin, verify Netlify has these variables set:

1. Go to Netlify Dashboard → Your site
2. Site settings → Environment variables
3. Verify these exist:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
   - `VITE_STRIPE_PUBLISHABLE_KEY`

### What We Fixed

The latest update includes:

1. **Better input validation**
   - Checks if email is empty
   - Checks if password is empty
   - Validates email format

2. **Improved error messages**
   - "Email is required"
   - "Password is required"
   - "Invalid email format"
   - Clear, actionable error messages

3. **Better logging**
   - See exact email/password length
   - Track where authentication fails
   - Detailed error codes and messages

4. **Environment variable checks**
   - Verifies Supabase is configured
   - Shows clear error if missing

### Error Message Reference

| Error Message | Cause | Solution |
|--------------|-------|----------|
| "Email is required" | Email field empty | Enter your email |
| "Password is required" | Password field empty | Enter your password |
| "Invalid email format" | Email format wrong | Use format: user@example.com |
| "Invalid email or password" | Wrong credentials | Check spelling, try password reset |
| "System configuration error" | Missing environment variables | Contact support |
| "Supabase is not configured" | Missing env variables | Contact support |

### Still Having Issues?

1. **Check browser console** for detailed error messages
2. **Try incognito mode** to rule out extensions
3. **Clear cache completely** including cookies
4. **Try different browser** or device
5. **Contact support** with:
   - Browser version
   - Error messages from console
   - Network tab screenshot
   - Steps you've already tried

### Checking Logs

The new update adds detailed logging. After trying to log in:

1. Open DevTools → Console
2. Look for messages starting with:
   - `SIGNIN_START`
   - `SIGNIN_ERROR`
   - `SIGNIN_SUCCESS`

3. Copy these messages and send to support if needed

### Quick Checklist

Before reporting an issue, verify:

- [ ] Email field is not empty
- [ ] Password field is not empty
- [ ] Email format is valid (has @ and domain)
- [ ] Tried clearing browser cache
- [ ] Tried hard refresh (Ctrl+Shift+R)
- [ ] Tried incognito/private mode
- [ ] Tried different browser
- [ ] Checked browser console for errors
- [ ] Checked Network tab for failed requests
- [ ] Disabled suspicious browser extensions

### Security Note

**NEVER share:**
- Your password
- Your password reset link
- Console logs containing tokens or keys
- Network request headers containing "Authorization"

**Safe to share:**
- Error messages (not containing tokens)
- Email address being used
- Browser version and OS
- Steps to reproduce the issue
