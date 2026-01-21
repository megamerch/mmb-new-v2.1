import React, { useRef, useEffect, useState } from 'react';
import { Eye, Download, ZoomIn, ZoomOut, Maximize2, AlignLeft, AlignCenter, AlignRight, AlignVerticalJustifyStart, AlignVerticalJustifyCenter, AlignVerticalJustifyEnd } from 'lucide-react';
import { type CalculationResult, applyAlignment } from '../../utils/transferCalculator';

interface SheetLayoutPreviewProps {
  calculation: CalculationResult;
  artworkImage?: string | null;
  isAdmin?: boolean;
  rotation?: 0 | 90;
}

const SheetLayoutPreview: React.FC<SheetLayoutPreviewProps> = ({ calculation, artworkImage, isAdmin = false, rotation = 0 }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [loadedImage, setLoadedImage] = useState<HTMLImageElement | null>(null);
  const [zoomLevel, setZoomLevel] = useState<number>(1);
  const [backgroundColor, setBackgroundColor] = useState<'transparent' | 'white' | 'black' | 'lightblue' | 'grey'>('transparent');
  const [horizontalAlignment, setHorizontalAlignment] = useState<'left' | 'center' | 'right'>('center');
  const [verticalAlignment, setVerticalAlignment] = useState<'top' | 'middle' | 'bottom'>('top');
  const [alignedCalculation, setAlignedCalculation] = useState<CalculationResult>(calculation);

  useEffect(() => {
    if (artworkImage) {
      const img = new Image();
      img.onload = () => {
        setLoadedImage(img);
      };
      img.onerror = () => {
        console.error('Failed to load artwork image');
        setLoadedImage(null);
      };
      img.src = artworkImage;
    } else {
      setLoadedImage(null);
    }
  }, [artworkImage]);

  useEffect(() => {
    setAlignedCalculation(applyAlignment(calculation, horizontalAlignment, verticalAlignment));
  }, [calculation, horizontalAlignment, verticalAlignment]);

  useEffect(() => {
    drawLayout();
  }, [alignedCalculation, loadedImage, rotation, zoomLevel, backgroundColor]);

  const drawLayout = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const SHEET_WIDTH = alignedCalculation.usableWidth;
    const SHEET_HEIGHT = alignedCalculation.actualSheetHeight;

    const baseScale = Math.min(
      (canvas.width - 40) / SHEET_WIDTH,
      (canvas.height - 40) / SHEET_HEIGHT
    );
    const scale = baseScale * zoomLevel;

    const offsetX = (canvas.width - SHEET_WIDTH * scale) / 2;
    const offsetY = 20;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const bgColors = {
      transparent: { canvas: '#f9fafb', sheet: 'transparent', stroke: '#000000' },
      white: { canvas: '#f9fafb', sheet: '#ffffff', stroke: '#000000' },
      black: { canvas: '#000000', sheet: '#1a1a1a', stroke: '#ffffff' },
      lightblue: { canvas: '#dbeafe', sheet: '#eff6ff', stroke: '#1e40af' },
      grey: { canvas: '#e5e7eb', sheet: '#f3f4f6', stroke: '#374151' }
    };

    const colors = bgColors[backgroundColor];

    ctx.fillStyle = colors.canvas;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    if (colors.sheet === 'transparent') {
      const checkerSize = 20;
      const lightBlue = '#bfdbfe';
      const lightGrey = '#d1d5db';

      for (let y = 0; y < SHEET_HEIGHT * scale; y += checkerSize) {
        for (let x = 0; x < SHEET_WIDTH * scale; x += checkerSize) {
          const isEvenRow = Math.floor(y / checkerSize) % 2 === 0;
          const isEvenCol = Math.floor(x / checkerSize) % 2 === 0;
          ctx.fillStyle = (isEvenRow === isEvenCol) ? lightBlue : lightGrey;
          ctx.fillRect(
            offsetX + x,
            offsetY + y,
            Math.min(checkerSize, SHEET_WIDTH * scale - x),
            Math.min(checkerSize, SHEET_HEIGHT * scale - y)
          );
        }
      }
    } else {
      ctx.fillStyle = colors.sheet;
      ctx.fillRect(
        offsetX,
        offsetY,
        SHEET_WIDTH * scale,
        SHEET_HEIGHT * scale
      );
    }

    ctx.strokeStyle = colors.stroke;
    ctx.lineWidth = 2;
    ctx.strokeRect(
      offsetX,
      offsetY,
      SHEET_WIDTH * scale,
      SHEET_HEIGHT * scale
    );

    alignedCalculation.layoutGrid.forEach((row) => {
      row.forEach((cell) => {
        const x = offsetX + cell.x * scale;
        const y = offsetY + cell.y * scale;
        const width = cell.width * scale;
        const height = cell.height * scale;

        if (loadedImage) {
          ctx.save();

          if (rotation === 90) {
            ctx.translate(x + width / 2, y + height / 2);
            ctx.rotate(Math.PI / 2);
            ctx.drawImage(loadedImage, -height / 2, -width / 2, height, width);
          } else {
            ctx.drawImage(loadedImage, x, y, width, height);
          }

          ctx.restore();
        } else {
          ctx.fillStyle = 'rgba(59, 130, 246, 0.15)';
          ctx.fillRect(x, y, width, height);

          ctx.strokeStyle = 'rgba(59, 130, 246, 0.8)';
          ctx.lineWidth = 1.5;
          ctx.strokeRect(x, y, width, height);
        }
      });
    });

    ctx.fillStyle = '#1f2937';
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(
      `${calculation.transfersPerSheet} transfers on sheet`,
      canvas.width / 2,
      offsetY + SHEET_HEIGHT * scale + 30
    );

    ctx.font = '12px sans-serif';
    ctx.fillStyle = '#6b7280';
    ctx.textAlign = 'right';
    ctx.fillText(`${SHEET_WIDTH}mm`, offsetX + SHEET_WIDTH * scale - 10, offsetY - 10);
    ctx.save();
    ctx.translate(offsetX - 10, offsetY + SHEET_HEIGHT * scale / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.fillText(`${Math.round(SHEET_HEIGHT)}mm`, 0, 0);
    ctx.restore();
  };

  const downloadLayout = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const link = document.createElement('a');
    link.download = `sheet-layout-${Date.now()}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  const downloadProductionFile = async () => {
    const SHEET_WIDTH = alignedCalculation.usableWidth;

    const DPI = 300;
    const MM_TO_INCH = 0.0393701;
    const pixelsPerMM = DPI * MM_TO_INCH;

    let maxY = 0;
    alignedCalculation.layoutGrid.forEach(row => {
      row.forEach(cell => {
        const cellBottom = cell.y + cell.height;
        if (cellBottom > maxY) maxY = cellBottom;
      });
    });

    const MARGIN = 20;
    const SHEET_HEIGHT = maxY + MARGIN;

    const canvasWidth = Math.round(SHEET_WIDTH * pixelsPerMM);
    const canvasHeight = Math.round(SHEET_HEIGHT * pixelsPerMM);

    const productionCanvas = document.createElement('canvas');
    productionCanvas.width = canvasWidth;
    productionCanvas.height = canvasHeight;
    const ctx = productionCanvas.getContext('2d');

    if (!ctx) return;

    if (loadedImage) {
      for (const row of alignedCalculation.layoutGrid) {
        for (const cell of row) {
          const x = cell.x * pixelsPerMM;
          const y = cell.y * pixelsPerMM;
          const width = cell.width * pixelsPerMM;
          const height = cell.height * pixelsPerMM;

          ctx.save();

          if (rotation === 90) {
            ctx.translate(x + width / 2, y + height / 2);
            ctx.rotate(Math.PI / 2);
            ctx.drawImage(loadedImage, -height / 2, -width / 2, height, width);
          } else {
            ctx.drawImage(loadedImage, x, y, width, height);
          }

          ctx.restore();
        }
      }
    } else {
      ctx.fillStyle = 'rgba(59, 130, 246, 0.3)';
      for (const row of calculation.layoutGrid) {
        for (const cell of row) {
          const x = cell.x * pixelsPerMM;
          const y = cell.y * pixelsPerMM;
          const width = cell.width * pixelsPerMM;
          const height = cell.height * pixelsPerMM;

          ctx.fillRect(x, y, width, height);
          ctx.strokeStyle = '#2563eb';
          ctx.lineWidth = 2;
          ctx.strokeRect(x, y, width, height);
        }
      }
    }

    const link = document.createElement('a');
    link.download = `production-layout-${SHEET_WIDTH}x${Math.round(SHEET_HEIGHT)}mm-300dpi-${Date.now()}.png`;
    link.href = productionCanvas.toDataURL('image/png');
    link.click();
  };

  return (
    <div>
      <div className="space-y-3 mb-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Eye className="w-5 h-5 text-gray-600" />
            <h3 className="text-lg font-semibold text-gray-900">
              Sheet Layout Preview
            </h3>
          </div>
          <div className="flex gap-2">
            <button
              onClick={downloadLayout}
              className="flex items-center gap-2 px-3 py-2 text-sm bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors"
            >
              <Download className="w-4 h-4" />
              Preview
            </button>
            {isAdmin && (
              <button
                onClick={downloadProductionFile}
                className="flex items-center gap-2 px-3 py-2 text-sm bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors"
              >
                <Download className="w-4 h-4" />
                Production File (300 DPI)
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 p-3 bg-gray-50 rounded-lg border border-gray-200">
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium text-gray-700">Zoom:</span>
            <button
              onClick={() => setZoomLevel(Math.max(0.5, zoomLevel - 0.25))}
              disabled={zoomLevel <= 0.5}
              className="p-1.5 rounded hover:bg-gray-200 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              <ZoomOut className="w-4 h-4 text-gray-700" />
            </button>
            <span className="text-sm text-gray-600 min-w-[3rem] text-center">
              {Math.round(zoomLevel * 100)}%
            </span>
            <button
              onClick={() => setZoomLevel(Math.min(3, zoomLevel + 0.25))}
              disabled={zoomLevel >= 3}
              className="p-1.5 rounded hover:bg-gray-200 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              <ZoomIn className="w-4 h-4 text-gray-700" />
            </button>
            <button
              onClick={() => setZoomLevel(1)}
              className="p-1.5 rounded hover:bg-gray-200 transition-colors"
            >
              <Maximize2 className="w-4 h-4 text-gray-700" />
            </button>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-sm font-medium text-gray-700">Background:</span>
            <button
              onClick={() => setBackgroundColor('transparent')}
              className={`px-2.5 py-1.5 text-xs rounded transition-colors border-2 ${
                backgroundColor === 'transparent'
                  ? 'border-blue-500 ring-2 ring-blue-200'
                  : 'border-gray-300 hover:border-gray-400'
              }`}
              style={{
                background: 'linear-gradient(45deg, #bfdbfe 25%, #d1d5db 25%, #d1d5db 50%, #bfdbfe 50%, #bfdbfe 75%, #d1d5db 75%, #d1d5db)',
                backgroundSize: '20px 20px'
              }}
            >
              <span className="text-gray-900">Transparent</span>
            </button>
            <button
              onClick={() => setBackgroundColor('white')}
              className={`px-2.5 py-1.5 text-xs rounded transition-colors bg-white text-gray-900 border-2 ${
                backgroundColor === 'white'
                  ? 'border-blue-500 ring-2 ring-blue-200'
                  : 'border-gray-300 hover:border-gray-400'
              }`}
            >
              White
            </button>
            <button
              onClick={() => setBackgroundColor('black')}
              className={`px-2.5 py-1.5 text-xs rounded transition-colors bg-black text-white border-2 ${
                backgroundColor === 'black'
                  ? 'border-blue-500 ring-2 ring-blue-200'
                  : 'border-gray-600 hover:border-gray-500'
              }`}
            >
              Black
            </button>
            <button
              onClick={() => setBackgroundColor('lightblue')}
              className={`px-2.5 py-1.5 text-xs rounded transition-colors bg-blue-200 text-blue-900 border-2 ${
                backgroundColor === 'lightblue'
                  ? 'border-blue-500 ring-2 ring-blue-300'
                  : 'border-blue-300 hover:border-blue-400'
              }`}
            >
              Blue
            </button>
            <button
              onClick={() => setBackgroundColor('grey')}
              className={`px-2.5 py-1.5 text-xs rounded transition-colors bg-gray-400 text-gray-900 border-2 ${
                backgroundColor === 'grey'
                  ? 'border-blue-500 ring-2 ring-blue-200'
                  : 'border-gray-500 hover:border-gray-600'
              }`}
            >
              Grey
            </button>
          </div>

          <div className="flex flex-col md:flex-row items-start md:items-center gap-4">
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium text-gray-700 whitespace-nowrap">Horizontal:</span>
              <button
                onClick={() => setHorizontalAlignment('left')}
                className={`p-2 rounded transition-colors border-2 ${
                  horizontalAlignment === 'left'
                    ? 'bg-blue-50 border-blue-500 text-blue-700'
                    : 'bg-white border-gray-300 text-gray-600 hover:border-gray-400'
                }`}
                title="Align Left"
              >
                <AlignLeft className="w-4 h-4" />
              </button>
              <button
                onClick={() => setHorizontalAlignment('center')}
                className={`p-2 rounded transition-colors border-2 ${
                  horizontalAlignment === 'center'
                    ? 'bg-blue-50 border-blue-500 text-blue-700'
                    : 'bg-white border-gray-300 text-gray-600 hover:border-gray-400'
                }`}
                title="Align Center"
              >
                <AlignCenter className="w-4 h-4" />
              </button>
              <button
                onClick={() => setHorizontalAlignment('right')}
                className={`p-2 rounded transition-colors border-2 ${
                  horizontalAlignment === 'right'
                    ? 'bg-blue-50 border-blue-500 text-blue-700'
                    : 'bg-white border-gray-300 text-gray-600 hover:border-gray-400'
                }`}
                title="Align Right"
              >
                <AlignRight className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-sm font-medium text-gray-700 whitespace-nowrap">Vertical:</span>
              <button
                onClick={() => setVerticalAlignment('top')}
                className={`p-2 rounded transition-colors border-2 ${
                  verticalAlignment === 'top'
                    ? 'bg-blue-50 border-blue-500 text-blue-700'
                    : 'bg-white border-gray-300 text-gray-600 hover:border-gray-400'
                }`}
                title="Align Top"
              >
                <AlignVerticalJustifyStart className="w-4 h-4" />
              </button>
              <button
                onClick={() => setVerticalAlignment('middle')}
                className={`p-2 rounded transition-colors border-2 ${
                  verticalAlignment === 'middle'
                    ? 'bg-blue-50 border-blue-500 text-blue-700'
                    : 'bg-white border-gray-300 text-gray-600 hover:border-gray-400'
                }`}
                title="Align Middle"
              >
                <AlignVerticalJustifyCenter className="w-4 h-4" />
              </button>
              <button
                onClick={() => setVerticalAlignment('bottom')}
                className={`p-2 rounded transition-colors border-2 ${
                  verticalAlignment === 'bottom'
                    ? 'bg-blue-50 border-blue-500 text-blue-700'
                    : 'bg-white border-gray-300 text-gray-600 hover:border-gray-400'
                }`}
                title="Align Bottom"
              >
                <AlignVerticalJustifyEnd className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="bg-gray-50 rounded-lg p-6 border border-gray-200">
        <div className="overflow-auto max-h-[600px] rounded border border-gray-300">
          <canvas
            ref={canvasRef}
            width={800}
            height={600}
            className="w-full h-auto bg-white"
          />
        </div>

        <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 gap-4 text-sm">
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 bg-blue-200 border border-blue-400 rounded"></div>
            <span className="text-gray-700">{loadedImage ? 'Artwork' : 'Transfer Area'}</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 bg-white border-2 border-black rounded"></div>
            <span className="text-gray-700">Sheet Edge</span>
          </div>
          <div className="text-gray-600">
            <span className="font-medium">Centered Layout</span>
          </div>
        </div>

        <div className="mt-4 p-4 bg-blue-50 rounded-lg border border-blue-200">
          <p className="text-sm text-blue-900">
            <strong>Layout Details:</strong> {calculation.transfersPerSheet} transfers arranged in a {calculation.transfersPerRow} × {calculation.transfersPerColumn} grid.
            {calculation.actualSheetHeight > 1000 && (
              <span className="block mt-1 text-blue-700 font-medium">
                Extended sheet height: {Math.round(calculation.actualSheetHeight)}mm (standard: 1000mm)
              </span>
            )}
            <span className="block mt-1">
              All logos are centered on the sheet with 8mm spacing between each transfer.
            </span>
          </p>
        </div>
      </div>
    </div>
  );
};

export default SheetLayoutPreview;
