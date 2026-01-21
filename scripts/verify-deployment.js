#!/usr/bin/env node

const https = require('https');

const SITE_URL = process.env.SITE_URL || 'https://your-site.netlify.app';
const VERSION = 'mmb-v2.0';

console.log('\n🔍 Verifying Netlify Deployment\n');
console.log(`Site URL: ${SITE_URL}`);
console.log(`Expected Version: ${VERSION}\n`);

https.get(SITE_URL, (res) => {
  let data = '';

  res.on('data', (chunk) => {
    data += chunk;
  });

  res.on('end', () => {
    console.log('✅ Site is reachable\n');

    console.log('📋 Response Headers:');
    console.log(`  Cache-Control: ${res.headers['cache-control']}`);
    console.log(`  Content-Type: ${res.headers['content-type']}`);
    console.log(`  Date: ${res.headers['date']}\n`);

    if (res.headers['cache-control']?.includes('max-age=0')) {
      console.log('✅ index.html has correct cache headers (not cached)');
    } else {
      console.log('⚠️  Warning: index.html may be cached');
    }

    const assetMatches = data.match(/\/assets\/index-([a-zA-Z0-9]+)\.js/g);
    if (assetMatches && assetMatches.length > 0) {
      console.log('\n📦 JavaScript Assets:');
      assetMatches.forEach(match => {
        console.log(`  ${match}`);
      });
      console.log('\n✅ Assets have unique hashes (cache busting enabled)');
    } else {
      console.log('\n⚠️  Warning: Could not find hashed asset files');
    }

    if (data.includes('ErrorBoundary')) {
      console.log('✅ New error handling code detected');
    } else {
      console.log('⚠️  Could not verify error handling in HTML');
    }

    console.log('\n🎯 Verification Complete!\n');
    console.log('Next steps:');
    console.log('  1. Clear your browser cache (Ctrl+Shift+Delete)');
    console.log('  2. Do a hard refresh (Ctrl+Shift+R or Cmd+Shift+R)');
    console.log('  3. Check the version indicator in bottom-right corner');
    console.log('  4. Look for "mmb-v2.0" with "Error Handling: ✓ Yes"\n');
  });

}).on('error', (err) => {
  console.error('❌ Error:', err.message);
  console.log('\nPossible issues:');
  console.log('  - Site URL is incorrect');
  console.log('  - Site is not deployed yet');
  console.log('  - Network connectivity issues\n');
  process.exit(1);
});
