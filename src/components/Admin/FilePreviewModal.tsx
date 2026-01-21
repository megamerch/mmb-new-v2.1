import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X, Download, FileText, Image, File, Loader2, AlertCircle, ZoomIn, ZoomOut, RotateCw } from 'lucide-react';
import { resolveStorageUrl, downloadFile } from '../../utils/storageUtils';

interface FilePreviewModalProps {
  fileUrl: string;
  fileName: string;
  onClose: () => void;
}

const FilePreviewModal: React.FC<FilePreviewModalProps> = ({ fileUrl, fileName, onClose }) => {
  const [portalRoot, setPortalRoot] = useState<HTMLElement | null>(null);
  const [downloading, setDownloading] = useState(false);
  const [imageLoading, setImageLoading] = useState(true);
  const [imageError, setImageError] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [resolvedUrl, setResolvedUrl] = useState<string>(fileUrl);

  useEffect(() => {
    const loadUrl = async () => {
      if (!fileUrl) {
        setImageError(true);
        setImageLoading(false);
        return;
      }

      const url = await resolveStorageUrl(fileUrl, 3600);
      setResolvedUrl(url);
    };

    loadUrl();
  }, [fileUrl]);

  useEffect(() => {
    const root = document.getElementById('root') || document.body;
    setPortalRoot(root);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  if (!portalRoot) {
    return null;
  }

  const handleDownload = async () => {
    setDownloading(true);
    try {
      await downloadFile(fileUrl, fileName);
    } catch (error) {
      console.error('Download error:', error);
    } finally {
      setDownloading(false);
    }
  };

  const handleZoomIn = () => setZoom(prev => Math.min(prev + 0.25, 3));
  const handleZoomOut = () => setZoom(prev => Math.max(prev - 0.25, 0.25));
  const handleRotate = () => setRotation(prev => (prev + 90) % 360);
  const handleResetView = () => {
    setZoom(1);
    setRotation(0);
  };

  const renderFileContent = () => {
    const fileExtension = fileName.toLowerCase().split('.').pop();
    const isImage = ['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg', 'bmp'].includes(fileExtension || '');

    if (isImage) {
      return (
        <div className="flex items-center justify-center p-4 checkered-bg overflow-auto h-full relative">
          {imageLoading && (
            <div className="absolute inset-0 flex items-center justify-center bg-gray-100">
              <div className="flex flex-col items-center gap-3">
                <Loader2 className="h-10 w-10 text-blue-600 animate-spin" />
                <span className="text-gray-600">Loading image...</span>
              </div>
            </div>
          )}
          {imageError ? (
            <div className="flex flex-col items-center justify-center p-8 text-center">
              <div className="p-6 bg-red-100 rounded-full mb-4">
                <AlertCircle className="h-16 w-16 text-red-600" />
              </div>
              <h3 className="text-lg font-semibold text-gray-900 mb-2">Failed to Load Image</h3>
              <p className="text-gray-600 mb-4">
                The image could not be loaded. Try downloading instead.
              </p>
              <button
                onClick={handleDownload}
                disabled={downloading}
                className="flex items-center space-x-2 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors disabled:opacity-50"
              >
                {downloading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
                <span>Download File</span>
              </button>
            </div>
          ) : (
            <img
              src={resolvedUrl}
              alt={fileName}
              crossOrigin="anonymous"
              className="max-w-full max-h-full object-contain rounded-lg shadow-lg transition-transform duration-200"
              style={{
                maxWidth: 'calc(100% - 2rem)',
                maxHeight: 'calc(100% - 2rem)',
                transform: `scale(${zoom}) rotate(${rotation}deg)`,
                display: imageLoading ? 'none' : 'block'
              }}
              onLoad={() => setImageLoading(false)}
              onError={() => {
                setImageLoading(false);
                setImageError(true);
              }}
            />
          )}
        </div>
      );
    }

    if (fileExtension === 'pdf') {
      return (
        <div className="flex flex-col items-center justify-center p-8 text-center h-full">
          <div className="p-6 bg-red-100 rounded-full mb-4">
            <FileText className="h-16 w-16 text-red-600" />
          </div>
          <h3 className="text-lg font-semibold text-gray-900 mb-2">PDF File</h3>
          <p className="text-gray-600 mb-4">
            Click download to save this PDF file.
          </p>
          <button
            onClick={handleDownload}
            disabled={downloading}
            className="flex items-center space-x-2 px-4 py-2 bg-red-600 text-white rounded-md hover:bg-red-700 transition-colors disabled:opacity-50"
          >
            {downloading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
            <span>{downloading ? 'Downloading...' : 'Download PDF'}</span>
          </button>
        </div>
      );
    }

    if (fileExtension === 'eps' || fileExtension === 'ai') {
      return (
        <div className="flex flex-col items-center justify-center p-8 text-center h-full">
          <div className="p-6 bg-green-100 rounded-full mb-4">
            <FileText className="h-16 w-16 text-green-600" />
          </div>
          <h3 className="text-lg font-semibold text-gray-900 mb-2">{fileExtension?.toUpperCase()} File</h3>
          <p className="text-gray-600 mb-4">
            This is a vector graphics file. Download to open in a compatible application.
          </p>
          <button
            onClick={handleDownload}
            disabled={downloading}
            className="flex items-center space-x-2 px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 transition-colors disabled:opacity-50"
          >
            {downloading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
            <span>{downloading ? 'Downloading...' : `Download ${fileExtension?.toUpperCase()}`}</span>
          </button>
        </div>
      );
    }

    return (
      <div className="flex flex-col items-center justify-center p-8 text-center h-full">
        <div className="p-6 bg-gray-100 rounded-full mb-4">
          <File className="h-16 w-16 text-gray-600" />
        </div>
        <h3 className="text-lg font-semibold text-gray-900 mb-2">File Preview</h3>
        <p className="text-gray-600 mb-4">
          This file type cannot be previewed in the browser.
        </p>
        <button
          onClick={handleDownload}
          disabled={downloading}
          className="flex items-center space-x-2 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors disabled:opacity-50"
        >
          {downloading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
          <span>{downloading ? 'Downloading...' : 'Download File'}</span>
        </button>
      </div>
    );
  };

  const fileExtension = fileName.toLowerCase().split('.').pop();
  const isImage = ['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg', 'bmp'].includes(fileExtension || '');

  const modalContent = (
    <div
      className="fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center z-50 p-2"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white rounded-lg w-[95vw] h-[95vh] overflow-hidden flex flex-col">
        <div className="flex items-center justify-between p-4 border-b bg-gray-50">
          <div className="flex items-center space-x-3 min-w-0">
            <Image className="h-5 w-5 text-blue-600 flex-shrink-0" />
            <h3 className="text-lg font-semibold text-gray-900 truncate">{fileName}</h3>
          </div>
          <div className="flex items-center space-x-2 flex-shrink-0">
            {isImage && !imageError && !imageLoading && (
              <>
                <button
                  onClick={handleZoomOut}
                  className="p-2 text-gray-600 hover:text-gray-900 hover:bg-gray-200 rounded transition-colors"
                  title="Zoom out"
                >
                  <ZoomOut className="h-5 w-5" />
                </button>
                <span className="text-sm text-gray-600 min-w-[50px] text-center">{Math.round(zoom * 100)}%</span>
                <button
                  onClick={handleZoomIn}
                  className="p-2 text-gray-600 hover:text-gray-900 hover:bg-gray-200 rounded transition-colors"
                  title="Zoom in"
                >
                  <ZoomIn className="h-5 w-5" />
                </button>
                <button
                  onClick={handleRotate}
                  className="p-2 text-gray-600 hover:text-gray-900 hover:bg-gray-200 rounded transition-colors"
                  title="Rotate"
                >
                  <RotateCw className="h-5 w-5" />
                </button>
                {(zoom !== 1 || rotation !== 0) && (
                  <button
                    onClick={handleResetView}
                    className="px-2 py-1 text-xs text-gray-600 hover:text-gray-900 hover:bg-gray-200 rounded transition-colors"
                  >
                    Reset
                  </button>
                )}
                <div className="w-px h-6 bg-gray-300 mx-1" />
              </>
            )}
            <button
              onClick={handleDownload}
              disabled={downloading}
              className="flex items-center space-x-2 px-3 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors disabled:opacity-50"
            >
              {downloading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
              <span>{downloading ? 'Downloading...' : 'Download'}</span>
            </button>
            <button
              onClick={onClose}
              className="p-2 text-gray-400 hover:text-gray-600 transition-colors"
            >
              <X className="h-6 w-6" />
            </button>
          </div>
        </div>
        <div className="flex-1 overflow-auto min-h-0 bg-gray-100">
          {renderFileContent()}
        </div>
      </div>
    </div>
  );

  return createPortal(modalContent, portalRoot);
};

export default FilePreviewModal;
