import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Folder, CheckCircle, X, FileText, FolderPlus, RefreshCw, AlertCircle } from 'lucide-react';
import { UserFolder, SavedFile } from './FileManager';
import FolderTree from './FolderTree';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';

interface FolderSelectionModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectFolder: (folder: UserFolder | null) => void;
  files: SavedFile[] | File[];
  folders: UserFolder[];
  loading: boolean;
  onFoldersRefresh?: () => Promise<void>;
}

const FolderSelectionModal: React.FC<FolderSelectionModalProps> = ({
  isOpen,
  onClose,
  onSelectFolder,
  files,
  folders: initialFolders,
  loading,
  onFoldersRefresh
}) => {
  const { user } = useAuth();
  const [selectedFolder, setSelectedFolder] = useState<UserFolder | null>(null);
  const [portalRoot, setPortalRoot] = React.useState<HTMLElement | null>(null);
  const [folders, setFolders] = useState<UserFolder[]>(initialFolders);
  const [showCreateFolder, setShowCreateFolder] = useState(false);
  const [createFolderName, setCreateFolderName] = useState('');
  const [creatingFolder, setCreatingFolder] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  React.useEffect(() => {
    const root = document.getElementById('root') || document.body;
    setPortalRoot(root);
  }, []);

  useEffect(() => {
    setFolders(initialFolders);
  }, [initialFolders]);

  useEffect(() => {
    if (error) {
      const timer = setTimeout(() => setError(''), 5000);
      return () => clearTimeout(timer);
    }
  }, [error]);

  useEffect(() => {
    if (isOpen && user?.id) {
      const interval = setInterval(() => {
        fetchFolders();
      }, 5000);

      return () => clearInterval(interval);
    }
  }, [isOpen, user?.id]);

  if (!isOpen || !portalRoot) {
    return null;
  }

  const handleConfirm = () => {
    onSelectFolder(selectedFolder);
  };

  const fetchFolders = async () => {
    if (!user?.id) return;

    try {
      const { data, error } = await supabase
        .from('user_folders')
        .select('*')
        .eq('user_id', user.id)
        .order('name');

      if (error) throw error;

      const folderMap = new Map();
      const rootFolders: UserFolder[] = [];

      data?.forEach(folder => {
        folderMap.set(folder.id, { ...folder, children: [] });
      });

      data?.forEach(folder => {
        if (folder.parent_id) {
          const parent = folderMap.get(folder.parent_id);
          if (parent) {
            parent.children.push(folderMap.get(folder.id));
          }
        } else {
          rootFolders.push(folderMap.get(folder.id));
        }
      });

      setFolders(rootFolders);

      if (onFoldersRefresh) {
        await onFoldersRefresh();
      }
    } catch (err: any) {
      console.error('Error fetching folders:', err);
      setError('Failed to refresh folders');
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    setError('');
    try {
      await fetchFolders();
    } finally {
      setRefreshing(false);
    }
  };

  const createFolder = async () => {
    const folderNameTrimmed = createFolderName.trim();

    if (!folderNameTrimmed) {
      setError('Folder name cannot be empty');
      return;
    }

    if (folderNameTrimmed.length < 2) {
      setError('Folder name must be at least 2 characters');
      return;
    }

    if (!/^[a-zA-Z0-9\s_-]+$/.test(folderNameTrimmed)) {
      setError('Folder name can only contain letters, numbers, spaces, hyphens, and underscores');
      return;
    }

    if (!user?.id) {
      setError('Authentication required');
      return;
    }

    setCreatingFolder(true);
    setError('');

    try {
      const folderPath = selectedFolder
        ? `${selectedFolder.path}/${folderNameTrimmed}`
        : folderNameTrimmed;

      const { data: existingFolder } = await supabase
        .from('user_folders')
        .select('id')
        .eq('user_id', user.id)
        .eq('path', folderPath)
        .maybeSingle();

      if (existingFolder) {
        setError(`A folder named "${folderNameTrimmed}" already exists in this location`);
        return;
      }

      const { data: newFolder, error: insertError } = await supabase
        .from('user_folders')
        .insert({
          user_id: user.id,
          name: folderNameTrimmed,
          path: folderPath,
          parent_id: selectedFolder?.id || null
        })
        .select()
        .single();

      if (insertError) throw insertError;

      setCreateFolderName('');
      setShowCreateFolder(false);

      await fetchFolders();

      if (newFolder) {
        setSelectedFolder(newFolder);
      }

    } catch (err: any) {
      console.error('Error creating folder:', err);
      const errorMessage = err?.message || 'Failed to create folder';

      if (errorMessage.includes('duplicate key') || errorMessage.includes('unique constraint')) {
        setError('A folder with this path already exists');
      } else if (errorMessage.includes('foreign key')) {
        setError('Invalid parent folder. Please refresh and try again.');
      } else {
        setError(errorMessage);
      }
    } finally {
      setCreatingFolder(false);
    }
  };

  const modalContent = (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg w-[80vw] h-[80vh] flex flex-col overflow-hidden shadow-xl">
        {/* Header */}
        <div className="px-4 py-3 bg-green-600 text-white flex-shrink-0">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <Folder className="h-5 w-5" />
              <h3 className="text-base font-semibold">Select Folder for Files</h3>
            </div>
            <button
              onClick={onClose}
              disabled={loading}
              className="p-1.5 text-green-100 hover:text-white hover:bg-green-700 rounded transition-colors disabled:opacity-50"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Files to be assigned */}
        <div className="px-4 py-2 bg-green-50 border-b border-green-200 flex-shrink-0">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-medium text-green-900">Files to organize: {files.length}</h4>
            {selectedFolder && (
              <span className="text-xs text-green-700 font-medium">
                → {selectedFolder.name}
              </span>
            )}
          </div>
        </div>

        {/* Error Display */}
        {error && (
          <div className="mx-4 mt-3 p-3 bg-red-50 border border-red-200 rounded-lg">
            <div className="flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-red-600 flex-shrink-0 mt-0.5" />
              <p className="text-sm text-red-800">{error}</p>
            </div>
          </div>
        )}

        {/* Folder Selection */}
        <div className="flex flex-col overflow-hidden flex-1 min-h-0">
          {/* Folder Tree Header with Actions */}
          <div className="px-4 pt-3 pb-2 flex items-center justify-between gap-2 flex-shrink-0">
            <h4 className="text-sm font-semibold text-gray-700">Select or Create Folder</h4>
            <div className="flex items-center gap-2">
              <button
                onClick={handleRefresh}
                disabled={refreshing || creatingFolder}
                className="flex items-center gap-1 px-2 py-1 text-xs bg-gray-100 text-gray-700 rounded hover:bg-gray-200 disabled:opacity-50 transition-colors"
                title="Refresh folders"
              >
                <RefreshCw className={`w-3 h-3 ${refreshing ? 'animate-spin' : ''}`} />
                Refresh
              </button>
              <button
                onClick={() => {
                  setShowCreateFolder(!showCreateFolder);
                  setError('');
                  setCreateFolderName('');
                }}
                disabled={creatingFolder}
                className="flex items-center gap-1 px-2 py-1 text-xs bg-green-600 text-white rounded hover:bg-green-700 disabled:opacity-50 transition-colors"
              >
                <FolderPlus className="w-3 h-3" />
                New Folder
              </button>
            </div>
          </div>

          {/* Create Folder Form */}
          {showCreateFolder && (
            <div className="mx-4 mb-2 p-3 bg-green-50 border border-green-200 rounded-lg flex-shrink-0">
              <label className="block text-xs font-medium text-green-900 mb-1">
                Create {selectedFolder ? `inside "${selectedFolder.name}"` : 'in root'}
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={createFolderName}
                  onChange={(e) => {
                    setCreateFolderName(e.target.value);
                    if (error) setError('');
                  }}
                  placeholder="Folder name..."
                  className="flex-1 px-2 py-1.5 text-sm border border-green-300 rounded focus:outline-none focus:ring-2 focus:ring-green-500"
                  onKeyPress={(e) => e.key === 'Enter' && createFolder()}
                  autoFocus
                  disabled={creatingFolder}
                />
                <button
                  onClick={createFolder}
                  disabled={creatingFolder || !createFolderName.trim()}
                  className="px-3 py-1.5 bg-green-600 text-white text-xs rounded hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center gap-1"
                >
                  {creatingFolder && (
                    <div className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  )}
                  Create
                </button>
              </div>
              <p className="mt-1 text-xs text-green-700">Minimum 2 characters, letters, numbers, spaces, - and _ only</p>
            </div>
          )}

          {/* Folder Tree */}
          <div className="w-full px-4 pb-4 flex flex-col overflow-hidden flex-1 min-h-0">
            <div className="border border-gray-200 rounded-lg bg-gray-50 overflow-y-auto flex-1 min-h-0">
              <div className="p-3">
                {folders.length === 0 ? (
                  <div className="text-center py-8 text-gray-500">
                    <Folder className="w-12 h-12 mx-auto mb-2 text-gray-400" />
                    <p className="text-sm">No folders yet</p>
                    <p className="text-xs mt-1">Create your first folder above</p>
                  </div>
                ) : (
                  <FolderTree
                    folders={folders}
                    currentFolder={selectedFolder}
                    onFolderSelect={setSelectedFolder}
                  />
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="px-4 py-3 bg-gray-50 border-t border-gray-200 flex-shrink-0">
          <div className="flex justify-end items-center space-x-2">
            <button
              onClick={onClose}
              disabled={loading}
              className="px-3 py-1.5 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 disabled:opacity-50 transition-colors text-sm font-medium"
            >
              Cancel
            </button>
            <button
              onClick={handleConfirm}
              disabled={loading}
              className="flex items-center space-x-1.5 px-4 py-1.5 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 transition-colors text-sm font-medium"
            >
              {loading ? (
                <div className="animate-spin rounded-full h-3 w-3 border-b-2 border-white"></div>
              ) : (
                <CheckCircle className="h-3 w-3" />
              )}
              <span>{loading ? 'Assigning...' : 'Assign to Folder'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  return createPortal(modalContent, portalRoot);
};

export default FolderSelectionModal;