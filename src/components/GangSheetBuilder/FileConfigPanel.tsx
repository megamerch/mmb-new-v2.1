import React, { useState } from 'react';
import { ChevronDown, ChevronUp, Hash, Move, Maximize2, Lock, Unlock, RotateCw, Trash2, AlignLeft, AlignCenter, AlignRight } from 'lucide-react';
import type { UploadedGangSheetFile } from './FileUploadManager';

interface FileConfigPanelProps {
  file: UploadedGangSheetFile;
  onUpdate: (fileId: string, updates: Partial<UploadedGangSheetFile>) => void;
  onRemove: (fileId: string) => void;
}

const FileConfigPanel: React.FC<FileConfigPanelProps> = ({ file, onUpdate, onRemove }) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const [useUniformSpacing, setUseUniformSpacing] = useState(true);
  const [uniformSpacing, setUniformSpacing] = useState('2.5');

  const handleQuantityChange = (value: string) => {
    const quantity = parseInt(value) || 1;
    if (quantity > 0 && quantity <= 1000) {
      onUpdate(file.id, { quantity });
    }
  };

  const handleUniformSpacingChange = (value: string) => {
    setUniformSpacing(value);
    const spacing = parseFloat(value) || 2.5;
    const clampedSpacing = Math.max(2.5, Math.min(spacing, 50));

    onUpdate(file.id, {
      spacingTop: clampedSpacing,
      spacingRight: clampedSpacing,
      spacingBottom: clampedSpacing,
      spacingLeft: clampedSpacing,
    });
  };

  const handleIndividualSpacingChange = (side: 'top' | 'right' | 'bottom' | 'left', value: string) => {
    const spacing = parseFloat(value) || 2.5;
    const clampedSpacing = Math.max(2.5, Math.min(spacing, 50));

    const key = `spacing${side.charAt(0).toUpperCase() + side.slice(1)}` as keyof UploadedGangSheetFile;
    onUpdate(file.id, { [key]: clampedSpacing } as Partial<UploadedGangSheetFile>);
  };

  const handleWidthChange = (value: string) => {
    const width = parseFloat(value) || 1;
    const clampedWidth = Math.max(1, Math.min(width, 2000));
    onUpdate(file.id, { artworkWidth: clampedWidth });
  };

  const handleHeightChange = (value: string) => {
    const height = parseFloat(value) || 1;
    const clampedHeight = Math.max(1, Math.min(height, 2000));
    onUpdate(file.id, { artworkHeight: clampedHeight });
  };

  return (
    <div className="bg-white border border-gray-200 rounded-md overflow-hidden hover:border-blue-400 hover:shadow-md hover:bg-blue-50 transition-all duration-200">
      <div className="p-2">
        <div className="flex items-start justify-between gap-2 mb-2">
          <div className="w-12 h-12 bg-gray-100 rounded overflow-hidden flex-shrink-0">
            {file.artworkPreview && (
              <img
                src={file.artworkPreview}
                alt={file.artworkFile.name}
                className="w-full h-full object-contain"
                style={{
                  transform: file.rotation ? `rotate(${file.rotation}deg)` : 'none'
                }}
              />
            )}
          </div>
          <div className="flex gap-1">
            <button
              onClick={(e) => {
                e.stopPropagation();
                const newRotation = ((file.rotation || 0) + 90) % 360 as 0 | 90 | 180 | 270;
                onUpdate(file.id, { rotation: newRotation });
              }}
              className="p-1 rounded bg-gray-100 text-gray-600 hover:bg-gray-200 transition-colors"
              title="Rotate 90°"
            >
              <RotateCw className="h-3 w-3" />
            </button>
            <button
              onClick={(e) => {
                e.stopPropagation();
                onUpdate(file.id, { locked: !file.locked });
              }}
              className={`p-1 rounded transition-colors ${
                file.locked
                  ? 'bg-blue-100 text-blue-600 hover:bg-blue-200'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
              title={file.locked ? 'Unlock position' : 'Lock position'}
            >
              {file.locked ? (
                <Lock className="h-3 w-3" />
              ) : (
                <Unlock className="h-3 w-3" />
              )}
            </button>
            <button
              onClick={(e) => {
                e.stopPropagation();
                onRemove(file.id);
              }}
              className="p-1 rounded bg-gray-100 text-gray-600 hover:bg-red-100 hover:text-red-600 transition-colors"
              title="Remove file"
            >
              <Trash2 className="h-3 w-3" />
            </button>
          </div>
        </div>

        <p className="text-xs font-medium text-gray-900 truncate mb-1" title={file.artworkFile.name}>
          {file.artworkFile.name}
          {file.rotation ? <span className="ml-1 text-gray-500">({file.rotation}°)</span> : ''}
        </p>

        <div className="grid grid-cols-2 gap-1.5 mb-2">
          <div>
            <label className="block text-xs text-gray-500 mb-0.5">
              Qty
            </label>
            <input
              type="number"
              min="1"
              max="1000"
              value={file.quantity}
              onChange={(e) => handleQuantityChange(e.target.value)}
              className="w-full px-2 py-1 text-xs border border-gray-300 rounded focus:ring-1 focus:ring-blue-500 focus:border-transparent"
            />
          </div>
          <div>
            <label className="block text-xs text-gray-500 mb-0.5">Space</label>
            <input
              type="number"
              min="2.5"
              max="50"
              step="0.5"
              value={uniformSpacing}
              onChange={(e) => handleUniformSpacingChange(e.target.value)}
              className="w-full px-2 py-1 text-xs border border-gray-300 rounded focus:ring-1 focus:ring-blue-500 focus:border-transparent"
            />
          </div>
        </div>

        <button
          onClick={() => setIsExpanded(!isExpanded)}
          className="w-full text-xs text-gray-600 hover:text-gray-900 flex items-center justify-center py-1 hover:bg-gray-50 rounded transition-colors"
        >
          {isExpanded ? (
            <>
              <ChevronUp className="h-3 w-3 mr-1" />
              Less
            </>
          ) : (
            <>
              <ChevronDown className="h-3 w-3 mr-1" />
              More
            </>
          )}
        </button>
      </div>

      {isExpanded && (
        <div className="px-2 pb-2 space-y-2 border-t border-gray-100 pt-2">
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">
              Dimensions (mm)
            </label>
            <div className="grid grid-cols-2 gap-1.5">
              <input
                type="number"
                min="1"
                max="2000"
                step="0.1"
                value={file.artworkWidth || 0}
                onChange={(e) => handleWidthChange(e.target.value)}
                className="w-full px-2 py-1 text-xs border border-gray-300 rounded focus:ring-1 focus:ring-blue-500 focus:border-transparent"
                placeholder="W"
              />
              <input
                type="number"
                min="1"
                max="2000"
                step="0.1"
                value={file.artworkHeight || 0}
                onChange={(e) => handleHeightChange(e.target.value)}
                className="w-full px-2 py-1 text-xs border border-gray-300 rounded focus:ring-1 focus:ring-blue-500 focus:border-transparent"
                placeholder="H"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">
              Horizontal Alignment
            </label>
            <div className="flex gap-1">
              <button
                onClick={() => onUpdate(file.id, { alignment: 'left' })}
                className={`flex-1 py-1.5 px-2 rounded text-xs font-medium transition-colors flex items-center justify-center gap-1 ${
                  (file.alignment || 'left') === 'left'
                    ? 'bg-blue-500 text-white'
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
                title="Align Left"
              >
                <AlignLeft className="h-3 w-3" />
                Left
              </button>
              <button
                onClick={() => onUpdate(file.id, { alignment: 'center' })}
                className={`flex-1 py-1.5 px-2 rounded text-xs font-medium transition-colors flex items-center justify-center gap-1 ${
                  file.alignment === 'center'
                    ? 'bg-blue-500 text-white'
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
                title="Align Center"
              >
                <AlignCenter className="h-3 w-3" />
                Center
              </button>
              <button
                onClick={() => onUpdate(file.id, { alignment: 'right' })}
                className={`flex-1 py-1.5 px-2 rounded text-xs font-medium transition-colors flex items-center justify-center gap-1 ${
                  file.alignment === 'right'
                    ? 'bg-blue-500 text-white'
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
                title="Align Right"
              >
                <AlignRight className="h-3 w-3" />
                Right
              </button>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-medium text-gray-700">Custom Spacing</label>
              <input
                type="checkbox"
                id={`uniform-${file.id}`}
                checked={!useUniformSpacing}
                onChange={(e) => setUseUniformSpacing(!e.target.checked)}
                className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
              />
            </div>

            {!useUniformSpacing && (
              <div className="grid grid-cols-2 gap-1.5">
                <input
                  type="number"
                  min="2.5"
                  max="50"
                  step="0.5"
                  value={file.spacingTop}
                  onChange={(e) => handleIndividualSpacingChange('top', e.target.value)}
                  className="w-full px-2 py-1 text-xs border border-gray-300 rounded focus:ring-1 focus:ring-blue-500 focus:border-transparent"
                  placeholder="Top"
                />
                <input
                  type="number"
                  min="2.5"
                  max="50"
                  step="0.5"
                  value={file.spacingRight}
                  onChange={(e) => handleIndividualSpacingChange('right', e.target.value)}
                  className="w-full px-2 py-1 text-xs border border-gray-300 rounded focus:ring-1 focus:ring-blue-500 focus:border-transparent"
                  placeholder="Right"
                />
                <input
                  type="number"
                  min="2.5"
                  max="50"
                  step="0.5"
                  value={file.spacingBottom}
                  onChange={(e) => handleIndividualSpacingChange('bottom', e.target.value)}
                  className="w-full px-2 py-1 text-xs border border-gray-300 rounded focus:ring-1 focus:ring-blue-500 focus:border-transparent"
                  placeholder="Bottom"
                />
                <input
                  type="number"
                  min="2.5"
                  max="50"
                  step="0.5"
                  value={file.spacingLeft}
                  onChange={(e) => handleIndividualSpacingChange('left', e.target.value)}
                  className="w-full px-2 py-1 text-xs border border-gray-300 rounded focus:ring-1 focus:ring-blue-500 focus:border-transparent"
                  placeholder="Left"
                />
              </div>
            )}
          </div>

          {file.artworkWidth && file.artworkHeight && (
            <div className="bg-gray-50 rounded p-1.5 text-xs text-gray-600">
              Total: {Math.round(file.artworkWidth + file.spacingLeft + file.spacingRight)}×{Math.round(file.artworkHeight + file.spacingTop + file.spacingBottom)}mm
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default FileConfigPanel;
