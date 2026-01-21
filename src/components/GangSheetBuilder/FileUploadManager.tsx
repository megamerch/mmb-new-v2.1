import React, { useRef, useState } from 'react';
import { Upload, Plus, X, File, Image as ImageIcon, AlertCircle, CheckCircle } from 'lucide-react';

export interface UploadedGangSheetFile {
  id: string;
  artworkFile: File;
  artworkPreview: string;
  artworkWidth?: number;
  artworkHeight?: number;
  sourceFile?: File;
  sourceFileName?: string;
  quantity: number;
  spacingTop: number;
  spacingRight: number;
  spacingBottom: number;
  spacingLeft: number;
  locked?: boolean;
  rotation?: 0 | 90 | 180 | 270;
  alignment?: 'left' | 'center' | 'right';
}

interface FileUploadManagerProps {
  files: UploadedGangSheetFile[];
  onFilesChange: (files: UploadedGangSheetFile[]) => void;
  onFileRemove: (fileId: string) => void;
}

const FileUploadManager: React.FC<FileUploadManagerProps> = ({
  files,
  onFilesChange,
  onFileRemove,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploadProgress, setUploadProgress] = useState<{ [key: string]: number }>({});
  const [error, setError] = useState<string>('');

  const handleFileSelect = async (selectedFiles: FileList | null) => {
    if (!selectedFiles || selectedFiles.length === 0) return;

    setError('');
    const newFiles: UploadedGangSheetFile[] = [];

    for (let i = 0; i < selectedFiles.length; i++) {
      const file = selectedFiles[i];

      if (!file.type.startsWith('image/png')) {
        setError(`File "${file.name}" is not a PNG image. Only PNG files are accepted.`);
        continue;
      }

      const fileId = `${Date.now()}_${Math.random().toString(36).substring(2, 11)}`;

      const preview = URL.createObjectURL(file);

      try {
        const dimensions = await getImageDimensions(preview);

        newFiles.push({
          id: fileId,
          artworkFile: file,
          artworkPreview: preview,
          artworkWidth: dimensions.width,
          artworkHeight: dimensions.height,
          quantity: 1,
          spacingTop: 2.5,
          spacingRight: 2.5,
          spacingBottom: 2.5,
          spacingLeft: 2.5,
          rotation: 0,
          locked: false,
          alignment: 'left',
        });
      } catch (err) {
        console.error('Error loading image dimensions:', err);
        URL.revokeObjectURL(preview);
      }
    }

    if (newFiles.length > 0) {
      onFilesChange([...files, ...newFiles]);
    }
  };

  const getImageDimensions = (src: string): Promise<{ width: number; height: number }> => {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        const pixelsPerMM = 300 / 25.4;
        const widthMM = img.width / pixelsPerMM;
        const heightMM = img.height / pixelsPerMM;
        resolve({ width: widthMM, height: heightMM });
      };
      img.onerror = reject;
      img.src = src;
    });
  };

  const handleSourceFileUpload = async (fileId: string, sourceFile: File) => {
    if (!sourceFile.name.toLowerCase().endsWith('.eps')) {
      setError('Source file must be an EPS file');
      return;
    }

    const updatedFiles = files.map(f => {
      if (f.id === fileId) {
        return {
          ...f,
          sourceFile,
          sourceFileName: sourceFile.name,
        };
      }
      return f;
    });

    onFilesChange(updatedFiles);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    handleFileSelect(e.dataTransfer.files);
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
  };

  return (
    <div className="space-y-2">
      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-3 py-2 text-xs rounded-md flex items-start">
          <AlertCircle className="h-4 w-4 mr-2 flex-shrink-0 mt-0.5" />
          <div className="flex-1">
            <p className="font-medium">{error}</p>
          </div>
          <button
            onClick={() => setError('')}
            className="ml-2 text-red-700 hover:text-red-900"
          >
            <X className="h-3 w-3" />
          </button>
        </div>
      )}

      <div className="flex items-center gap-2">
        {files.length === 0 ? (
          <div
            onDrop={handleDrop}
            onDragOver={handleDragOver}
            onClick={() => fileInputRef.current?.click()}
            className="flex-1 border-2 border-dashed border-gray-300 rounded-md p-8 text-center cursor-pointer hover:border-blue-500 hover:bg-blue-50 transition-colors"
          >
            <Upload className="h-8 w-8 mx-auto text-gray-400 mb-2" />
            <p className="text-sm font-medium text-gray-700 mb-1">
              Drop PNG files or click to upload
            </p>
            <p className="text-xs text-gray-500">
              Upload multiple artwork files
            </p>
          </div>
        ) : (
          <button
            onClick={() => fileInputRef.current?.click()}
            className="border-2 border-dashed border-gray-300 rounded-md p-3 cursor-pointer hover:border-blue-500 hover:bg-blue-50 transition-colors flex items-center justify-center"
          >
            <Plus className="h-5 w-5 mr-1.5 text-blue-600" />
            <span className="text-sm font-medium text-gray-700">Add Files</span>
          </button>
        )}

        {files.length > 0 && (
          <span className="text-xs text-gray-600 font-medium">
            {files.length} {files.length === 1 ? 'file' : 'files'} uploaded
          </span>
        )}
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/png"
        multiple
        onChange={(e) => handleFileSelect(e.target.files)}
        className="hidden"
      />

      {files.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-2 mt-2">
          {files.map((file) => (
            <div
              key={file.id}
              className="bg-white border border-gray-200 rounded-md p-2 relative group hover:border-blue-300 transition-colors"
            >
              <button
                onClick={() => onFileRemove(file.id)}
                className="absolute top-1 right-1 bg-red-500 text-white rounded-full p-1 opacity-0 group-hover:opacity-100 transition-opacity hover:bg-red-600 z-10"
              >
                <X className="h-3 w-3" />
              </button>

              <div className="w-full aspect-square bg-gray-100 rounded overflow-hidden mb-1.5">
                {file.artworkPreview && (
                  <img
                    src={file.artworkPreview}
                    alt={file.artworkFile.name}
                    className="w-full h-full object-contain"
                  />
                )}
              </div>

              <p className="text-xs font-medium text-gray-900 truncate" title={file.artworkFile.name}>
                {file.artworkFile.name}
              </p>
              <div className="text-xs text-gray-500 flex items-center justify-between">
                <span>{(file.artworkFile.size / 1024).toFixed(0)}KB</span>
                {file.artworkWidth && file.artworkHeight && (
                  <span className="text-xs">
                    {file.artworkWidth.toFixed(0)}×{file.artworkHeight.toFixed(0)}
                  </span>
                )}
              </div>

              {file.sourceFileName ? (
                <div className="mt-1 flex items-center text-xs text-green-600 font-medium">
                  <CheckCircle className="h-3 w-3 mr-0.5 fill-current" />
                  <span className="truncate" title={file.sourceFileName}>EPS File</span>
                </div>
              ) : (
                <div className="mt-1">
                  <label className="text-xs text-gray-500 hover:text-blue-600 cursor-pointer flex items-center">
                    <input
                      type="file"
                      accept=".eps"
                      onChange={(e) => {
                        const sourceFile = e.target.files?.[0];
                        if (sourceFile) {
                          handleSourceFileUpload(file.id, sourceFile);
                        }
                      }}
                      className="hidden"
                    />
                    <Upload className="h-2.5 w-2.5 mr-0.5" />
                    Add EPS
                  </label>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default FileUploadManager;
