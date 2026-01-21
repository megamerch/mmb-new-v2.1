export interface SheetConfig {
  width: number;
  height: number;
  spacing: number;
  spacingHorizontal?: number;
  spacingVertical?: number;
  costPerSheet: number;
}

export interface TransferDimensions {
  width: number;
  height: number;
}

export interface CalculationResult {
  transfersPerRow: number;
  transfersPerColumn: number;
  transfersPerSheet: number;
  totalSheets: number;
  costPerTransfer: number;
  totalCost: number;
  usableWidth: number;
  usableHeight: number;
  actualSheetHeight: number;
  transferWithSpacingWidth: number;
  transferWithSpacingHeight: number;
  efficiency: number;
  layoutGrid: LayoutCell[][];
  offsetX: number;
  offsetY: number;
  costPerMm: number;
  materialUsedMm: number;
  pricingBreakdown: {
    firstSheetCost: number;
    additionalMaterialCost: number;
    totalCost: number;
  };
  alignment?: 'left' | 'center' | 'right';
}

export interface LayoutCell {
  row: number;
  col: number;
  x: number;
  y: number;
  width: number;
  height: number;
  type: 'transfer' | 'waste' | 'spacing';
}

const DEFAULT_SHEET_CONFIG: SheetConfig = {
  width: 560,
  height: 1000,
  spacing: 8,
  spacingHorizontal: 8,
  spacingVertical: 8,
  costPerSheet: 6.55,
};

export function calculateTransferLayout(
  transferDimensions: TransferDimensions,
  quantity: number = 1,
  config: Partial<SheetConfig> = {},
  fillSheet: boolean = false
): CalculationResult {
  const sheet = { ...DEFAULT_SHEET_CONFIG, ...config };

  const spacingH = sheet.spacingHorizontal ?? sheet.spacing;
  const spacingV = sheet.spacingVertical ?? sheet.spacing;

  const usableWidth = sheet.width;
  const transferWithSpacingWidth = transferDimensions.width + spacingH;
  const transferWithSpacingHeight = transferDimensions.height + spacingV;

  const transfersPerRow = Math.floor(usableWidth / transferWithSpacingWidth);

  if (transfersPerRow === 0) {
    throw new Error('Transfer width too large for sheet width');
  }

  let transfersPerColumn: number;
  let actualSheetHeight: number;
  let actualQuantity: number;

  if (fillSheet) {
    transfersPerColumn = Math.floor(sheet.height / transferWithSpacingHeight);
    if (transfersPerColumn === 0) {
      throw new Error('Transfer height too large for sheet height');
    }
    actualSheetHeight = sheet.height;
    actualQuantity = transfersPerRow * transfersPerColumn;
  } else {
    transfersPerColumn = Math.ceil(quantity / transfersPerRow);
    // Calculate material used: height of all transfers + spacing between them + 20mm extra
    // For n transfers, we need: (n * transfer_height) + ((n-1) * spacing) + 20mm
    const layoutHeight = (transfersPerColumn * transferDimensions.height) +
                        ((transfersPerColumn - 1) * spacingV) +
                        20;
    actualSheetHeight = layoutHeight;
    actualQuantity = quantity;

    console.log('📏 Material calculation:', {
      transfersPerColumn,
      transferHeight: transferDimensions.height,
      spacingV,
      calculation: `(${transfersPerColumn} × ${transferDimensions.height}) + (${transfersPerColumn - 1} × ${spacingV}) + 20 = ${layoutHeight}mm`,
      actualSheetHeight: layoutHeight
    });
  }

  const transfersPerSheet = transfersPerRow * transfersPerColumn;

  const costPerMm = sheet.costPerSheet / sheet.height;
  const materialUsedMm = actualSheetHeight;

  const totalCost = materialUsedMm * costPerMm;
  const totalSheets = Math.ceil(actualSheetHeight / sheet.height);

  const firstSheetCost = Math.min(sheet.costPerSheet, totalCost);
  const additionalMaterialCost = Math.max(0, totalCost - sheet.costPerSheet);

  const costPerTransfer = totalCost / actualQuantity;

  const totalLayoutWidth = transfersPerRow * transferWithSpacingWidth - spacingH;
  const totalLayoutHeight = transfersPerColumn * transferWithSpacingHeight - spacingV;

  const offsetX = 0;
  const offsetY = 0;

  const usedArea = (transferDimensions.width * transferDimensions.height * transfersPerSheet);
  const totalUsableArea = usableWidth * actualSheetHeight;
  const efficiency = (usedArea / totalUsableArea) * 100;

  const layoutGrid = generateLayoutGrid(
    transfersPerRow,
    transfersPerColumn,
    transferDimensions,
    sheet,
    offsetX,
    offsetY,
    spacingH,
    spacingV,
    actualQuantity
  );

  return {
    transfersPerRow,
    transfersPerColumn,
    transfersPerSheet,
    totalSheets,
    costPerTransfer,
    totalCost,
    usableWidth,
    usableHeight: actualSheetHeight,
    actualSheetHeight,
    transferWithSpacingWidth,
    transferWithSpacingHeight,
    efficiency,
    layoutGrid,
    offsetX,
    offsetY,
    costPerMm,
    materialUsedMm,
    pricingBreakdown: {
      firstSheetCost,
      additionalMaterialCost,
      totalCost,
    },
  };
}

function generateLayoutGrid(
  transfersPerRow: number,
  transfersPerColumn: number,
  transferDimensions: TransferDimensions,
  sheet: SheetConfig,
  offsetX: number,
  offsetY: number,
  spacingH: number,
  spacingV: number,
  totalQuantity: number
): LayoutCell[][] {
  const grid: LayoutCell[][] = [];
  let logosPlaced = 0;

  for (let row = 0; row < transfersPerColumn; row++) {
    const rowCells: LayoutCell[] = [];

    for (let col = 0; col < transfersPerRow; col++) {
      if (logosPlaced >= totalQuantity) break;

      const x = offsetX + col * (transferDimensions.width + spacingH);
      const y = offsetY + row * (transferDimensions.height + spacingV);

      rowCells.push({
        row,
        col,
        x,
        y,
        width: transferDimensions.width,
        height: transferDimensions.height,
        type: 'transfer',
      });

      logosPlaced++;
    }

    if (rowCells.length > 0) {
      grid.push(rowCells);
    }

    if (logosPlaced >= totalQuantity) break;
  }

  return grid;
}

export function applyAlignment(
  calculation: CalculationResult,
  horizontalAlignment: 'left' | 'center' | 'right',
  verticalAlignment: 'top' | 'middle' | 'bottom'
): CalculationResult {
  const usableWidth = calculation.usableWidth;
  const spacingH = calculation.transferWithSpacingWidth - calculation.layoutGrid[0]?.[0]?.width || 0;
  const spacingV = calculation.transferWithSpacingHeight - calculation.layoutGrid[0]?.[0]?.height || 0;

  const totalHeight = calculation.layoutGrid.length * calculation.layoutGrid[0][0].height +
    (calculation.layoutGrid.length - 1) * spacingV;

  let globalOffsetY = 0;
  if (verticalAlignment === 'middle') {
    globalOffsetY = (calculation.actualSheetHeight - totalHeight) / 2;
  } else if (verticalAlignment === 'bottom') {
    globalOffsetY = calculation.actualSheetHeight - totalHeight;
  }

  const layoutGrid = calculation.layoutGrid.map((row, rowIdx) => {
    const rowWidth = row.length * calculation.layoutGrid[0][0].width + (row.length - 1) * spacingH;

    let rowOffsetX = 0;
    if (horizontalAlignment === 'center') {
      rowOffsetX = (usableWidth - rowWidth) / 2;
    } else if (horizontalAlignment === 'right') {
      rowOffsetX = usableWidth - rowWidth;
    }

    return row.map((cell, idx) => ({
      ...cell,
      x: rowOffsetX + idx * (cell.width + spacingH),
      y: globalOffsetY + rowIdx * (cell.height + spacingV)
    }));
  });

  return {
    ...calculation,
    layoutGrid,
    alignment: horizontalAlignment
  };
}

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-GB', {
    style: 'currency',
    currency: 'GBP',
  }).format(amount);
}

export function formatDimensions(width: number, height: number): string {
  return `${width}mm × ${height}mm`;
}

export function validateDimensions(
  width: number,
  height: number,
  config: Partial<SheetConfig> = {}
): { valid: boolean; error?: string } {
  const sheet = { ...DEFAULT_SHEET_CONFIG, ...config };
  const usableWidth = sheet.width;

  if (width <= 0 || height <= 0) {
    return { valid: false, error: 'Dimensions must be greater than zero' };
  }

  if (width + sheet.spacing > usableWidth) {
    return {
      valid: false,
      error: `Width (${width}mm + ${sheet.spacing}mm spacing) exceeds usable sheet width (${usableWidth}mm)`,
    };
  }

  return { valid: true };
}

export function getOptimalOrientation(
  width: number,
  height: number,
  config: Partial<SheetConfig> = {}
): 'portrait' | 'landscape' | 'both' {
  const sheet = { ...DEFAULT_SHEET_CONFIG, ...config };

  try {
    const portraitCalc = calculateTransferLayout(
      { width, height },
      1,
      config,
      false
    );

    try {
      const landscapeCalc = calculateTransferLayout(
        { width: height, height: width },
        1,
        config,
        false
      );

      if (portraitCalc.transfersPerSheet > landscapeCalc.transfersPerSheet) {
        return 'portrait';
      } else if (landscapeCalc.transfersPerSheet > portraitCalc.transfersPerSheet) {
        return 'landscape';
      }

      return 'both';
    } catch {
      return 'portrait';
    }
  } catch {
    try {
      calculateTransferLayout(
        { width: height, height: width },
        1,
        config,
        false
      );
      return 'landscape';
    } catch {
      return 'portrait';
    }
  }
}
