import React, { useRef, useEffect, useState } from 'react';
import { Image as ImageIcon } from 'lucide-react';

interface CalculationThumbnailProps {
  calculationResult: {
    usableWidth: number;
    actualSheetHeight: number;
    layoutGrid: Array<Array<{
      x: number;
      y: number;
      width: number;
      height: number;
    }>>;
    transfersPerSheet: number;
  };
  artworkUrl?: string;
  width?: number;
  height?: number;
  className?: string;
}

const CalculationThumbnail: React.FC<CalculationThumbnailProps> = ({
  calculationResult,
  artworkUrl,
  width = 200,
  height = 150,
  className = '',
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [loadedImage, setLoadedImage] = useState<HTMLImageElement | null>(null);
  const [imageError, setImageError] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (artworkUrl) {
      setIsLoading(true);
      setImageError(false);
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        setLoadedImage(img);
        setIsLoading(false);
      };
      img.onerror = () => {
        console.error('Failed to load artwork image for thumbnail');
        setLoadedImage(null);
        setImageError(true);
        setIsLoading(false);
      };
      img.src = artworkUrl;
    } else {
      setLoadedImage(null);
      setIsLoading(false);
    }
  }, [artworkUrl]);

  useEffect(() => {
    if (isLoading) return;
    drawThumbnail();
  }, [calculationResult, loadedImage, isLoading, width, height]);

  const drawThumbnail = () => {
    const canvas = canvasRef.current;
    if (!canvas || !calculationResult?.layoutGrid) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const SHEET_WIDTH = calculationResult.usableWidth || 600;
    const SHEET_HEIGHT = calculationResult.actualSheetHeight || 1000;

    const padding = 8;
    const availableWidth = width - padding * 2;
    const availableHeight = height - padding * 2 - 20;

    const scale = Math.min(
      availableWidth / SHEET_WIDTH,
      availableHeight / SHEET_HEIGHT
    );

    const scaledWidth = SHEET_WIDTH * scale;
    const scaledHeight = SHEET_HEIGHT * scale;
    const offsetX = (width - scaledWidth) / 2;
    const offsetY = padding;

    // Keep transparent background - do not fill with white
    ctx.clearRect(0, 0, width, height);

    ctx.strokeStyle = '#d1d5db';
    ctx.lineWidth = 1;
    ctx.strokeRect(offsetX, offsetY, scaledWidth, scaledHeight);

    if (calculationResult.layoutGrid) {
      calculationResult.layoutGrid.forEach((row) => {
        row.forEach((cell) => {
          const x = offsetX + cell.x * scale;
          const y = offsetY + cell.y * scale;
          const cellWidth = cell.width * scale;
          const cellHeight = cell.height * scale;

          if (loadedImage) {
            try {
              ctx.drawImage(loadedImage, x, y, cellWidth, cellHeight);
            } catch {
              ctx.fillStyle = 'rgba(59, 130, 246, 0.2)';
              ctx.fillRect(x, y, cellWidth, cellHeight);
              ctx.strokeStyle = 'rgba(59, 130, 246, 0.6)';
              ctx.lineWidth = 0.5;
              ctx.strokeRect(x, y, cellWidth, cellHeight);
            }
          } else {
            ctx.fillStyle = 'rgba(59, 130, 246, 0.2)';
            ctx.fillRect(x, y, cellWidth, cellHeight);
            ctx.strokeStyle = 'rgba(59, 130, 246, 0.6)';
            ctx.lineWidth = 0.5;
            ctx.strokeRect(x, y, cellWidth, cellHeight);
          }
        });
      });
    }

    ctx.fillStyle = '#374151';
    ctx.font = 'bold 10px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(
      `${calculationResult.transfersPerSheet || 0} transfers`,
      width / 2,
      height - 6
    );
  };

  if (!calculationResult?.layoutGrid) {
    return (
      <div
        className={`flex items-center justify-center bg-gray-100 ${className}`}
        style={{ width, height }}
      >
        <ImageIcon className="w-8 h-8 text-gray-400" />
      </div>
    );
  }

  return (
    <canvas
      ref={canvasRef}
      width={width}
      height={height}
      className={`bg-gray-50 ${className}`}
      style={{ width, height }}
    />
  );
};

export default CalculationThumbnail;
