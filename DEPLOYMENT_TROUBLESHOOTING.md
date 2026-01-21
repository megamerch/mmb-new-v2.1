# Netlify Deployment Troubleshooting Guide

## Issue: Website Not Updating After Deployment

If your Netlify site is not showing the latest changes after deploying from GitHub, follow these steps:

## Quick Fixes

### 1. Clear Netlify Build Cache

**Option A: Through Netlify UI**
1. Go to your Netlify dashboard
2. Click on your site
3. Go to "Site settings" → "Build & deploy" → "Build settings"
4. Click "Clear build cache" button
5. Trigger a new deploy

**Option B: Redeploy Without Cache**
1. Go to "Deploys" tab
2. Click "Trigger deploy" dropdown
3. Select "Clear cache and deploy site"

### 2. Force Browser Cache Refresh

After deployment, clear your browser cache:
- **Chrome/Edge**: Ctrl+Shift+Delete (Windows) or Cmd+Shift+Delete (Mac)
- **Firefox**: Ctrl+Shift+Delete (Windows) or Cmd+Shift+Delete (Mac)
- **Safari**: Cmd+Option+E (Mac)

Or do a hard refresh:
- **Windows**: Ctrl+F5 or Ctrl+Shift+R
- **Mac**: Cmd+Shift+R

### 3. Verify Build Status

1. Go to Netlify dashboard → "Deploys"
2. Check the latest deploy:
   - **Published**: Deploy was successful
   - **Failed**: Check build logs for errors
   - **Building**: Wait for completion

### 4. Check Build Logs

1. Click on the deploy
2. Review the build log for:
   - `npm ci --include=dev && npm run build` - should run successfully
   - `✓ built in X.XXs` - confirms Vite built successfully
   - Any error messages

## Common Issues and Solutions

### Issue: "Build appears successful but site shows old version"

**Solution**: The CDN is serving cached files

1. In Netlify dashboard, go to "Site settings" → "Build & deploy" → "Post processing"
2. Make sure "Asset optimization" is turned OFF (it can cause caching issues)
3. Redeploy your site

### Issue: "Environment variables not updating"

**Solution**: Check environment variables in Netlify

1. Go to "Site settings" → "Environment variables"
2. Verify all required variables are set:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
   - `VITE_STRIPE_PUBLISHABLE_KEY`
3. If changed, redeploy

### Issue: "Build succeeds but shows blank page"

**Solution**: Check for console errors

1. Open browser DevTools (F12)
2. Check Console tab for errors
3. Check Network tab for failed requests
4. If you see CSP errors, verify the Content-Security-Policy header in netlify.toml

### Issue: "Old JavaScript files being served"

**Solution**: Verify cache headers

The current setup uses:
- Assets (`/assets/*`): Cached for 1 year with `immutable`
- `index.html`: Not cached (`max-age=0`)

Vite automatically generates unique filenames for assets (e.g., `index-DgZ_LKHP.js`), so old files should never be served if `index.html` is fresh.

If still seeing old files:
1. Check browser DevTools → Network tab
2. Look for any files without the hash in the filename
3. Verify `index.html` has the correct asset references

## Verification Steps

### 1. Check Build Version

The package.json shows version: `"mmb-v2.0"`

After deployment, verify this in the browser console:
```javascript
console.log('App version:', import.meta.env.VITE_APP_VERSION || 'mmb-v2.0');
```

### 2. Check Build Output

Look for these files in the deploy log:
```
dist/index.html
dist/assets/index-[hash].css
dist/assets/index-[hash].js
```

The hash should be different for each build with code changes.

### 3. Check Network Requests

In DevTools Network tab:
1. Refresh the page (Ctrl+Shift+R)
2. Look at the `index.html` request
   - Should have `Cache-Control: public, max-age=0, must-revalidate`
   - Should be a fresh load (not from cache)
3. Look at asset files (JavaScript/CSS)
   - Should have unique hashes in filenames
   - Can be cached since filenames change

## Advanced Troubleshooting

### Force Deploy Hook

Create a deploy hook for emergency deployments:

1. Go to "Site settings" → "Build & deploy" → "Build hooks"
2. Click "Add build hook"
3. Name it "Force Rebuild"
4. Copy the webhook URL
5. To trigger: `curl -X POST -d {} YOUR_WEBHOOK_URL`

### Check Git Commit Hash

Netlify shows which Git commit was deployed. Verify:
1. In Netlify deploy details, check "Commit" field
2. Compare with your GitHub repository's latest commit
3. If different, Netlify is deploying an old commit

### Deploy from Local

If GitHub auto-deploy is failing:
1. Install Netlify CLI: `npm install -g netlify-cli`
2. Login: `netlify login`
3. Build locally: `npm run build`
4. Deploy: `netlify deploy --prod`

## Prevention Tips

1. **Use Deploy Previews**: Enable deploy previews for pull requests to test before merging
2. **Monitor Deploys**: Set up Slack/email notifications for deploy status
3. **Version Tracking**: Add a version indicator in the UI (see below)
4. **Lock File**: Commit package-lock.json to ensure consistent builds
5. **Node Version**: Specify exact Node version in netlify.toml (currently set to 18)

## Need More Help?

If none of these solutions work:

1. Check Netlify status page: https://www.netlifystatus.com/
2. Review Netlify support docs: https://docs.netlify.com/
3. Contact Netlify support with your site ID and deploy ID
4. Check the #deploying-issues channel in this project

## Quick Checklist

- [ ] Clear Netlify build cache
- [ ] Clear browser cache / hard refresh
- [ ] Verify latest commit is deployed
- [ ] Check build logs for errors
- [ ] Verify environment variables are set
- [ ] Check for console errors in browser
- [ ] Confirm asset files have unique hashes
- [ ] Try incognito/private browsing mode
- [ ] Test on different device/network
- [ ] Check Netlify status page
