import React, { useState } from 'react';
import { supabase } from '../../lib/supabase';
import { CheckCircle, XCircle, AlertCircle, Loader2, Key } from 'lucide-react';

interface SecretStatus {
  name: string;
  configured: boolean;
  value?: string;
  error?: string;
}

const EdgeFunctionSecretsTest: React.FC = () => {
  const [testing, setTesting] = useState(false);
  const [results, setResults] = useState<SecretStatus[]>([]);
  const [error, setError] = useState<string>('');

  const testEdgeFunctionSecrets = async () => {
    setTesting(true);
    setError('');
    setResults([]);

    try {
      const { data: { session } } = await supabase.auth.getSession();

      if (!session) {
        setError('You must be logged in to test edge function secrets');
        setTesting(false);
        return;
      }

      console.log('Starting edge function test...');
      console.log('Session exists:', !!session);
      console.log('User ID:', session.user?.id);

      const timeoutPromise = new Promise((_, reject) => {
        setTimeout(() => reject(new Error('Request timed out after 15 seconds')), 15000);
      });

      const functionPromise = supabase.functions.invoke('send-order-confirmation', {
        body: { test: true, checkSecrets: true }
      });

      const { data, error: functionError } = await Promise.race([
        functionPromise,
        timeoutPromise
      ]) as any;

      console.log('Edge function response data:', data);
      console.log('Edge function response error:', functionError);

      if (functionError) {
        console.error('Edge function error:', functionError);
        setError(`Edge function error: ${functionError.message || JSON.stringify(functionError)}`);

        const assumedSecrets: SecretStatus[] = [
          { name: 'SITE_URL', configured: false, value: 'Unable to verify - check logs' },
          { name: 'RESEND_API_KEY', configured: false, value: 'Unable to verify - check logs' },
          { name: 'ADMIN_NOTIFICATION_EMAIL', configured: false, value: 'Unable to verify - check logs' }
        ];
        setResults(assumedSecrets);
        return;
      }

      if (data) {
        const secretChecks: SecretStatus[] = [
          {
            name: 'SITE_URL',
            configured: !!data.siteUrl,
            value: data.siteUrl || 'Not configured',
          },
          {
            name: 'RESEND_API_KEY',
            configured: !!data.resendApiKey,
            value: data.resendApiKey ? 'Configured (re_...)' : 'Not configured',
          },
          {
            name: 'ADMIN_NOTIFICATION_EMAIL',
            configured: !!data.adminEmail,
            value: data.adminEmail || 'Not configured',
          }
        ];

        setResults(secretChecks);
      } else {
        setError('No response data from edge function');
      }

    } catch (err: any) {
      console.error('Error testing edge function secrets:', err);
      setError(`Error: ${err.message || 'Unknown error occurred'}. Check browser console for details.`);

      const assumedSecrets: SecretStatus[] = [
        { name: 'SITE_URL', configured: false, value: 'Test failed' },
        { name: 'RESEND_API_KEY', configured: false, value: 'Test failed' },
        { name: 'ADMIN_NOTIFICATION_EMAIL', configured: false, value: 'Test failed' }
      ];
      setResults(assumedSecrets);
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="bg-white rounded-lg shadow-md p-6">
      <div className="flex items-center mb-4">
        <Key className="h-6 w-6 text-blue-600 mr-2" />
        <h2 className="text-xl font-semibold text-gray-900">
          Edge Function Secrets Test
        </h2>
      </div>

      <div className="mb-4">
        <p className="text-sm text-gray-600 mb-3">
          This test verifies that the required secrets are configured in Supabase Edge Functions:
        </p>
        <ul className="text-sm text-gray-600 space-y-1 ml-4">
          <li>• <strong>SITE_URL</strong>: https://trade.megamerchbranding.co.uk</li>
          <li>• <strong>RESEND_API_KEY</strong>: Your Resend API key for sending emails</li>
          <li>• <strong>ADMIN_NOTIFICATION_EMAIL</strong>: hello@megamerchbranding.co.uk</li>
        </ul>
      </div>

      <button
        onClick={testEdgeFunctionSecrets}
        disabled={testing}
        className="w-full bg-blue-600 text-white py-3 px-4 rounded-lg hover:bg-blue-700 transition disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center shadow-md"
      >
        {testing ? (
          <>
            <Loader2 className="animate-spin h-5 w-5 mr-2" />
            Testing Secrets (this may take up to 15 seconds)...
          </>
        ) : (
          'Test Edge Function Secrets'
        )}
      </button>

      {testing && (
        <div className="mt-4 p-4 bg-blue-50 border border-blue-200 rounded-lg">
          <div className="flex items-center">
            <Loader2 className="animate-spin h-5 w-5 text-blue-600 mr-3" />
            <div className="text-sm text-blue-800">
              <div className="font-semibold mb-1">Testing edge function...</div>
              <div>Please wait while we verify your Supabase secrets configuration.</div>
              <div className="text-xs mt-1 text-blue-600">Check browser console (F12) for detailed logs</div>
            </div>
          </div>
        </div>
      )}

      {error && (
        <div className="mt-4 p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
          <div className="flex items-start">
            <AlertCircle className="h-5 w-5 text-yellow-600 mt-0.5 mr-2 flex-shrink-0" />
            <div className="text-sm text-yellow-800">{error}</div>
          </div>
        </div>
      )}

      {results.length > 0 && (
        <div className="mt-4 space-y-3">
          <h3 className="font-semibold text-gray-900">Secret Configuration Status:</h3>
          {results.map((secret) => (
            <div
              key={secret.name}
              className={`p-4 rounded-lg border ${
                secret.configured
                  ? 'bg-green-50 border-green-200'
                  : 'bg-red-50 border-red-200'
              }`}
            >
              <div className="flex items-start">
                {secret.configured ? (
                  <CheckCircle className="h-5 w-5 text-green-600 mt-0.5 mr-2 flex-shrink-0" />
                ) : (
                  <XCircle className="h-5 w-5 text-red-600 mt-0.5 mr-2 flex-shrink-0" />
                )}
                <div className="flex-1">
                  <div className="font-semibold text-gray-900">{secret.name}</div>
                  <div className={`text-sm ${secret.configured ? 'text-green-700' : 'text-red-700'}`}>
                    {secret.configured ? (
                      <>
                        <div>Status: Configured ✓</div>
                        {secret.value && <div className="mt-1">Value: {secret.value}</div>}
                      </>
                    ) : (
                      <>Not configured - Please add this secret in Supabase Dashboard</>
                    )}
                  </div>
                  {secret.error && (
                    <div className="text-sm text-red-600 mt-1">{secret.error}</div>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="mt-6 p-4 bg-blue-50 border border-blue-200 rounded-lg">
        <h3 className="font-semibold text-blue-900 mb-2">How to Configure Secrets:</h3>
        <ol className="text-sm text-blue-800 space-y-2 ml-4 list-decimal">
          <li>Go to your Supabase Dashboard</li>
          <li>Navigate to Edge Functions section</li>
          <li>Click on the "send-order-confirmation" function</li>
          <li>Go to the "Secrets" tab</li>
          <li>Add these three secrets:
            <ul className="ml-4 mt-2 space-y-1">
              <li>SITE_URL = https://trade.megamerchbranding.co.uk</li>
              <li>RESEND_API_KEY = (your Resend API key)</li>
              <li>ADMIN_NOTIFICATION_EMAIL = hello@megamerchbranding.co.uk</li>
            </ul>
          </li>
          <li>Save the secrets (no need to redeploy)</li>
        </ol>
      </div>

      <div className="mt-4 p-4 bg-gray-50 border border-gray-200 rounded-lg">
        <h3 className="font-semibold text-gray-900 mb-2">Troubleshooting:</h3>
        <ul className="text-sm text-gray-700 space-y-1 ml-4">
          <li>• Make sure you are logged in</li>
          <li>• Check the browser console (F12) for detailed error messages</li>
          <li>• If the test times out, check Supabase Edge Function logs</li>
          <li>• Verify the edge function "send-order-confirmation" is deployed</li>
        </ul>
      </div>
    </div>
  );
};

export default EdgeFunctionSecretsTest;
