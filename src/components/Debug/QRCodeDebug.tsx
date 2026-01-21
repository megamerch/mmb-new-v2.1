import React, { useState } from 'react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import { QrCode, CheckCircle, XCircle, AlertTriangle, RefreshCw, Database, Shield, Zap } from 'lucide-react';

interface TestResult {
  name: string;
  status: 'success' | 'error' | 'warning';
  message: string;
  details?: string;
  duration?: number;
}

interface DiagnosticResults {
  timestamp: string;
  user: {
    id?: string;
    email?: string;
    isAdmin?: boolean;
  };
  tests: TestResult[];
  summary: {
    total: number;
    passed: number;
    failed: number;
    warnings: number;
  };
}

const QRCodeDebug: React.FC = () => {
  const { user, profile } = useAuth();
  const [testing, setTesting] = useState(false);
  const [results, setResults] = useState<DiagnosticResults | null>(null);

  const runQRCodeDiagnostics = async () => {
    setTesting(true);
    setResults(null);

    const tests: TestResult[] = [];
    let testQRCodeId: string | null = null;

    const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;

    console.log('Starting QR Code diagnostics...');

    try {
      let start = Date.now();
      console.log('Test 1: Authentication Status');
      try {
        const { data: { user: authUser }, error: authError } = await supabase.auth.getUser();

        if (authError) {
          tests.push({
            name: '1. Authentication Status',
            status: 'error',
            message: 'Authentication error',
            details: authError.message,
            duration: Date.now() - start
          });
        } else if (!authUser) {
          tests.push({
            name: '1. Authentication Status',
            status: 'error',
            message: 'Not authenticated',
            details: 'You must be logged in to manage QR codes',
            duration: Date.now() - start
          });
        } else {
          tests.push({
            name: '1. Authentication Status',
            status: 'success',
            message: `Authenticated as ${authUser.email}`,
            details: `User ID: ${authUser.id}`,
            duration: Date.now() - start
          });
        }
      } catch (err: any) {
        tests.push({
          name: '1. Authentication Status',
          status: 'error',
          message: 'Exception thrown',
          details: err.message,
          duration: Date.now() - start
        });
      }

      start = Date.now();
      console.log('Test 2: Admin Status Sources');
      try {
        const { data: { session } } = await supabase.auth.getSession();
        const jwtAdminStatus = session?.user?.app_metadata?.is_admin;

        const { data: profileData } = await supabase
          .from('profiles')
          .select('is_admin')
          .eq('id', user?.id || '')
          .maybeSingle();
        const profileAdminStatus = profileData?.is_admin;

        const adminDetails = [
          `JWT app_metadata.is_admin: ${jwtAdminStatus === undefined ? 'NOT SET' : String(jwtAdminStatus)}`,
          `Profile is_admin: ${profileAdminStatus === undefined ? 'NOT SET' : String(profileAdminStatus)}`,
          '',
          'The is_admin_user() function checks BOTH sources.',
          'If either is true, admin access is granted.'
        ].join('\n');

        if (jwtAdminStatus === true || profileAdminStatus === true) {
          tests.push({
            name: '2. Admin Status Sources',
            status: 'success',
            message: 'Admin flag found',
            details: adminDetails,
            duration: Date.now() - start
          });
        } else {
          tests.push({
            name: '2. Admin Status Sources',
            status: 'error',
            message: 'No admin flag set',
            details: adminDetails + '\n\nTo fix: Set is_admin=true in the profiles table for this user.',
            duration: Date.now() - start
          });
        }
      } catch (err: any) {
        tests.push({
          name: '2. Admin Status Sources',
          status: 'error',
          message: 'Exception thrown',
          details: err.message,
          duration: Date.now() - start
        });
      }

      start = Date.now();
      console.log('Test 3: Admin Function Check');
      try {
        const { data: isAdminData, error: adminError } = await supabase.rpc('is_admin_user');

        if (adminError) {
          tests.push({
            name: '3. Admin Function Check (RPC)',
            status: 'error',
            message: 'Function call failed',
            details: `Error: ${adminError.message}\nHint: ${adminError.hint || 'None'}\nCode: ${adminError.code}`,
            duration: Date.now() - start
          });
        } else if (isAdminData === true) {
          tests.push({
            name: '3. Admin Function Check (RPC)',
            status: 'success',
            message: 'Admin access confirmed',
            details: 'is_admin_user() returned true - database function working correctly',
            duration: Date.now() - start
          });
        } else {
          tests.push({
            name: '3. Admin Function Check (RPC)',
            status: 'error',
            message: 'Not an admin',
            details: 'is_admin_user() returned false. You need admin privileges to manage QR codes.',
            duration: Date.now() - start
          });
        }
      } catch (err: any) {
        tests.push({
          name: '3. Admin Function Check (RPC)',
          status: 'error',
          message: 'Exception thrown',
          details: err.message,
          duration: Date.now() - start
        });
      }

      start = Date.now();
      console.log('Test 4: QR Codes Table Access');
      try {
        const { error: selectError, count } = await supabase
          .from('qr_codes')
          .select('*', { count: 'exact', head: true });

        if (selectError) {
          tests.push({
            name: '4. QR Codes Table Access',
            status: 'error',
            message: 'SELECT failed',
            details: `Error: ${selectError.message}\nHint: ${selectError.hint || 'None'}\nCode: ${selectError.code}\n\nThis usually means RLS policies are blocking access.`,
            duration: Date.now() - start
          });
        } else {
          tests.push({
            name: '4. QR Codes Table Access',
            status: 'success',
            message: 'Table accessible',
            details: `Found ${count ?? 0} QR codes in database`,
            duration: Date.now() - start
          });
        }
      } catch (err: any) {
        tests.push({
          name: '4. QR Codes Table Access',
          status: 'error',
          message: 'Exception thrown',
          details: err.message,
          duration: Date.now() - start
        });
      }

      start = Date.now();
      console.log('Test 5: QR Code INSERT Test');
      try {
        const { data: { user: currentUser } } = await supabase.auth.getUser();
        if (!currentUser) {
          tests.push({
            name: '5. QR Code INSERT Test',
            status: 'error',
            message: 'Not authenticated',
            details: 'Cannot test INSERT without authentication',
            duration: Date.now() - start
          });
        } else {
          const testShortCode = `debug_${Date.now()}`;
          const testData = {
            user_id: currentUser.id,
            name: `Debug Test QR - ${new Date().toISOString()}`,
            short_code: testShortCode,
            target_url: 'https://example.com/debug-test',
            qr_content: `https://example.com/qr/${testShortCode}`,
            qr_type: 'url',
            description: 'Test QR code created by debug tool',
            fg_color: '#000000',
            bg_color: '#FFFFFF',
            size: 256,
            error_correction: 'M',
            include_margin: true,
            tags: ['debug', 'test'],
          };

          const { data: insertData, error: insertError } = await supabase
            .from('qr_codes')
            .insert(testData)
            .select()
            .single();

          if (insertError) {
            tests.push({
              name: '5. QR Code INSERT Test',
              status: 'error',
              message: 'INSERT failed',
              details: `Error: ${insertError.message}\nHint: ${insertError.hint || 'None'}\nCode: ${insertError.code}\nDetails: ${insertError.details || 'None'}\n\nFull error:\n${JSON.stringify(insertError, null, 2)}`,
              duration: Date.now() - start
            });
          } else {
            testQRCodeId = insertData.id;
            tests.push({
              name: '5. QR Code INSERT Test',
              status: 'success',
              message: 'INSERT successful',
              details: `Created QR code with ID: ${insertData.id}\nShort code: ${insertData.short_code}`,
              duration: Date.now() - start
            });
          }
        }
      } catch (err: any) {
        tests.push({
          name: '5. QR Code INSERT Test',
          status: 'error',
          message: 'Exception thrown',
          details: `${err.message}\n\nStack: ${err.stack}`,
          duration: Date.now() - start
        });
      }

      start = Date.now();
      console.log('Test 6: QR Code SELECT Test');
      try {
        const { data: selectData, error: selectError } = await supabase
          .from('qr_codes')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(5);

        if (selectError) {
          tests.push({
            name: '6. QR Code SELECT Test',
            status: 'error',
            message: 'SELECT failed',
            details: `Error: ${selectError.message}\nHint: ${selectError.hint || 'None'}\nCode: ${selectError.code}`,
            duration: Date.now() - start
          });
        } else {
          tests.push({
            name: '6. QR Code SELECT Test',
            status: 'success',
            message: `Retrieved ${selectData?.length || 0} QR codes`,
            details: selectData?.length ? `Latest: ${selectData[0].name} (${selectData[0].short_code})` : 'No QR codes found',
            duration: Date.now() - start
          });
        }
      } catch (err: any) {
        tests.push({
          name: '6. QR Code SELECT Test',
          status: 'error',
          message: 'Exception thrown',
          details: err.message,
          duration: Date.now() - start
        });
      }

      start = Date.now();
      console.log('Test 7: QR Code UPDATE Test');
      if (!testQRCodeId) {
        tests.push({
          name: '7. QR Code UPDATE Test',
          status: 'warning',
          message: 'Skipped',
          details: 'No test QR code to update (INSERT may have failed)',
          duration: Date.now() - start
        });
      } else {
        try {
          const { data: updateData, error: updateError } = await supabase
            .from('qr_codes')
            .update({
              description: `Updated by debug tool at ${new Date().toISOString()}`,
              updated_at: new Date().toISOString()
            })
            .eq('id', testQRCodeId)
            .select()
            .single();

          if (updateError) {
            tests.push({
              name: '7. QR Code UPDATE Test',
              status: 'error',
              message: 'UPDATE failed',
              details: `Error: ${updateError.message}\nHint: ${updateError.hint || 'None'}\nCode: ${updateError.code}`,
              duration: Date.now() - start
            });
          } else {
            tests.push({
              name: '7. QR Code UPDATE Test',
              status: 'success',
              message: 'UPDATE successful',
              details: `Updated QR code: ${updateData.name}`,
              duration: Date.now() - start
            });
          }
        } catch (err: any) {
          tests.push({
            name: '7. QR Code UPDATE Test',
            status: 'error',
            message: 'Exception thrown',
            details: err.message,
            duration: Date.now() - start
          });
        }
      }

      start = Date.now();
      console.log('Test 8: QR Code Scans Table');
      try {
        const { error: scansError, count: scansCount } = await supabase
          .from('qr_code_scans')
          .select('*', { count: 'exact', head: true });

        if (scansError) {
          tests.push({
            name: '8. QR Code Scans Table',
            status: 'error',
            message: 'SELECT failed',
            details: `Error: ${scansError.message}\nHint: ${scansError.hint || 'None'}\nCode: ${scansError.code}`,
            duration: Date.now() - start
          });
        } else {
          tests.push({
            name: '8. QR Code Scans Table',
            status: 'success',
            message: 'Scans table accessible',
            details: `Found ${scansCount ?? 0} scan records`,
            duration: Date.now() - start
          });
        }
      } catch (err: any) {
        tests.push({
          name: '8. QR Code Scans Table',
          status: 'error',
          message: 'Exception thrown',
          details: err.message,
          duration: Date.now() - start
        });
      }

      start = Date.now();
      console.log('Test 9: Edge Function Test');
      try {
        const testUrl = `${supabaseUrl}/functions/v1/qr-redirect/test`;
        const response = await fetch(testUrl, {
          method: 'GET',
          headers: { 'Content-Type': 'application/json' }
        });

        if (response.status === 404) {
          tests.push({
            name: '9. QR Redirect Edge Function',
            status: 'success',
            message: 'Edge function deployed',
            details: `Status: 404 (expected for invalid short code)\nEndpoint: ${testUrl}\n\nThis is correct - the function is working and correctly returning 404 for non-existent codes.`,
            duration: Date.now() - start
          });
        } else if (response.status === 302 || response.status === 301) {
          tests.push({
            name: '9. QR Redirect Edge Function',
            status: 'success',
            message: 'Edge function working',
            details: `Status: ${response.status} (redirect)\nEndpoint: ${testUrl}`,
            duration: Date.now() - start
          });
        } else {
          const text = await response.text();
          tests.push({
            name: '9. QR Redirect Edge Function',
            status: response.ok ? 'success' : 'warning',
            message: `Response: ${response.status}`,
            details: `Endpoint: ${testUrl}\nResponse: ${text.substring(0, 500)}`,
            duration: Date.now() - start
          });
        }
      } catch (err: any) {
        tests.push({
          name: '9. QR Redirect Edge Function',
          status: 'error',
          message: 'Request failed',
          details: `${err.message}\n\nThis could indicate the edge function is not deployed.`,
          duration: Date.now() - start
        });
      }

      start = Date.now();
      console.log('Test 10: Cleanup');
      if (!testQRCodeId) {
        tests.push({
          name: '10. Cleanup Test Data',
          status: 'success',
          message: 'No cleanup needed',
          details: 'No test data was created',
          duration: Date.now() - start
        });
      } else {
        try {
          const { error: deleteError } = await supabase
            .from('qr_codes')
            .delete()
            .eq('id', testQRCodeId);

          if (deleteError) {
            tests.push({
              name: '10. Cleanup Test Data',
              status: 'warning',
              message: 'Cleanup failed',
              details: `Error: ${deleteError.message}\n\nTest QR code ID: ${testQRCodeId}`,
              duration: Date.now() - start
            });
          } else {
            tests.push({
              name: '10. Cleanup Test Data',
              status: 'success',
              message: 'Cleanup complete',
              details: `Deleted test QR code: ${testQRCodeId}`,
              duration: Date.now() - start
            });
          }
        } catch (err: any) {
          tests.push({
            name: '10. Cleanup Test Data',
            status: 'error',
            message: 'Exception thrown',
            details: err.message,
            duration: Date.now() - start
          });
        }
      }

      console.log('Diagnostics complete');

      const summary = {
        total: tests.length,
        passed: tests.filter(t => t.status === 'success').length,
        failed: tests.filter(t => t.status === 'error').length,
        warnings: tests.filter(t => t.status === 'warning').length
      };

      setResults({
        timestamp: new Date().toISOString(),
        user: {
          id: user?.id,
          email: user?.email,
          isAdmin: profile?.is_admin
        },
        tests,
        summary
      });

    } catch (error: any) {
      console.error('Diagnostics failed:', error);
      tests.push({
        name: 'Fatal Error',
        status: 'error',
        message: 'Diagnostics crashed',
        details: error.message
      });

      setResults({
        timestamp: new Date().toISOString(),
        user: {
          id: user?.id,
          email: user?.email,
          isAdmin: profile?.is_admin
        },
        tests,
        summary: {
          total: tests.length,
          passed: tests.filter(t => t.status === 'success').length,
          failed: tests.filter(t => t.status === 'error').length,
          warnings: tests.filter(t => t.status === 'warning').length
        }
      });
    } finally {
      setTesting(false);
    }
  };

  const getStatusIcon = (status: TestResult['status']) => {
    switch (status) {
      case 'success':
        return <CheckCircle className="w-5 h-5 text-green-600" />;
      case 'error':
        return <XCircle className="w-5 h-5 text-red-600" />;
      case 'warning':
        return <AlertTriangle className="w-5 h-5 text-amber-600" />;
    }
  };

  const getStatusBg = (status: TestResult['status']) => {
    switch (status) {
      case 'success':
        return 'bg-green-50 border-green-200';
      case 'error':
        return 'bg-red-50 border-red-200';
      case 'warning':
        return 'bg-amber-50 border-amber-200';
    }
  };

  return (
    <div className="bg-white rounded-lg shadow-lg p-6">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center space-x-3">
          <QrCode className="h-6 w-6 text-blue-600" />
          <div>
            <h2 className="text-xl font-bold text-gray-900">QR Code System Debug</h2>
            <p className="text-sm text-gray-600">Test QR code creation, RLS policies, and edge function</p>
          </div>
        </div>
        <button
          onClick={runQRCodeDiagnostics}
          disabled={testing}
          className="flex items-center space-x-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors"
        >
          {testing ? (
            <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white" />
          ) : (
            <Zap className="h-4 w-4" />
          )}
          <span>{testing ? 'Running Tests...' : 'Run All Tests'}</span>
        </button>
      </div>

      {results && (
        <div className="space-y-6">
          <div className="flex items-center gap-6 p-4 bg-gray-50 rounded-lg">
            <div className="flex items-center gap-2">
              <CheckCircle className="w-5 h-5 text-green-600" />
              <span className="font-medium text-green-700">{results.summary.passed} passed</span>
            </div>
            <div className="flex items-center gap-2">
              <XCircle className="w-5 h-5 text-red-600" />
              <span className="font-medium text-red-700">{results.summary.failed} failed</span>
            </div>
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-amber-600" />
              <span className="font-medium text-amber-700">{results.summary.warnings} warnings</span>
            </div>
          </div>

          <div className="space-y-3">
            {results.tests.map((test, index) => (
              <div
                key={index}
                className={`p-4 rounded-lg border ${getStatusBg(test.status)}`}
              >
                <div className="flex items-start gap-3">
                  {getStatusIcon(test.status)}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between">
                      <h4 className="font-medium text-gray-900">{test.name}</h4>
                      {test.duration !== undefined && (
                        <span className="text-xs text-gray-500">{test.duration}ms</span>
                      )}
                    </div>
                    <p className="text-sm text-gray-700 mt-1">{test.message}</p>
                    {test.details && (
                      <pre className="mt-2 text-xs text-gray-600 bg-white/50 p-2 rounded overflow-x-auto whitespace-pre-wrap font-mono">
                        {test.details}
                      </pre>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>

          {results.summary.failed > 0 && (
            <div className="p-4 bg-red-50 border border-red-200 rounded-lg">
              <div className="flex items-start gap-3">
                <Shield className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
                <div>
                  <h4 className="font-medium text-red-900">Troubleshooting Tips</h4>
                  <ul className="mt-2 text-sm text-red-800 space-y-1 list-disc list-inside">
                    <li>Ensure you are logged in as an admin user</li>
                    <li>Check that your profile has is_admin = true in the profiles table</li>
                    <li>Verify the is_admin_user() function has SECURITY DEFINER</li>
                    <li>Confirm RLS policies on qr_codes use is_admin_user()</li>
                    <li>Check browser console for additional error details</li>
                  </ul>
                </div>
              </div>
            </div>
          )}

          <div className="border border-gray-200 rounded-lg p-4">
            <div className="flex items-center space-x-2 mb-3">
              <Database className="h-5 w-5 text-blue-600" />
              <h3 className="font-semibold text-gray-900">Raw Diagnostic Data</h3>
            </div>
            <pre className="bg-gray-900 text-gray-100 p-4 rounded text-xs overflow-auto max-h-96">
              {JSON.stringify(results, null, 2)}
            </pre>
          </div>
        </div>
      )}

      {!results && !testing && (
        <div className="text-center py-12 text-gray-500">
          <Database className="w-12 h-12 mx-auto mb-4 text-gray-400" />
          <p className="font-medium">No tests run yet</p>
          <p className="text-sm mt-1">Click "Run All Tests" to diagnose QR code issues</p>
        </div>
      )}
    </div>
  );
};

export default QRCodeDebug;
