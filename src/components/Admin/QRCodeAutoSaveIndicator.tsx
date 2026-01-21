import React from 'react';
import { Cloud, CloudOff, Loader2 } from 'lucide-react';

interface QRCodeAutoSaveIndicatorProps {
  isSaving: boolean;
  lastSaved: Date | null;
  enabled: boolean;
}

const QRCodeAutoSaveIndicator: React.FC<QRCodeAutoSaveIndicatorProps> = ({
  isSaving,
  lastSaved,
  enabled,
}) => {
  if (!enabled) return null;

  const getRelativeTime = (date: Date): string => {
    const seconds = Math.floor((new Date().getTime() - date.getTime()) / 1000);
    if (seconds < 5) return 'just now';
    if (seconds < 60) return `${seconds}s ago`;
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return `${minutes}m ago`;
    return date.toLocaleTimeString();
  };

  return (
    <div className="flex items-center gap-2 text-xs text-gray-500">
      {isSaving ? (
        <>
          <Loader2 className="w-3 h-3 animate-spin" />
          <span>Saving draft...</span>
        </>
      ) : lastSaved ? (
        <>
          <Cloud className="w-3 h-3 text-green-500" />
          <span>Draft saved {getRelativeTime(lastSaved)}</span>
        </>
      ) : (
        <>
          <CloudOff className="w-3 h-3 text-gray-400" />
          <span>Auto-save enabled</span>
        </>
      )}
    </div>
  );
};

export default QRCodeAutoSaveIndicator;
