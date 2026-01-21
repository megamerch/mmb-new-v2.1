import React from 'react';
import { Info } from 'lucide-react';

const VersionIndicator: React.FC = () => {
  const version = 'mmb-v2.0';
  const buildDate = new Date().toISOString().split('T')[0];
  const commitHash = import.meta.env.VITE_COMMIT_HASH || 'local';

  return (
    <div className="fixed bottom-4 right-4 z-50 group">
      <div className="bg-gray-800 text-white px-3 py-2 rounded-lg shadow-lg flex items-center gap-2 cursor-pointer hover:bg-gray-700 transition-colors">
        <Info className="w-4 h-4" />
        <span className="text-xs font-mono">{version}</span>
      </div>

      <div className="absolute bottom-full right-0 mb-2 w-64 bg-gray-800 text-white p-3 rounded-lg shadow-xl opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200">
        <div className="text-xs space-y-1">
          <div className="flex justify-between">
            <span className="text-gray-400">Version:</span>
            <span className="font-mono">{version}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-gray-400">Build:</span>
            <span className="font-mono">{buildDate}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-gray-400">Commit:</span>
            <span className="font-mono truncate ml-2">{commitHash}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-gray-400">With Error Handling:</span>
            <span className="text-green-400 font-semibold">✓ Yes</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default VersionIndicator;
