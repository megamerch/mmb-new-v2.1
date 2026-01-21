import React, { useState, useEffect } from 'react';
import { X, Search, FolderOpen, Image as ImageIcon, RefreshCw, Check } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';

interface SavedFile {
  id: string;
  name: string;
  original_name: string;
  file_path: string;
  file_url: string;
  file_size: number;
  file_type: string;
  folder_path: string;
  created_at: string;
}

interface LoadFromMyFilesModalProps {
  isOpen: boolean;
  onClose: () => void;
  onFileSelect: (file: File, preview: string, fileName: string) => void;
}

const LoadFromMyFilesModal: React.FC<LoadFromMyFilesModalProps> = ({
  isOpen,
  onClose,
  onFileSelect
}) => {
  const { user } = useAuth();
  const [files, setFiles] = useState<SavedFile[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedFile, setSelectedFile] = useState<SavedFile | null>(null);
  const [loadingFile, setLoadingFile] = useState(false);

  useEffect(() => {
    if (isOpen && user?.id) {
      fetchFiles();
    }
  }, [isOpen, user?.id]);

  const fetchFiles = async () => {
    setLoading(true);
    setError('');
    try {
      const { data, error: fetchError } = await supabase
        .from('saved_files')
        .select('*')
        .eq('user_id', user?.id)
        .order('created_at', { ascending: false });

      if (fetchError) throw fetchError;

      const imageFiles = (data || []).filter(file =>
        file.file_type?.startsWith('image/') ||
        /\.(png|jpg|jpeg|gif|webp|bmp|svg)$/i.test(file.name)
      );

      setFiles(imageFiles);
    } catch (err: any) {
      console.error('Error fetching files:', err);
      setError('Failed to load files');
    } finally {
      setLoading(false);
    }
  };

  const handleFileSelect = async () => {
    if (!selectedFile) return;

    setLoadingFile(true);
    setError('');

    try {
      const response = await fetch(selectedFile.file_url);
      if (!response.ok) throw new Error('Failed to fetch file');

      const blob = await response.blob();
      const file = new File([blob], selectedFile.original_name || selectedFile.name, {
        type: selectedFile.file_type || blob.type
      });

      const preview = URL.createObjectURL(blob);

      onFileSelect(file, preview, selectedFile.name);
      onClose();
    } catch (err: any) {
      console.error('Error loading file:', err);
      setError('Failed to load the selected file. Please try again.');
    } finally {
      setLoadingFile(false);
    }
  };

  const filteredFiles = files.filter(file =>
    file.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    file.original_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    file.folder_path?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    });
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-lg w-full max-w-4xl max-h-[85vh] flex flex-col">
        <div className="flex items-center justify-between p-4 border-b border-gray-200">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-blue-100 rounded-lg">
              <FolderOpen className="w-5 h-5 text-blue-600" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-gray-900">Load from My Files</h2>
              <p className="text-sm text-gray-500">Select an image from your uploaded files</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <X className="w-5 h-5 text-gray-500" />
          </button>
        </div>

        <div className="p-4 border-b border-gray-200">
          <div className="flex items-center gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search files..."
                className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>
            <button
              onClick={fetchFiles}
              disabled={loading}
              className="p-2 text-gray-600 hover:bg-gray-100 rounded-lg transition-colors disabled:opacity-50"
              title="Refresh"
            >
              <RefreshCw className={`w-5 h-5 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {error && (
          <div className="mx-4 mt-4 p-3 bg-red-50 border border-red-200 rounded-lg">
            <p className="text-sm text-red-600">{error}</p>
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-4">
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <div className="text-center">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-3"></div>
                <p className="text-gray-600">Loading files...</p>
              </div>
            </div>
          ) : filteredFiles.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <ImageIcon className="w-12 h-12 text-gray-300 mb-3" />
              <p className="text-gray-600 font-medium">No image files found</p>
              <p className="text-sm text-gray-500 mt-1">
                {searchTerm
                  ? 'Try adjusting your search term'
                  : 'Upload images to "My Files" first'}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
              {filteredFiles.map((file) => (
                <button
                  key={file.id}
                  onClick={() => setSelectedFile(selectedFile?.id === file.id ? null : file)}
                  className={`relative group text-left rounded-lg border-2 overflow-hidden transition-all ${
                    selectedFile?.id === file.id
                      ? 'border-blue-500 ring-2 ring-blue-200'
                      : 'border-gray-200 hover:border-gray-300'
                  }`}
                >
                  <div className="aspect-square bg-gray-100 relative overflow-hidden">
                    <img
                      src={file.file_url}
                      alt={file.name}
                      className="w-full h-full object-contain"
                      onError={(e) => {
                        (e.target as HTMLImageElement).src = '';
                        (e.target as HTMLImageElement).classList.add('hidden');
                      }}
                    />
                    {selectedFile?.id === file.id && (
                      <div className="absolute top-2 right-2 p-1 bg-blue-500 rounded-full">
                        <Check className="w-4 h-4 text-white" />
                      </div>
                    )}
                  </div>
                  <div className="p-2 bg-white">
                    <p className="text-sm font-medium text-gray-900 truncate" title={file.name}>
                      {file.name}
                    </p>
                    <div className="flex items-center justify-between mt-1">
                      <span className="text-xs text-gray-500">{formatFileSize(file.file_size)}</span>
                      <span className="text-xs text-gray-400">{formatDate(file.created_at)}</span>
                    </div>
                    {file.folder_path && (
                      <p className="text-xs text-gray-400 truncate mt-1" title={file.folder_path}>
                        {file.folder_path}
                      </p>
                    )}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="p-4 border-t border-gray-200 bg-gray-50 flex items-center justify-between">
          <p className="text-sm text-gray-600">
            {selectedFile ? (
              <span>Selected: <strong>{selectedFile.name}</strong></span>
            ) : (
              <span>{filteredFiles.length} image{filteredFiles.length !== 1 ? 's' : ''} available</span>
            )}
          </p>
          <div className="flex items-center gap-3">
            <button
              onClick={onClose}
              className="px-4 py-2 text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={handleFileSelect}
              disabled={!selectedFile || loadingFile}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors flex items-center gap-2"
            >
              {loadingFile ? (
                <>
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  Loading...
                </>
              ) : (
                <>
                  <FolderOpen className="w-4 h-4" />
                  Load File
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default LoadFromMyFilesModal;
