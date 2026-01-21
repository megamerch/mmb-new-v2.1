import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import FileUploadZone from './FileUploadZone';
import EnhancedFolderTree from './EnhancedFolderTree';
import EnhancedFileGrid from './EnhancedFileGrid';
import EnhancedFilePreview from './EnhancedFilePreview';
import AdvancedSearch, { SearchFilters } from './AdvancedSearch';
import BatchOperationsToolbar from './BatchOperationsToolbar';
import FileTagManager, { FileTag } from './FileTagManager';
import PasswordPromptModal from './PasswordPromptModal';
import AssignToOrderModal from './AssignToOrderModal';
import {
  Folder, FolderPlus, Grid, List, RefreshCw, AlertCircle, Settings
} from 'lucide-react';
import JSZip from 'jszip';

export interface SavedFile {
  id: string;
  name: string;
  original_name: string;
  file_path: string;
  file_url: string;
  file_size: number;
  file_type: string;
  folder_id: string | null;
  folder_path: string;
  thumbnail_url: string | null;
  created_at: string;
  updated_at: string;
  is_favorite?: boolean;
  color_label?: string | null;
  last_accessed_at?: string | null;
  description?: string | null;
  file_version?: number;
}

export interface UserFolder {
  id: string;
  name: string;
  path: string;
  parent_id: string | null;
  created_at: string;
  updated_at: string;
  children?: UserFolder[];
  color?: string | null;
  is_favorite?: boolean;
  description?: string | null;
}

interface EnhancedFileManagerProps {
  onFileSelect?: (file: SavedFile) => void;
  selectedFiles?: SavedFile[];
  multiSelect?: boolean;
  showUploader?: boolean;
  onNewFilesUploaded?: (files: SavedFile[]) => void;
  className?: string;
}

const EnhancedFileManager: React.FC<EnhancedFileManagerProps> = ({
  onFileSelect,
  selectedFiles: externalSelectedFiles = [],
  multiSelect = false,
  showUploader = true,
  onNewFilesUploaded,
  className = ''
}) => {
  const { user, profile } = useAuth();
  const [folders, setFolders] = useState<UserFolder[]>([]);
  const [files, setFiles] = useState<SavedFile[]>([]);
  const [currentFolder, setCurrentFolder] = useState<UserFolder | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [previewFile, setPreviewFile] = useState<SavedFile | null>(null);
  const [uploading, setUploading] = useState(false);
  const [createFolderName, setCreateFolderName] = useState('');
  const [showCreateFolder, setShowCreateFolder] = useState(false);
  const [creatingFolder, setCreatingFolder] = useState(false);
  const [selectedFiles, setSelectedFiles] = useState<SavedFile[]>([]);
  const [showPasswordPrompt, setShowPasswordPrompt] = useState(false);
  const [folderToDelete, setFolderToDelete] = useState<UserFolder | null>(null);
  const [tags, setTags] = useState<FileTag[]>([]);
  const [fileTags, setFileTags] = useState<Map<string, string[]>>(new Map());
  const [showTagManager, setShowTagManager] = useState(false);
  const [showAssignToOrder, setShowAssignToOrder] = useState(false);

  const [searchFilters, setSearchFilters] = useState<SearchFilters>({
    searchTerm: '',
    fileTypes: [],
    sizeRange: null,
    dateRange: null,
    folders: [],
    tags: [],
    onlyFavorites: false,
    colorLabels: []
  });

  useEffect(() => {
    if (user?.id) {
      loadData();
    }
  }, [user?.id]);

  useEffect(() => {
    if (user?.id && !loading) {
      fetchFiles(currentFolder?.id || null);
    }
  }, [currentFolder]);

  const loadData = async () => {
    setLoading(true);
    setError('');
    try {
      await Promise.all([fetchFolders(), fetchFiles(null), fetchTags()]);
    } catch (error: any) {
      setError('Failed to load file manager data: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  const fetchFolders = async () => {
    try {
      const { data, error } = await supabase
        .from('user_folders')
        .select('id, name, path, parent_id, color, is_favorite, created_at, updated_at')
        .eq('user_id', user?.id)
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
    } catch (err: any) {
      console.error('Failed to load folders:', err);
      setError('Failed to load folders');
    }
  };

  const fetchFiles = async (folderId?: string | null) => {
    try {
      const query = supabase
        .from('saved_files')
        .select('id, name, original_name, file_path, file_url, file_size, file_type, folder_id, folder_path, thumbnail_url, created_at, updated_at, is_favorite, color_label, description')
        .eq('user_id', user?.id);

      if (folderId !== null && folderId !== undefined) {
        query.eq('folder_id', folderId);
      }

      const { data, error } = await query
        .order('created_at', { ascending: false })
        .limit(100);

      if (error) throw error;
      setFiles(data || []);

      if (data && data.length > 0) {
        await fetchFileTagsForFiles(data.map(f => f.id));
      }
    } catch (err: any) {
      setError('Failed to load files');
    }
  };

  const fetchTags = async () => {
    try {
      const { data, error } = await supabase
        .from('file_tags')
        .select('*')
        .eq('user_id', user?.id)
        .order('name');

      if (error) throw error;
      setTags(data || []);
    } catch (err: any) {
      console.error('Failed to fetch tags:', err);
    }
  };

  const fetchFileTagsForFiles = async (fileIds: string[]) => {
    if (!fileIds || fileIds.length === 0) {
      setFileTags(new Map());
      return;
    }

    try {
      const { data, error } = await supabase
        .from('file_tag_assignments')
        .select('file_id, tag_id')
        .in('file_id', fileIds);

      if (error) throw error;

      const tagMap = new Map<string, string[]>();
      data?.forEach(assignment => {
        const existing = tagMap.get(assignment.file_id) || [];
        tagMap.set(assignment.file_id, [...existing, assignment.tag_id]);
      });

      setFileTags(tagMap);
    } catch (err: any) {
      console.error('Failed to fetch file tags:', err);
    }
  };

  const createFolder = async () => {
    const folderNameTrimmed = createFolderName.trim();

    if (!folderNameTrimmed) {
      setError('Folder name cannot be empty');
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
      const folderPath = currentFolder
        ? `${currentFolder.path}/${folderNameTrimmed}`
        : folderNameTrimmed;

      const { data: existingFolder } = await supabase
        .from('user_folders')
        .select('id')
        .eq('user_id', user.id)
        .eq('path', folderPath)
        .maybeSingle();

      if (existingFolder) {
        setError(`A folder with the name "${folderNameTrimmed}" already exists in this location`);
        return;
      }

      const { error } = await supabase
        .from('user_folders')
        .insert({
          user_id: user.id,
          name: folderNameTrimmed,
          path: folderPath,
          parent_id: currentFolder?.id || null
        });

      if (error) throw error;

      setCreateFolderName('');
      setShowCreateFolder(false);

      try {
        await fetchFolders();
      } catch (fetchErr) {
        console.error('Error refreshing folders:', fetchErr);
      }
    } catch (err: any) {
      console.error('Error creating folder:', err);
      const errorMessage = err?.message || 'Failed to create folder';

      if (errorMessage.includes('duplicate key') || errorMessage.includes('unique constraint')) {
        setError(`A folder with this path already exists`);
      } else if (errorMessage.includes('foreign key')) {
        setError('Invalid parent folder. Please refresh and try again.');
      } else {
        setError(errorMessage);
      }
    } finally {
      setCreatingFolder(false);
    }
  };

  const editFolder = async (folder: UserFolder, newName: string) => {
    try {
      const newPath = folder.parent_id
        ? folder.path.replace(folder.name, newName)
        : newName;

      const { error } = await supabase
        .from('user_folders')
        .update({
          name: newName,
          path: newPath,
          updated_at: new Date().toISOString()
        })
        .eq('id', folder.id);

      if (error) throw error;
      await fetchFolders();
      await fetchFiles(currentFolder?.id || null);
    } catch (err: any) {
      setError('Failed to rename folder');
    }
  };

  const handleFolderDelete = (folder: UserFolder) => {
    setFolderToDelete(folder);
    setShowPasswordPrompt(true);
  };

  const confirmFolderDelete = async (password: string) => {
    if (!folderToDelete || !profile?.email) return;

    try {
      const { createClient } = await import('@supabase/supabase-js');
      const tempSupabase = createClient(
        import.meta.env.VITE_SUPABASE_URL,
        import.meta.env.VITE_SUPABASE_ANON_KEY
      );

      const { error: authError } = await tempSupabase.auth.signInWithPassword({
        email: profile.email,
        password: password
      });

      if (authError) {
        throw new Error('Incorrect password');
      }

      const { data: files } = await supabase
        .from('saved_files')
        .select('id')
        .eq('folder_id', folderToDelete.id);

      const { data: subfolders } = await supabase
        .from('user_folders')
        .select('id')
        .eq('parent_id', folderToDelete.id);

      if ((files && files.length > 0) || (subfolders && subfolders.length > 0)) {
        throw new Error('Cannot delete folder: it contains files or subfolders');
      }

      const { error: deleteError } = await supabase
        .from('user_folders')
        .delete()
        .eq('id', folderToDelete.id);

      if (deleteError) throw deleteError;

      if (currentFolder?.id === folderToDelete.id) {
        setCurrentFolder(null);
      }

      await fetchFolders();
      await fetchFiles(null);
      setShowPasswordPrompt(false);
      setFolderToDelete(null);
    } catch (err: any) {
      setError('Failed to delete folder: ' + err.message);
    } finally {
      setShowPasswordPrompt(false);
      setFolderToDelete(null);
    }
  };

  const handleFolderColorChange = async (folder: UserFolder, color: string | null) => {
    try {
      const { error } = await supabase
        .from('user_folders')
        .update({ color })
        .eq('id', folder.id);

      if (error) throw error;
      await fetchFolders();
    } catch (err: any) {
      setError('Failed to update folder color');
    }
  };

  const handleFolderFavoriteToggle = async (folder: UserFolder, isFavorite: boolean) => {
    try {
      const { error } = await supabase
        .from('user_folders')
        .update({ is_favorite: isFavorite })
        .eq('id', folder.id);

      if (error) throw error;
      await fetchFolders();
    } catch (err: any) {
      setError('Failed to update folder favorite');
    }
  };

  const generateThumbnail = async (file: File): Promise<Blob | null> => {
    if (!file.type.startsWith('image/')) return null;

    return new Promise((resolve) => {
      const img = new Image();
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');

      img.onload = () => {
        const maxSize = 200;
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > maxSize) {
            height = (height * maxSize) / width;
            width = maxSize;
          }
        } else {
          if (height > maxSize) {
            width = (width * maxSize) / height;
            height = maxSize;
          }
        }

        canvas.width = width;
        canvas.height = height;
        ctx?.drawImage(img, 0, 0, width, height);

        canvas.toBlob((blob) => {
          resolve(blob);
        }, 'image/jpeg', 0.8);
      };

      img.onerror = () => resolve(null);
      img.src = URL.createObjectURL(file);
    });
  };

  const handleFileUpload = async (uploadedFiles: File[]) => {
    setUploading(true);

    try {
      const savedFiles: SavedFile[] = [];

      for (const file of uploadedFiles) {
        const timestamp = Date.now();
        const fileName = `${timestamp}_${file.name}`;
        const filePath = `artwork/${user?.id}/${fileName}`;

        const { data: uploadData, error: uploadError } = await supabase.storage
          .from('artwork-files')
          .upload(filePath, file);

        if (uploadError) throw uploadError;

        const { data: { publicUrl } } = supabase.storage
          .from('artwork-files')
          .getPublicUrl(filePath);

        let thumbnailUrl = null;
        if (file.type.startsWith('image/')) {
          const thumbnail = await generateThumbnail(file);
          if (thumbnail) {
            const thumbPath = `artwork/${user?.id}/thumbnails/${timestamp}_thumb_${file.name}`;
            const { error: thumbError } = await supabase.storage
              .from('artwork-files')
              .upload(thumbPath, thumbnail);

            if (!thumbError) {
              const { data: { publicUrl: thumbUrl } } = supabase.storage
                .from('artwork-files')
                .getPublicUrl(thumbPath);
              thumbnailUrl = thumbUrl;
            }
          }
        }

        const { data: savedFile, error: saveError } = await supabase
          .from('saved_files')
          .insert({
            user_id: user?.id,
            folder_id: currentFolder?.id || null,
            name: file.name,
            original_name: file.name,
            file_path: filePath,
            file_url: publicUrl,
            file_size: file.size,
            file_type: file.type,
            folder_path: currentFolder?.path || '',
            thumbnail_url: thumbnailUrl
          })
          .select()
          .single();

        if (saveError) throw saveError;
        savedFiles.push(savedFile);
      }

      if (onNewFilesUploaded) {
        onNewFilesUploaded(savedFiles);
      } else {
        await fetchFiles(currentFolder?.id || null);
      }

      return savedFiles;
    } catch (err: any) {
      setError('Failed to upload files: ' + err.message);
      throw err;
    } finally {
      setUploading(false);
    }
  };

  const deleteFile = async (fileId: string) => {
    try {
      const file = files.find(f => f.id === fileId);
      if (!file) return;

      const { error: storageError } = await supabase.storage
        .from('artwork-files')
        .remove([file.file_path]);

      if (storageError) console.warn('Storage deletion failed:', storageError);

      const { error: dbError } = await supabase
        .from('saved_files')
        .delete()
        .eq('id', fileId);

      if (dbError) throw dbError;

      await fetchFiles(currentFolder?.id || null);
      setSelectedFiles(prev => prev.filter(f => f.id !== fileId));
    } catch (err: any) {
      setError('Failed to delete file');
    }
  };

  const renameFile = async (fileId: string, newName: string) => {
    try {
      const { error } = await supabase
        .from('saved_files')
        .update({
          name: newName,
          updated_at: new Date().toISOString()
        })
        .eq('id', fileId);

      if (error) throw error;
      await fetchFiles(currentFolder?.id || null);

      if (previewFile && previewFile.id === fileId) {
        setPreviewFile({ ...previewFile, name: newName });
      }
    } catch (err: any) {
      setError('Failed to rename file');
      throw err;
    }
  };

  const handleFileFavoriteToggle = async (fileId: string, isFavorite: boolean) => {
    try {
      const { error } = await supabase
        .from('saved_files')
        .update({ is_favorite: isFavorite })
        .eq('id', fileId);

      if (error) throw error;
      await fetchFiles(currentFolder?.id || null);

      if (previewFile && previewFile.id === fileId) {
        setPreviewFile({ ...previewFile, is_favorite: isFavorite });
      }
    } catch (err: any) {
      setError('Failed to update favorite');
    }
  };

  const handleDescriptionUpdate = async (fileId: string, description: string) => {
    try {
      const { error } = await supabase
        .from('saved_files')
        .update({ description })
        .eq('id', fileId);

      if (error) throw error;
      await fetchFiles(currentFolder?.id || null);

      if (previewFile && previewFile.id === fileId) {
        setPreviewFile({ ...previewFile, description });
      }
    } catch (err: any) {
      setError('Failed to update description');
    }
  };

  const handleFileSelect = (file: SavedFile, isMultiSelect: boolean) => {
    if (onFileSelect) {
      onFileSelect(file);
    }

    if (multiSelect || isMultiSelect) {
      setSelectedFiles(prev => {
        const isAlreadySelected = prev.some(f => f.id === file.id);
        if (isAlreadySelected) {
          return prev.filter(f => f.id !== file.id);
        } else {
          return [...prev, file];
        }
      });
    } else {
      setSelectedFiles([file]);
    }
  };

  const handleBatchDelete = async (fileIds: string[]) => {
    try {
      for (const fileId of fileIds) {
        await deleteFile(fileId);
      }
      setSelectedFiles([]);
    } catch (err: any) {
      setError('Failed to delete files');
    }
  };

  const handleBatchDownload = async (files: SavedFile[]) => {
    if (files.length === 1) {
      const response = await fetch(files[0].file_url);
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = files[0].original_name;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
    } else {
      const zip = new JSZip();
      for (const file of files) {
        const response = await fetch(file.file_url);
        const blob = await response.blob();
        zip.file(file.original_name, blob);
      }
      const content = await zip.generateAsync({ type: 'blob' });
      const url = window.URL.createObjectURL(content);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'files.zip';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
    }
  };

  const handleBatchFavorite = async (fileIds: string[], isFavorite: boolean) => {
    try {
      const { error } = await supabase
        .from('saved_files')
        .update({ is_favorite: isFavorite })
        .in('id', fileIds);

      if (error) throw error;
      await fetchFiles(currentFolder?.id || null);
      setSelectedFiles([]);
    } catch (err: any) {
      setError('Failed to update favorites');
    }
  };

  const handleBatchColorLabel = async (fileIds: string[], color: string | null) => {
    try {
      const { error } = await supabase
        .from('saved_files')
        .update({ color_label: color })
        .in('id', fileIds);

      if (error) throw error;
      await fetchFiles(currentFolder?.id || null);
      setSelectedFiles([]);
    } catch (err: any) {
      setError('Failed to update color labels');
    }
  };

  const applyFilters = (files: SavedFile[]): SavedFile[] => {
    return files.filter(file => {
      if (searchFilters.searchTerm) {
        const searchLower = searchFilters.searchTerm.toLowerCase();
        if (!file.name.toLowerCase().includes(searchLower) &&
            !file.original_name.toLowerCase().includes(searchLower)) {
          return false;
        }
      }

      if (searchFilters.fileTypes.length > 0) {
        const extension = file.name.toLowerCase().split('.').pop() || '';
        if (!searchFilters.fileTypes.includes(extension)) {
          return false;
        }
      }

      if (searchFilters.sizeRange) {
        if (file.file_size < searchFilters.sizeRange.min ||
            file.file_size > searchFilters.sizeRange.max) {
          return false;
        }
      }

      if (searchFilters.dateRange?.start || searchFilters.dateRange?.end) {
        const fileDate = new Date(file.created_at);
        if (searchFilters.dateRange.start && fileDate < new Date(searchFilters.dateRange.start)) {
          return false;
        }
        if (searchFilters.dateRange.end && fileDate > new Date(searchFilters.dateRange.end)) {
          return false;
        }
      }

      if (searchFilters.onlyFavorites && !file.is_favorite) {
        return false;
      }

      if (searchFilters.colorLabels.length > 0) {
        if (!file.color_label || !searchFilters.colorLabels.includes(file.color_label)) {
          return false;
        }
      }

      if (searchFilters.tags.length > 0) {
        const fileTagIds = fileTags.get(file.id) || [];
        const hasMatchingTag = searchFilters.tags.some(tagId => fileTagIds.includes(tagId));
        if (!hasMatchingTag) {
          return false;
        }
      }

      return true;
    });
  };

  const filteredFiles = applyFilters(files);

  const getAllFolders = (folderList: UserFolder[]): Array<{ id: string; name: string }> => {
    const result: Array<{ id: string; name: string }> = [];
    folderList.forEach(folder => {
      result.push({ id: folder.id, name: folder.name });
      if (folder.children && folder.children.length > 0) {
        result.push(...getAllFolders(folder.children));
      }
    });
    return result;
  };

  return (
    <div className={`bg-white rounded-lg shadow-lg overflow-hidden flex flex-col h-full ${className}`}>
      <div className="px-4 py-2 text-white flex-shrink-0" style={{ backgroundColor: '#000000' }}>
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Folder className="h-5 w-5" />
            <div>
              <p className="text-xs text-gray-300">
                {currentFolder ? currentFolder.path : 'Root'} • {filteredFiles.length} files
                {selectedFiles.length > 0 && ` • ${selectedFiles.length} selected`}
              </p>
            </div>
          </div>
          <div className="flex items-center space-x-1">
            <button
              onClick={() => setShowTagManager(!showTagManager)}
              className={`p-1.5 rounded transition-colors ${
                showTagManager ? 'text-white bg-gray-700' : 'text-gray-300 hover:text-white hover:bg-gray-700'
              }`}
              title="Manage Tags"
            >
              <Settings className="h-3.5 w-3.5" />
            </button>
            <button
              onClick={() => setViewMode(viewMode === 'grid' ? 'list' : 'grid')}
              className="p-1.5 text-gray-300 hover:text-white hover:bg-gray-700 rounded transition-colors"
              title={viewMode === 'grid' ? 'List View' : 'Grid View'}
            >
              {viewMode === 'grid' ? <List className="h-3.5 w-3.5" /> : <Grid className="h-3.5 w-3.5" />}
            </button>
            <button
              onClick={loadData}
              className="p-1.5 text-gray-300 hover:text-white hover:bg-gray-700 rounded transition-colors"
              title="Refresh"
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {error && (
        <div className="px-4 py-2 bg-red-50 border-b border-red-200 flex-shrink-0">
          <div className="flex items-center space-x-2 text-red-600">
            <AlertCircle className="h-3.5 w-3.5" />
            <span className="text-xs">{error}</span>
          </div>
        </div>
      )}

      {showTagManager && (
        <div className="px-4 py-2 bg-gray-50 border-b flex-shrink-0">
          <FileTagManager showManagement={true} />
        </div>
      )}

      <div className="px-4 py-2 border-b flex-shrink-0">
        <AdvancedSearch
          filters={searchFilters}
          onFiltersChange={setSearchFilters}
          availableFolders={getAllFolders(folders)}
          availableTags={tags}
        />
      </div>

      <div className="flex flex-1 overflow-hidden" style={{ minHeight: '300px' }}>
        <div className="w-1/5 border-r border-gray-200 bg-gray-50 flex flex-col overflow-hidden">
          <div className="p-2 flex-shrink-0 border-b border-gray-200">
            <div className="flex items-center justify-between mb-2">
              <h4 className="text-xs font-semibold text-gray-900">Folders</h4>
              <button
                onClick={() => setShowCreateFolder(true)}
                disabled={!user?.id || loading}
                className="p-0.5 text-gray-600 hover:text-gray-800 hover:bg-gray-200 rounded transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                title="Create Folder"
              >
                <FolderPlus className="h-3.5 w-3.5" />
              </button>
            </div>

            {showCreateFolder && (
              <div className="p-2 bg-white rounded border">
                <input
                  type="text"
                  value={createFolderName}
                  onChange={(e) => setCreateFolderName(e.target.value)}
                  placeholder="Folder name"
                  className="w-full px-2 py-1 text-xs border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-green-500"
                  onKeyPress={(e) => e.key === 'Enter' && createFolder()}
                />
                <div className="flex space-x-1 mt-1.5">
                  <button
                    onClick={createFolder}
                    disabled={creatingFolder}
                    className="px-2 py-0.5 bg-green-600 text-white text-xs rounded hover:bg-green-700 disabled:opacity-50 flex items-center gap-1"
                  >
                    {creatingFolder && (
                      <div className="w-2.5 h-2.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    )}
                    Create
                  </button>
                  <button
                    onClick={() => {
                      setShowCreateFolder(false);
                      setCreateFolderName('');
                      setError('');
                    }}
                    disabled={creatingFolder}
                    className="px-2 py-0.5 bg-gray-300 text-gray-700 text-xs rounded hover:bg-gray-400 disabled:opacity-50"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>
          <div className="flex-1 overflow-y-auto overflow-x-hidden px-2 py-2 scrollbar-thin scrollbar-thumb-gray-400 scrollbar-track-gray-200">
            <EnhancedFolderTree
              folders={folders}
              currentFolder={currentFolder}
              onFolderSelect={setCurrentFolder}
              onFolderEdit={editFolder}
              onFolderDelete={handleFolderDelete}
              onFolderColorChange={handleFolderColorChange}
              onFolderFavoriteToggle={handleFolderFavoriteToggle}
            />
          </div>
        </div>

        <div className="flex-1 flex flex-col">
          <div className="p-2 border-b border-gray-200">
            {showUploader && (
              <FileUploadZone
                onUpload={handleFileUpload}
                uploading={uploading}
                currentFolder={currentFolder}
                showQueue={true}
              />
            )}
          </div>

          {selectedFiles.length > 0 && (
            <div className="px-2 pt-2">
              <BatchOperationsToolbar
                selectedFiles={selectedFiles}
                onClearSelection={() => setSelectedFiles([])}
                onBatchDelete={handleBatchDelete}
                onBatchDownload={handleBatchDownload}
                onBatchMove={async () => {}}
                onBatchFavorite={handleBatchFavorite}
                onBatchColorLabel={handleBatchColorLabel}
                onBatchTag={async () => {}}
                onAssignToOrder={() => setShowAssignToOrder(true)}
              />
            </div>
          )}

          <div className="flex-1 overflow-auto">
            {loading ? (
              <div className="flex items-center justify-center h-full">
                <div className="text-center">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-green-600 mx-auto mb-4"></div>
                  <p className="text-gray-600">Loading files...</p>
                </div>
              </div>
            ) : (
              <EnhancedFileGrid
                files={filteredFiles}
                viewMode={viewMode}
                selectedFiles={selectedFiles}
                onFileSelect={handleFileSelect}
                onFilePreview={setPreviewFile}
                onFileDelete={deleteFile}
                multiSelect={multiSelect || selectedFiles.length > 0}
              />
            )}
          </div>
        </div>
      </div>

      {previewFile && (
        <EnhancedFilePreview
          file={previewFile}
          onClose={() => setPreviewFile(null)}
          onRename={renameFile}
          onFavoriteToggle={handleFileFavoriteToggle}
          onDescriptionUpdate={handleDescriptionUpdate}
          tags={tags.filter(tag => fileTags.get(previewFile.id)?.includes(tag.id))}
        />
      )}

      {showPasswordPrompt && folderToDelete && (
        <PasswordPromptModal
          isOpen={showPasswordPrompt}
          onClose={() => {
            setShowPasswordPrompt(false);
            setFolderToDelete(null);
          }}
          onConfirm={confirmFolderDelete}
          title="Delete Folder"
          message={`Are you sure you want to delete "${folderToDelete.name}"?`}
        />
      )}

      <AssignToOrderModal
        isOpen={showAssignToOrder}
        onClose={() => setShowAssignToOrder(false)}
        selectedFiles={selectedFiles}
        onAssignComplete={() => {
          setSelectedFiles([]);
          setShowAssignToOrder(false);
        }}
      />
    </div>
  );
};

export default EnhancedFileManager;
