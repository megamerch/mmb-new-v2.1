import React, { useRef, useEffect, useState } from 'react';
import { ZoomIn, ZoomOut, Maximize2, Palette } from 'lucide-react';
import type { SheetLayout } from '../../utils/gangSheetOptimizer';
import type { UploadedGangSheetFile } from './FileUploadManager';

interface GangSheetPreviewProps {
  layout: SheetLayout | null;
  files: UploadedGangSheetFile[];
  backgroundColor: 'transparent' | 'white' | 'black' | 'lightblue' | 'grey';
  onBackgroundColorChange: (color: 'transparent' | 'white' | 'black' | 'lightblue' | 'grey') => void;
  showColorOverlays: boolean;
  onToggleColorOverlays: () => void;
  onCanvasReady?: (canvas: HTMLCanvasElement | null) => void;
}

const GangSheetPreview: React.FC<GangSheetPreviewProps> = ({
  layout,
  files,
  backgroundColor,
  onBackgroundColorChange,
  showColorOverlays,
  onToggleColorOverlays,
  onCanvasReady
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (onCanvasReady && canvasRef.current) {
      onCanvasReady(canvasRef.current);
    }
  }, [onCanvasReady]);
  const containerRef = useRef<HTMLDivElement>(null);
  const [zoomLevel, setZoomLevel] = useState<number>(1);
  const [loadedImages, setLoadedImages] = useState<Map<string, HTMLImageElement>>(new Map());

  useEffect(() => {
    const loadImages = async () => {
      const imageMap = new Map<string, HTMLImageElement>();

      for (const file of files) {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        await new Promise<void>((resolve, reject) => {
          img.onload = () => {
            imageMap.set(file.id, img);
            resolve();
          };
          img.onerror = reject;
          img.src = file.artworkPreview;
        }).catch((err) => {
          console.error(`Failed to load image: ${file.artworkFile.name}`, err);
        });
      }

      setLoadedImages(imageMap);
    };

    if (files.length > 0) {
      loadImages();
    }
  }, [files]);

  useEffect(() => {
    drawLayout();
  }, [layout, loadedImages, zoomLevel, backgroundColor, showColorOverlays]);

  const drawLayout = () => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !layout || !container) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const containerWidth = container.clientWidth;
    const containerHeight = container.clientHeight;

    canvas.width = containerWidth;
    canvas.height = containerHeight;

    const SHEET_WIDTH = layout.sheetWidth;
    const SHEET_HEIGHT = layout.sheetHeight;

    const baseScale = Math.min(
      (containerWidth - 40) / SHEET_WIDTH,
      0.5
    );
    const scale = baseScale * zoomLevel;

    const canvasHeight = Math.max(containerHeight, SHEET_HEIGHT * scale + 80);
    canvas.height = canvasHeight;

    const offsetX = (containerWidth - SHEET_WIDTH * scale) / 2;
    const offsetY = 20;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const bgColors = {
      transparent: { canvas: '#f9fafb', sheet: 'transparent', stroke: '#000000' },
      white: { canvas: '#f9fafb', sheet: '#ffffff', stroke: '#000000' },
      black: { canvas: '#000000', sheet: '#1a1a1a', stroke: '#ffffff' },
      lightblue: { canvas: '#dbeafe', sheet: '#bfdbfe', stroke: '#1e3a8a' },
      grey: { canvas: '#e5e7eb', sheet: '#f3f4f6', stroke: '#374151' }
    };

    const colors = bgColors[backgroundColor];

    ctx.fillStyle = colors.canvas;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    if (colors.sheet !== 'transparent') {
      ctx.fillStyle = colors.sheet;
      ctx.fillRect(offsetX, offsetY, SHEET_WIDTH * scale, SHEET_HEIGHT * scale);
    }

    ctx.strokeStyle = colors.stroke;
    ctx.lineWidth = 2;
    ctx.strokeRect(offsetX, offsetY, SHEET_WIDTH * scale, SHEET_HEIGHT * scale);

    const colorPalette = [
      '#3b82f6',
      '#10b981',
      '#f59e0b',
      '#ef4444',
      '#8b5cf6',
      '#ec4899',
      '#06b6d4',
      '#84cc16',
    ];

    layout.placedItems.forEach((item, index) => {
      const x = offsetX + item.x * scale;
      const y = offsetY + item.y * scale;
      const width = item.width * scale;
      const height = item.height * scale;

      const color = colorPalette[item.originalIndex % colorPalette.length];

      if (showColorOverlays) {
        ctx.fillStyle = color + '20';
        ctx.fillRect(x, y, width, height);

        ctx.strokeStyle = color;
        ctx.lineWidth = 1;
        ctx.strokeRect(x, y, width, height);
      }

      const file = files[item.originalIndex];
      if (file) {
        const img = loadedImages.get(file.id);
        if (img) {
          ctx.save();

          if (file.rotation) {
            ctx.translate(x + width / 2, y + height / 2);
            ctx.rotate((file.rotation * Math.PI) / 180);

            if (file.rotation === 90 || file.rotation === 270) {
              ctx.drawImage(img, -height / 2, -width / 2, height, width);
            } else {
              ctx.drawImage(img, -width / 2, -height / 2, width, height);
            }
          } else {
            ctx.drawImage(img, x, y, width, height);
          }

          ctx.restore();
        }
      }

      if (showColorOverlays && width > 30 && height > 20) {
        ctx.fillStyle = '#1f2937';
        ctx.font = `${Math.max(10, 12 * scale)}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const label = `#${index + 1}`;
        ctx.fillText(label, x + width / 2, y + height / 2);
      }
    });

    ctx.fillStyle = '#1f2937';
    ctx.font = '12px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(
      `Sheet: ${SHEET_WIDTH}mm × ${SHEET_HEIGHT}mm`,
      offsetX,
      offsetY - 5
    );
  };

  const handleZoomIn = () => {
    setZoomLevel(prev => Math.min(prev + 0.25, 3));
  };

  const handleZoomOut = () => {
    setZoomLevel(prev => Math.max(prev - 0.25, 0.5));
  };

  const handleResetZoom = () => {
    setZoomLevel(1);
  };

  if (!layout || files.length === 0) {
    return (
      <div ref={containerRef} className="h-full bg-gray-50 rounded-md border-2 border-dashed border-gray-300 flex items-center justify-center">
        <div className="text-center p-4">
          <p className="text-gray-500 text-sm mb-1">No layout yet</p>
          <p className="text-gray-400 text-xs">Upload files to see preview</p>
        </div>
      </div>
    );
  }

  return (
    <div ref={containerRef} className="h-full relative bg-gray-50 rounded-md border border-gray-200 flex flex-col">
      <div className="flex-1 overflow-hidden">
        <canvas
          ref={canvasRef}
          className="w-full h-full"
        />
      </div>

      <div className="bg-white border-t border-gray-200 p-3">
        <div className="flex items-center justify-center gap-2 flex-wrap mb-2">
          <span className="text-sm font-medium text-gray-700">Background:</span>
          <button
            onClick={() => onBackgroundColorChange('transparent')}
            className={`w-10 h-10 rounded border-2 transition-all ${
              backgroundColor === 'transparent'
                ? 'border-blue-500 ring-2 ring-blue-200 scale-110'
                : 'border-gray-300 hover:border-gray-400 hover:scale-105'
            }`}
            style={{
              background: 'linear-gradient(45deg, #ccc 25%, transparent 25%, transparent 75%, #ccc 75%, #ccc), linear-gradient(45deg, #ccc 25%, transparent 25%, transparent 75%, #ccc 75%, #ccc)',
              backgroundSize: '8px 8px',
              backgroundPosition: '0 0, 4px 4px'
            }}
            title="Transparent"
          />
          <button
            onClick={() => onBackgroundColorChange('white')}
            className={`w-10 h-10 rounded bg-white border-2 transition-all ${
              backgroundColor === 'white'
                ? 'border-blue-500 ring-2 ring-blue-200 scale-110'
                : 'border-gray-300 hover:border-gray-400 hover:scale-105'
            }`}
            title="White"
          />
          <button
            onClick={() => onBackgroundColorChange('black')}
            className={`w-10 h-10 rounded bg-black border-2 transition-all ${
              backgroundColor === 'black'
                ? 'border-blue-500 ring-2 ring-blue-200 scale-110'
                : 'border-gray-600 hover:border-gray-500 hover:scale-105'
            }`}
            title="Black"
          />
          <button
            onClick={() => onBackgroundColorChange('lightblue')}
            className={`w-10 h-10 rounded bg-blue-200 border-2 transition-all ${
              backgroundColor === 'lightblue'
                ? 'border-blue-500 ring-2 ring-blue-300 scale-110'
                : 'border-blue-300 hover:border-blue-400 hover:scale-105'
            }`}
            title="Light Blue"
          />
          <button
            onClick={() => onBackgroundColorChange('grey')}
            className={`w-10 h-10 rounded bg-gray-400 border-2 transition-all ${
              backgroundColor === 'grey'
                ? 'border-blue-500 ring-2 ring-blue-200 scale-110'
                : 'border-gray-500 hover:border-gray-600 hover:scale-105'
            }`}
            title="Grey"
          />
        </div>

        <div className="flex items-center justify-between gap-2 pt-2 border-t border-gray-200">
          <div className="flex items-center gap-1">
            <button
              onClick={handleZoomOut}
              disabled={zoomLevel <= 0.5}
              className="p-1 text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded disabled:opacity-50 disabled:cursor-not-allowed"
              title="Zoom Out"
            >
              <ZoomOut className="h-3 w-3" />
            </button>
            <button
              onClick={handleResetZoom}
              className="px-2 py-0.5 text-xs text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded"
              title="Reset Zoom"
            >
              {Math.round(zoomLevel * 100)}%
            </button>
            <button
              onClick={handleZoomIn}
              disabled={zoomLevel >= 3}
              className="p-1 text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded disabled:opacity-50 disabled:cursor-not-allowed"
              title="Zoom In"
            >
              <ZoomIn className="h-3 w-3" />
            </button>
          </div>

          <button
            onClick={onToggleColorOverlays}
            className={`p-1 rounded transition-colors ${
              showColorOverlays
                ? 'bg-blue-100 text-blue-600'
                : 'text-gray-600 hover:bg-gray-100'
            }`}
            title={showColorOverlays ? 'Hide overlays' : 'Show overlays'}
          >
            <Palette className="h-3 w-3" />
          </button>
        </div>
      </div>
    </div>
  );
};

export default GangSheetPreview;
