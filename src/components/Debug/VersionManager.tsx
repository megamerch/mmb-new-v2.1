import React, { useState, useEffect } from 'react';
import { AlertCircle, CheckCircle, Loader2, Package } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { getAppVersion, updateSystemSetting } from '../../utils/systemSettings';

const VersionManager: React.FC = () => {
  const { user, profile } = useAuth();
  const [currentVersion, setCurrentVersion] = useState<string>('');
  const [newVersion, setNewVersion] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    loadCurrentVersion();
  }, []);

  const loadCurrentVersion = async () => {
    setLoading(true);
    try {
      const version = await getAppVersion();
      setCurrentVersion(version);
      setNewVersion(version);
    } catch (error) {
      console.error('Error loading version:', error);
      setMessage({ type: 'error', text: 'Failed to load current version' });
    } finally {
      setLoading(false);
    }
  };

  const validateVersion = (version: string): boolean => {
    if (!version || version.trim() === '') {
      setMessage({ type: 'error', text: 'Version cannot be empty' });
      return false;
    }

    const versionPattern = /^mmb-v\d+\.\d+$/i;
    if (!versionPattern.test(version)) {
      setMessage({ type: 'error', text: 'Version must follow format: mmb-vX.Y (e.g., mmb-v2.0)' });
      return false;
    }

    return true;
  };

  const handleSave = async () => {
    if (!user || !profile?.is_admin) {
      setMessage({ type: 'error', text: 'Admin access required' });
      return;
    }

    const trimmedVersion = newVersion.trim();

    if (!validateVersion(trimmedVersion)) {
      return;
    }

    if (trimmedVersion === currentVersion) {
      setMessage({ type: 'error', text: 'New version is the same as current version' });
      return;
    }

    setSaving(true);
    setMessage(null);

    try {
      const result = await updateSystemSetting('app_version', trimmedVersion, user.id);

      if (result.success) {
        setCurrentVersion(trimmedVersion);
        setMessage({ type: 'success', text: `Version updated successfully to ${trimmedVersion}` });

        setTimeout(() => {
          window.location.reload();
        }, 1500);
      } else {
        setMessage({ type: 'error', text: result.error || 'Failed to update version' });
      }
    } catch (error: any) {
      console.error('Error updating version:', error);
      setMessage({ type: 'error', text: error.message || 'Failed to update version' });
    } finally {
      setSaving(false);
    }
  };

  if (!profile?.is_admin) {
    return null;
  }

  return (
    <div className="bg-white shadow-lg rounded-lg p-6">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center space-x-3">
          <Package className="h-6 w-6 text-gray-900" />
          <h2 className="text-xl font-bold text-gray-900">Version Management</h2>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-8">
          <Loader2 className="h-8 w-8 animate-spin text-gray-400" />
        </div>
      ) : (
        <div className="space-y-6">
          <div className="bg-gray-50 rounded-lg p-4">
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Current Version
            </label>
            <p className="text-lg font-bold text-gray-900">{currentVersion}</p>
          </div>

          <div>
            <label htmlFor="new-version" className="block text-sm font-medium text-gray-700 mb-2">
              Update Version
            </label>
            <div className="flex space-x-3">
              <input
                id="new-version"
                type="text"
                value={newVersion}
                onChange={(e) => {
                  setNewVersion(e.target.value);
                  setMessage(null);
                }}
                placeholder="mmb-v2.0"
                className="flex-1 px-4 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-gray-900 focus:border-transparent"
                disabled={saving}
              />
              <button
                onClick={handleSave}
                disabled={saving || !newVersion.trim()}
                className="flex items-center space-x-2 px-6 py-2 bg-gray-900 text-white rounded-md hover:bg-gray-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                {saving ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Saving...</span>
                  </>
                ) : (
                  <span>Save Version</span>
                )}
              </button>
            </div>
            <p className="mt-2 text-sm text-gray-500">
              Format: mmb-vX.Y (e.g., mmb-v2.0, mmb-v2.1, mmb-v3.0)
            </p>
          </div>

          {message && (
            <div
              className={`p-4 rounded-lg border ${
                message.type === 'success'
                  ? 'bg-green-50 border-green-200'
                  : 'bg-red-50 border-red-200'
              }`}
            >
              <div className="flex items-center space-x-2">
                {message.type === 'success' ? (
                  <CheckCircle className="h-5 w-5 text-green-600" />
                ) : (
                  <AlertCircle className="h-5 w-5 text-red-600" />
                )}
                <span
                  className={`font-medium ${
                    message.type === 'success' ? 'text-green-800' : 'text-red-800'
                  }`}
                >
                  {message.text}
                </span>
              </div>
            </div>
          )}

          <div className="bg-gray-50 rounded-lg p-4">
            <h3 className="font-semibold text-gray-900 mb-3">Version Guidelines</h3>
            <ul className="space-y-2 text-sm text-gray-700">
              <li>• Use semantic versioning format: mmb-vX.Y</li>
              <li>• Increment minor version (Y) for small updates and bug fixes</li>
              <li>• Increment major version (X) for significant feature releases</li>
              <li>• Version will be displayed in the sidebar for all users</li>
              <li>• Page will reload automatically after saving to apply changes</li>
            </ul>
          </div>
        </div>
      )}
    </div>
  );
};

export default VersionManager;
