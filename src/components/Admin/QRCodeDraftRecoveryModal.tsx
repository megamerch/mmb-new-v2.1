import React from 'react';
import { QrCode, X, Trash2, RefreshCw } from 'lucide-react';

interface QRCodeDraftRecoveryModalProps {
  isOpen: boolean;
  draftTimestamp: Date | null;
  draftName?: string;
  onRestore: () => void;
  onDiscard: () => void;
  onClose: () => void;
}

const QRCodeDraftRecoveryModal: React.FC<QRCodeDraftRecoveryModalProps> = ({
  isOpen,
  draftTimestamp,
  draftName,
  onRestore,
  onDiscard,
  onClose,
}) => {
  if (!isOpen || !draftTimestamp) return null;

  const getRelativeTime = (date: Date): string => {
    const seconds = Math.floor((new Date().getTime() - date.getTime()) / 1000);

    if (seconds < 60) return 'less than a minute ago';

    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return `${minutes} minute${minutes > 1 ? 's' : ''} ago`;

    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours} hour${hours > 1 ? 's' : ''} ago`;

    const days = Math.floor(hours / 24);
    if (days < 7) return `${days} day${days > 1 ? 's' : ''} ago`;

    return date.toLocaleDateString();
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-lg shadow-xl max-w-md w-full p-6">
        <div className="flex items-start justify-between mb-4">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-blue-100 rounded-lg">
              <QrCode className="w-6 h-6 text-blue-600" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-gray-900">
                QR Code Draft Found
              </h3>
              <p className="text-sm text-gray-600">
                Last saved {getRelativeTime(draftTimestamp)}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 hover:bg-gray-100 rounded transition-colors"
          >
            <X className="w-5 h-5 text-gray-500" />
          </button>
        </div>

        <div className="mb-6">
          {draftName && !draftName.startsWith('Auto-saved') && (
            <div className="mb-3 p-3 bg-gray-50 rounded-lg">
              <p className="text-sm text-gray-600">Draft name:</p>
              <p className="font-medium text-gray-900">{draftName}</p>
            </div>
          )}

          <p className="text-sm text-gray-700 mb-3">
            We found an unsaved QR code draft. Would you like to restore it and continue where you left off?
          </p>

          <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
            <p className="text-xs text-blue-800">
              <strong>Note:</strong> Restoring will replace any current inputs with your saved draft data.
            </p>
          </div>
        </div>

        <div className="flex gap-3">
          <button
            onClick={onRestore}
            className="flex-1 flex items-center justify-center gap-2 px-4 py-3 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 transition-colors"
          >
            <RefreshCw className="w-4 h-4" />
            Restore Draft
          </button>
          <button
            onClick={onDiscard}
            className="flex-1 flex items-center justify-center gap-2 px-4 py-3 bg-gray-100 text-gray-700 rounded-lg font-medium hover:bg-gray-200 transition-colors"
          >
            <Trash2 className="w-4 h-4" />
            Discard
          </button>
        </div>

        <button
          onClick={onClose}
          className="w-full mt-3 px-4 py-2 text-sm text-gray-600 hover:text-gray-800 transition-colors"
        >
          Start Fresh
        </button>
      </div>
    </div>
  );
};

export default QRCodeDraftRecoveryModal;
