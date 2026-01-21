import React, { useState, useEffect } from 'react';
import { Shield, CheckCircle, XCircle, AlertTriangle, RefreshCw, User, Database, Lock } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';

interface AuthHealthCheck {
  name: string;
  status: 'pass' | 'fail' | 'warning';
  message: string;
  details?: string;
}

const AuthSystemDebug: React.FC = () => {
  const { user, session, profile, loading } = useAuth();
  const [healthChecks, setHealthChecks] = useState<AuthHealthCheck[]>([]);
  const [checking, setChecking] = useState(false);
  const [testResults, setTestResults] = useState<string[]>([]);

  const runHealthChecks = async () => {
    setChecking(true);
    setTestResults([]);
    const checks: AuthHealthCheck[] = [];

    // Check 1: Supabase Configuration
    try {
      const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
      const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

      if (!supabaseUrl || !supabaseKey) {
        checks.push({
          name: 'Supabase Configuration',
          status: 'fail',
          message: 'Environment variables not set',
          details: 'VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY missing'
        });
      } else if (supabaseUrl === 'your_supabase_url' || supabaseKey === 'your_supabase_anon_key') {
        checks.push({
          name: 'Supabase Configuration',
          status: 'fail',
          message: 'Using placeholder values',
          details: 'Update environment variables with real Supabase credentials'
        });
      } else {
        checks.push({
          name: 'Supabase Configuration',
          status: 'pass',
          message: 'Environment variables configured',
          details: `URL: ${supabaseUrl.substring(0, 30)}...`
        });
      }
    } catch (error) {
      checks.push({
        name: 'Supabase Configuration',
        status: 'fail',
        message: 'Error checking configuration',
        details: error instanceof Error ? error.message : 'Unknown error'
      });
    }

    // Check 2: Current Session
    try {
      const { data: { session: currentSession }, error } = await supabase.auth.getSession();

      if (error) {
        checks.push({
          name: 'Session Status',
          status: 'fail',
          message: 'Error fetching session',
          details: error.message
        });
      } else if (!currentSession) {
        checks.push({
          name: 'Session Status',
          status: 'warning',
          message: 'No active session',
          details: 'User is not logged in'
        });
      } else {
        const expiresAt = new Date(currentSession.expires_at! * 1000);
        const timeRemaining = Math.floor((expiresAt.getTime() - Date.now()) / 60000);

        checks.push({
          name: 'Session Status',
          status: 'pass',
          message: 'Active session found',
          details: `Expires in ${timeRemaining} minutes`
        });
      }
    } catch (error) {
      checks.push({
        name: 'Session Status',
        status: 'fail',
        message: 'Error checking session',
        details: error instanceof Error ? error.message : 'Unknown error'
      });
    }

    // Check 3: Profile Sync
    if (user) {
      try {
        const { data: profileData, error } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', user.id)
          .maybeSingle();

        if (error) {
          checks.push({
            name: 'Profile Sync',
            status: 'fail',
            message: 'Error fetching profile',
            details: error.message
          });
        } else if (!profileData) {
          checks.push({
            name: 'Profile Sync',
            status: 'fail',
            message: 'Profile not found',
            details: `User ${user.id} has no profile record`
          });
        } else {
          const emailMatch = profileData.email === user.email;
          checks.push({
            name: 'Profile Sync',
            status: emailMatch ? 'pass' : 'warning',
            message: emailMatch ? 'Profile synced correctly' : 'Email mismatch detected',
            details: `Profile ID: ${profileData.id.substring(0, 8)}...`
          });
        }
      } catch (error) {
        checks.push({
          name: 'Profile Sync',
          status: 'fail',
          message: 'Error checking profile',
          details: error instanceof Error ? error.message : 'Unknown error'
        });
      }
    } else {
      checks.push({
        name: 'Profile Sync',
        status: 'warning',
        message: 'No user logged in',
        details: 'Cannot check profile sync'
      });
    }

    // Check 4: Database Trigger
    try {
      const { data: triggerData, error } = await supabase.rpc('pg_get_functiondef', {
        funcoid: 'handle_new_user'
      }).single();

      if (error) {
        checks.push({
          name: 'Profile Creation Trigger',
          status: 'warning',
          message: 'Cannot verify trigger',
          details: 'Check requires elevated permissions'
        });
      } else {
        checks.push({
          name: 'Profile Creation Trigger',
          status: 'pass',
          message: 'Trigger function exists',
          details: 'handle_new_user function found'
        });
      }
    } catch (error) {
      checks.push({
        name: 'Profile Creation Trigger',
        status: 'warning',
        message: 'Cannot verify trigger',
        details: 'Function check not available'
      });
    }

    // Check 5: RLS Policies
    try {
      if (user) {
        // Try to read own profile
        const { error: readError } = await supabase
          .from('profiles')
          .select('id')
          .eq('id', user.id)
          .maybeSingle();

        if (readError) {
          checks.push({
            name: 'RLS Policies',
            status: 'fail',
            message: 'Cannot read own profile',
            details: readError.message
          });
        } else {
          checks.push({
            name: 'RLS Policies',
            status: 'pass',
            message: 'RLS policies working',
            details: 'Can read own profile successfully'
          });
        }
      } else {
        checks.push({
          name: 'RLS Policies',
          status: 'warning',
          message: 'Cannot test RLS',
          details: 'No user logged in'
        });
      }
    } catch (error) {
      checks.push({
        name: 'RLS Policies',
        status: 'fail',
        message: 'Error checking RLS',
        details: error instanceof Error ? error.message : 'Unknown error'
      });
    }

    // Check 6: Admin Status
    if (user && profile) {
      const isAdmin = profile.is_admin === true;
      checks.push({
        name: 'Admin Status',
        status: 'pass',
        message: isAdmin ? 'User has admin privileges' : 'Regular user account',
        details: `is_admin: ${isAdmin}`
      });
    } else if (user) {
      checks.push({
        name: 'Admin Status',
        status: 'warning',
        message: 'Profile not loaded',
        details: 'Cannot check admin status'
      });
    }

    setHealthChecks(checks);
    setChecking(false);
  };

  const testSignupFlow = () => {
    const results: string[] = [];
    results.push('=== SIGNUP FLOW CHECKLIST ===');
    results.push('');
    results.push('1. User fills signup form');
    results.push('   - Company Name (required)');
    results.push('   - Customer Name (required)');
    results.push('   - Email (required, valid format)');
    results.push('   - Password (required, min 6 chars)');
    results.push('');
    results.push('2. Frontend validation');
    results.push('   ✓ Email format validation');
    results.push('   ✓ Password strength check');
    results.push('   ✓ Duplicate email detection');
    results.push('');
    results.push('3. Supabase auth.signUp()');
    results.push('   → Creates auth.users record');
    results.push('   → Generates user ID');
    results.push('   → Sends confirmation email (if enabled)');
    results.push('');
    results.push('4. Database trigger fires');
    results.push('   → handle_new_user() function');
    results.push('   → Inserts into profiles table');
    results.push('   → Sets default values (is_admin: false)');
    results.push('');
    results.push('5. Profile update');
    results.push('   → Updates company_name');
    results.push('   → Updates customer_name');
    results.push('   → Uses retry logic (5 attempts)');
    results.push('');
    results.push('6. Session creation');
    results.push('   → AuthContext updates state');
    results.push('   → User redirected to dashboard');
    results.push('   → Profile loaded into context');
    results.push('');
    results.push('=== POTENTIAL FAILURE POINTS ===');
    results.push('');
    results.push('⚠️ Duplicate email: User already registered');
    results.push('⚠️ Weak password: Less than 6 characters');
    results.push('⚠️ Trigger delay: Profile not created immediately');
    results.push('⚠️ RLS policy: Cannot update profile after creation');
    results.push('⚠️ Network error: Connection timeout');
    results.push('⚠️ Email confirmation: User needs to verify email');

    setTestResults(results);
  };

  const testLoginFlow = () => {
    const results: string[] = [];
    results.push('=== LOGIN FLOW CHECKLIST ===');
    results.push('');
    results.push('1. User enters credentials');
    results.push('   - Email address');
    results.push('   - Password');
    results.push('');
    results.push('2. Frontend calls signInWithPassword()');
    results.push('   → Validates against auth.users');
    results.push('   → Checks encrypted_password');
    results.push('   → Verifies email_confirmed_at (if required)');
    results.push('');
    results.push('3. Session creation');
    results.push('   → Generates access_token (JWT)');
    results.push('   → Generates refresh_token');
    results.push('   → Sets expiration time');
    results.push('   → Stores in auth.sessions');
    results.push('');
    results.push('4. AuthContext updates');
    results.push('   → Sets user state');
    results.push('   → Sets session state');
    results.push('   → Fetches profile from database');
    results.push('   → Updates profile state');
    results.push('');
    results.push('5. Navigation');
    results.push('   → Redirects to dashboard');
    results.push('   → Admin users see admin panel');
    results.push('   → Regular users see customer view');
    results.push('');
    results.push('=== POTENTIAL FAILURE POINTS ===');
    results.push('');
    results.push('⚠️ Invalid credentials: Wrong email/password');
    results.push('⚠️ Email not confirmed: Verification pending');
    results.push('⚠️ Profile missing: Auth user without profile');
    results.push('⚠️ Session expired: Refresh token invalid');
    results.push('⚠️ Network error: Cannot reach Supabase');
    results.push('⚠️ RLS denial: Cannot read profile');

    setTestResults(results);
  };

  useEffect(() => {
    runHealthChecks();
  }, [user, session]);

  const getStatusIcon = (status: 'pass' | 'fail' | 'warning') => {
    switch (status) {
      case 'pass':
        return <CheckCircle className="w-5 h-5 text-green-600" />;
      case 'fail':
        return <XCircle className="w-5 h-5 text-red-600" />;
      case 'warning':
        return <AlertTriangle className="w-5 h-5 text-yellow-600" />;
    }
  };

  const getStatusColor = (status: 'pass' | 'fail' | 'warning') => {
    switch (status) {
      case 'pass':
        return 'bg-green-50 border-green-200';
      case 'fail':
        return 'bg-red-50 border-red-200';
      case 'warning':
        return 'bg-yellow-50 border-yellow-200';
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-lg shadow-md p-6">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center space-x-3">
            <Shield className="w-8 h-8 text-blue-600" />
            <div>
              <h2 className="text-2xl font-bold text-gray-900">Authentication System Debug</h2>
              <p className="text-sm text-gray-600">Monitor auth health and diagnose issues</p>
            </div>
          </div>
          <button
            onClick={runHealthChecks}
            disabled={checking}
            className="flex items-center space-x-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            <RefreshCw className={`w-4 h-4 ${checking ? 'animate-spin' : ''}`} />
            <span>Refresh Checks</span>
          </button>
        </div>

        {/* Current User Info */}
        <div className="mb-6 p-4 bg-gray-50 rounded-lg border border-gray-200">
          <div className="flex items-center space-x-2 mb-3">
            <User className="w-5 h-5 text-gray-600" />
            <h3 className="font-semibold text-gray-900">Current User Status</h3>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
            <div>
              <span className="font-medium text-gray-700">Logged In: </span>
              <span className={user ? 'text-green-600' : 'text-red-600'}>
                {user ? 'Yes' : 'No'}
              </span>
            </div>
            <div>
              <span className="font-medium text-gray-700">Loading: </span>
              <span className={loading ? 'text-yellow-600' : 'text-gray-900'}>
                {loading ? 'Yes' : 'No'}
              </span>
            </div>
            {user && (
              <>
                <div className="col-span-2">
                  <span className="font-medium text-gray-700">User ID: </span>
                  <code className="text-xs bg-gray-100 px-2 py-1 rounded">{user.id}</code>
                </div>
                <div className="col-span-2">
                  <span className="font-medium text-gray-700">Email: </span>
                  <span className="text-gray-900">{user.email}</span>
                </div>
              </>
            )}
            {profile && (
              <>
                <div>
                  <span className="font-medium text-gray-700">Company: </span>
                  <span className="text-gray-900">{profile.company_name || 'Not set'}</span>
                </div>
                <div>
                  <span className="font-medium text-gray-700">Customer: </span>
                  <span className="text-gray-900">{profile.customer_name || 'Not set'}</span>
                </div>
                <div>
                  <span className="font-medium text-gray-700">Admin: </span>
                  <span className={profile.is_admin ? 'text-green-600 font-semibold' : 'text-gray-600'}>
                    {profile.is_admin ? 'Yes' : 'No'}
                  </span>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Health Checks */}
        <div className="space-y-3">
          <div className="flex items-center space-x-2 mb-4">
            <Database className="w-5 h-5 text-gray-600" />
            <h3 className="font-semibold text-gray-900">System Health Checks</h3>
          </div>
          {healthChecks.map((check, index) => (
            <div
              key={index}
              className={`p-4 rounded-lg border ${getStatusColor(check.status)}`}
            >
              <div className="flex items-start space-x-3">
                {getStatusIcon(check.status)}
                <div className="flex-1">
                  <div className="flex items-center justify-between">
                    <h4 className="font-semibold text-gray-900">{check.name}</h4>
                  </div>
                  <p className="text-sm text-gray-700 mt-1">{check.message}</p>
                  {check.details && (
                    <p className="text-xs text-gray-600 mt-2 font-mono bg-white/50 px-2 py-1 rounded">
                      {check.details}
                    </p>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Flow Testing */}
        <div className="mt-6 pt-6 border-t border-gray-200">
          <div className="flex items-center space-x-2 mb-4">
            <Lock className="w-5 h-5 text-gray-600" />
            <h3 className="font-semibold text-gray-900">Flow Testing & Documentation</h3>
          </div>
          <div className="flex space-x-3 mb-4">
            <button
              onClick={testSignupFlow}
              className="flex-1 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors"
            >
              Test Signup Flow
            </button>
            <button
              onClick={testLoginFlow}
              className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
            >
              Test Login Flow
            </button>
          </div>
          {testResults.length > 0 && (
            <div className="bg-gray-900 text-green-400 p-4 rounded-lg font-mono text-xs overflow-x-auto">
              {testResults.map((line, index) => (
                <div key={index}>{line}</div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default AuthSystemDebug;
