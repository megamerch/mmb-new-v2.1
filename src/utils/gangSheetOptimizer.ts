export interface GangSheetItem {
  id: string;
  width: number;
  height: number;
  quantity: number;
  spacingTop: number;
  spacingRight: number;
  spacingBottom: number;
  spacingLeft: number;
  artworkUrl: string;
  fileName: string;
  locked?: boolean;
  rotation?: 0 | 90 | 180 | 270;
  alignment?: 'left' | 'center' | 'right';
}

export interface PlacedItem {
  itemId: string;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: 0 | 90 | 180 | 270;
  originalIndex: number;
  locked?: boolean;
}

export interface SheetLayout {
  placedItems: PlacedItem[];
  efficiency: number;
  usedArea: number;
  totalArea: number;
  wasteArea: number;
  sheetWidth: number;
  sheetHeight: number;
}

interface Rectangle {
  x: number;
  y: number;
  width: number;
  height: number;
  itemId: string;
  rotation: 0 | 90 | 180 | 270;
  originalIndex: number;
}

interface FreeSpace {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface PlacementScore {
  space: FreeSpace;
  score: number;
  x: number;
  y: number;
}

function checkOverlap(
  x1: number,
  y1: number,
  w1: number,
  h1: number,
  x2: number,
  y2: number,
  w2: number,
  h2: number
): boolean {
  return !(x1 + w1 <= x2 || x1 >= x2 + w2 || y1 + h1 <= y2 || y1 >= y2 + h2);
}

function findBestFitPosition(
  item: GangSheetItem,
  freeSpaces: FreeSpace[],
  placedRectangles: Rectangle[],
  sheetWidth: number,
  sheetHeight: number
): PlacementScore | null {
  const itemWithSpacing = {
    width: item.width + item.spacingLeft + item.spacingRight,
    height: item.height + item.spacingTop + item.spacingBottom,
  };

  let bestScore: PlacementScore | null = null;

  for (const space of freeSpaces) {
    if (space.width < itemWithSpacing.width || space.height < itemWithSpacing.height) {
      continue;
    }

    const alignment = item.alignment || 'left';
    let xPos = space.x;

    if (alignment === 'center') {
      xPos = space.x + (space.width - itemWithSpacing.width) / 2;
    } else if (alignment === 'right') {
      xPos = space.x + space.width - itemWithSpacing.width;
    }

    const overlaps = placedRectangles.some(rect => {
      return checkOverlap(
        xPos,
        space.y,
        itemWithSpacing.width,
        itemWithSpacing.height,
        rect.x - item.spacingLeft,
        rect.y - item.spacingTop,
        rect.width + item.spacingLeft + item.spacingRight,
        rect.height + item.spacingTop + item.spacingBottom
      );
    });

    if (overlaps) {
      continue;
    }

    const score =
      space.y * 1000 +
      (alignment === 'left' ? xPos : alignment === 'right' ? -xPos : 0) * 10 +
      (space.width - itemWithSpacing.width) +
      (space.height - itemWithSpacing.height);

    if (!bestScore || score < bestScore.score) {
      bestScore = {
        space,
        score,
        x: xPos,
        y: space.y,
      };
    }
  }

  return bestScore;
}

function splitFreeSpace(
  freeSpaces: FreeSpace[],
  usedSpace: { x: number; y: number; width: number; height: number }
): FreeSpace[] {
  const newSpaces: FreeSpace[] = [];

  for (const space of freeSpaces) {
    if (
      usedSpace.x >= space.x + space.width ||
      usedSpace.x + usedSpace.width <= space.x ||
      usedSpace.y >= space.y + space.height ||
      usedSpace.y + usedSpace.height <= space.y
    ) {
      newSpaces.push(space);
      continue;
    }

    if (usedSpace.x > space.x) {
      newSpaces.push({
        x: space.x,
        y: space.y,
        width: usedSpace.x - space.x,
        height: space.height,
      });
    }

    if (usedSpace.x + usedSpace.width < space.x + space.width) {
      newSpaces.push({
        x: usedSpace.x + usedSpace.width,
        y: space.y,
        width: space.x + space.width - (usedSpace.x + usedSpace.width),
        height: space.height,
      });
    }

    if (usedSpace.y > space.y) {
      newSpaces.push({
        x: space.x,
        y: space.y,
        width: space.width,
        height: usedSpace.y - space.y,
      });
    }

    if (usedSpace.y + usedSpace.height < space.y + space.height) {
      newSpaces.push({
        x: space.x,
        y: usedSpace.y + usedSpace.height,
        width: space.width,
        height: space.y + space.height - (usedSpace.y + usedSpace.height),
      });
    }
  }

  return newSpaces.filter(s => s.width > 0 && s.height > 0);
}

export function optimizeGangSheetLayout(
  items: GangSheetItem[],
  sheetWidth: number = 560,
  sheetHeight: number = 1000,
  previousLayout?: PlacedItem[]
): SheetLayout {
  if (items.length === 0) {
    return {
      placedItems: [],
      efficiency: 0,
      usedArea: 0,
      totalArea: sheetWidth * sheetHeight,
      wasteArea: sheetWidth * sheetHeight,
      sheetWidth,
      sheetHeight,
    };
  }

  const placedRectangles: Rectangle[] = [];
  let freeSpaces: FreeSpace[] = [{ x: 0, y: 0, width: sheetWidth, height: sheetHeight }];

  if (previousLayout) {
    items.forEach((item, index) => {
      if (item.locked) {
        const lockedItems = previousLayout.filter(p => p.originalIndex === index);
        lockedItems.forEach(lockedItem => {
          const itemWithSpacing = {
            width: item.width + item.spacingLeft + item.spacingRight,
            height: item.height + item.spacingTop + item.spacingBottom,
          };

          placedRectangles.push({
            x: lockedItem.x,
            y: lockedItem.y,
            width: item.width,
            height: item.height,
            itemId: lockedItem.itemId,
            rotation: item.rotation || 0,
            originalIndex: index,
          });

          freeSpaces = splitFreeSpace(freeSpaces, {
            x: lockedItem.x - item.spacingLeft,
            y: lockedItem.y - item.spacingTop,
            width: itemWithSpacing.width,
            height: itemWithSpacing.height,
          });
        });
      }
    });
  }

  const expandedItems: Array<{ item: GangSheetItem; index: number; copyNumber: number }> = [];
  items.forEach((item, index) => {
    if (!item.locked) {
      for (let i = 0; i < item.quantity; i++) {
        expandedItems.push({ item, index, copyNumber: i });
      }
    }
  });

  expandedItems.sort((a, b) => {
    const aHeight = a.item.height + a.item.spacingTop + a.item.spacingBottom;
    const bHeight = b.item.height + b.item.spacingTop + b.item.spacingBottom;
    return bHeight - aHeight;
  });

  for (const { item, index, copyNumber } of expandedItems) {
    const itemWithSpacing = {
      width: item.width + item.spacingLeft + item.spacingRight,
      height: item.height + item.spacingTop + item.spacingBottom,
    };

    const bestFit = findBestFitPosition(item, freeSpaces, placedRectangles, sheetWidth, sheetHeight);

    if (!bestFit) {
      console.warn(`Could not place item: ${item.fileName} (copy ${copyNumber + 1}) - no suitable space found`);
      continue;
    }

    const rect: Rectangle = {
      x: bestFit.x + item.spacingLeft,
      y: bestFit.y + item.spacingTop,
      width: item.width,
      height: item.height,
      itemId: `${item.fileName}-${index}-${copyNumber}`,
      rotation: item.rotation || 0,
      originalIndex: index,
    };

    placedRectangles.push(rect);

    freeSpaces = splitFreeSpace(freeSpaces, {
      x: bestFit.x,
      y: bestFit.y,
      width: itemWithSpacing.width,
      height: itemWithSpacing.height,
    });

    freeSpaces.sort((a, b) => {
      if (a.y !== b.y) return a.y - b.y;
      return a.x - b.x;
    });
  }

  const placedItems: PlacedItem[] = placedRectangles.map(rect => {
    const item = items[rect.originalIndex];
    return {
      itemId: rect.itemId,
      x: rect.x,
      y: rect.y,
      width: rect.width,
      height: rect.height,
      rotation: rect.rotation,
      originalIndex: rect.originalIndex,
      locked: item?.locked || false,
    };
  });

  const usedArea = placedRectangles.reduce((sum, rect) => {
    return sum + (rect.width * rect.height);
  }, 0);

  const totalArea = sheetWidth * sheetHeight;
  const efficiency = (usedArea / totalArea) * 100;
  const wasteArea = totalArea - usedArea;

  return {
    placedItems,
    efficiency,
    usedArea,
    totalArea,
    wasteArea,
    sheetWidth,
    sheetHeight,
  };
}

function createSeededRandom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 9301 + 49297) % 233280;
    return state / 233280;
  };
}

export function calculateGangSheetCost(
  layout: SheetLayout,
  costPerSheet: number = 6.55
): {
  materialCost: number;
  totalCost: number;
  costPerItem: number;
} {
  const sheetsNeeded = 1;
  const materialCost = sheetsNeeded * costPerSheet;
  const totalCost = materialCost;
  const costPerItem = layout.placedItems.length > 0 ? totalCost / layout.placedItems.length : 0;

  return {
    materialCost,
    totalCost,
    costPerItem,
  };
}

export function formatArea(areaInMm2: number): string {
  if (areaInMm2 < 1000) {
    return `${areaInMm2.toFixed(0)} mm²`;
  }
  const areaInCm2 = areaInMm2 / 100;
  if (areaInCm2 < 10000) {
    return `${areaInCm2.toFixed(1)} cm²`;
  }
  const areaInM2 = areaInCm2 / 10000;
  return `${areaInM2.toFixed(3)} m²`;
}

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-GB', {
    style: 'currency',
    currency: 'GBP',
  }).format(amount);
}
