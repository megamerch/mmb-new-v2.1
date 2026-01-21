import React from 'react';
import { X, TrendingUp, DollarSign, Layers, Grid3x3, Package } from 'lucide-react';
import type { SheetLayout } from '../../utils/gangSheetOptimizer';
import { calculateGangSheetCost, formatArea, formatCurrency } from '../../utils/gangSheetOptimizer';

interface InfoPanelProps {
  isOpen: boolean;
  onClose: () => void;
  layout: SheetLayout | null;
  totalItems: number;
}

const InfoPanel: React.FC<InfoPanelProps> = ({ isOpen, onClose, layout, totalItems }) => {
  if (!layout) {
    return null;
  }

  const cost = calculateGangSheetCost(layout);

  const getEfficiencyColor = (efficiency: number): string => {
    if (efficiency >= 80) return 'text-green-600 bg-green-50';
    if (efficiency >= 60) return 'text-yellow-600 bg-yellow-50';
    return 'text-red-600 bg-red-50';
  };

  const getEfficiencyLabel = (efficiency: number): string => {
    if (efficiency >= 80) return 'Excellent';
    if (efficiency >= 60) return 'Good';
    return 'Fair';
  };

  return (
    <>
      {!isOpen && (
        <button
          onClick={() => window.dispatchEvent(new CustomEvent('toggleInfoPanel'))}
          className="fixed top-1/2 right-0 transform -translate-y-1/2 bg-blue-600 text-white p-3 rounded-l-lg shadow-lg hover:bg-blue-700 transition-colors z-40"
          style={{ writingMode: 'vertical-rl' }}
        >
          <span className="font-medium text-sm">Sheet Info</span>
        </button>
      )}

      <div
        className={`fixed top-0 right-0 h-full w-96 bg-white shadow-2xl transform transition-transform duration-300 ease-in-out z-50 ${
          isOpen ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        <div className="h-full flex flex-col">
          <div className="flex items-center justify-between p-4 border-b border-gray-200 bg-gray-50">
            <h2 className="text-lg font-bold text-gray-900">Gang Sheet Information</h2>
            <button
              onClick={onClose}
              className="text-gray-400 hover:text-gray-600 transition-colors"
            >
              <X className="h-6 w-6" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-6 space-y-6">
            <div className={`rounded-lg p-4 ${getEfficiencyColor(layout.efficiency)}`}>
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center">
                  <TrendingUp className="h-5 w-5 mr-2" />
                  <span className="font-medium">Sheet Efficiency</span>
                </div>
                <span className="text-xs font-semibold px-2 py-1 rounded bg-white">
                  {getEfficiencyLabel(layout.efficiency)}
                </span>
              </div>
              <div className="text-3xl font-bold">
                {layout.efficiency.toFixed(1)}%
              </div>
              <p className="text-sm mt-1 opacity-80">
                Space utilization of the sheet
              </p>
            </div>

            <div className="bg-blue-50 rounded-lg p-4">
              <div className="flex items-center mb-3">
                <DollarSign className="h-5 w-5 mr-2 text-blue-600" />
                <span className="font-medium text-blue-900">Cost Breakdown</span>
              </div>
              <div className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-blue-700">Material Cost:</span>
                  <span className="font-semibold text-blue-900">
                    {formatCurrency(cost.materialCost)}
                  </span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-blue-700">Cost per Item:</span>
                  <span className="font-semibold text-blue-900">
                    {formatCurrency(cost.costPerItem)}
                  </span>
                </div>
                <div className="border-t border-blue-200 pt-2 mt-2 flex justify-between">
                  <span className="font-medium text-blue-900">Total Cost:</span>
                  <span className="font-bold text-lg text-blue-900">
                    {formatCurrency(cost.totalCost)}
                  </span>
                </div>
              </div>
            </div>

            <div className="bg-gray-50 rounded-lg p-4">
              <div className="flex items-center mb-3">
                <Grid3x3 className="h-5 w-5 mr-2 text-gray-600" />
                <span className="font-medium text-gray-900">Sheet Dimensions</span>
              </div>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-600">Width:</span>
                  <span className="font-semibold text-gray-900">
                    {layout.sheetWidth} mm
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Height:</span>
                  <span className="font-semibold text-gray-900">
                    {layout.sheetHeight} mm
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Total Area:</span>
                  <span className="font-semibold text-gray-900">
                    {formatArea(layout.totalArea)}
                  </span>
                </div>
              </div>
            </div>

            <div className="bg-gray-50 rounded-lg p-4">
              <div className="flex items-center mb-3">
                <Layers className="h-5 w-5 mr-2 text-gray-600" />
                <span className="font-medium text-gray-900">Material Usage</span>
              </div>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-600">Used Area:</span>
                  <span className="font-semibold text-green-600">
                    {formatArea(layout.usedArea)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Waste Area:</span>
                  <span className="font-semibold text-red-600">
                    {formatArea(layout.wasteArea)}
                  </span>
                </div>
                <div className="mt-2 pt-2 border-t border-gray-200">
                  <div className="w-full bg-gray-200 rounded-full h-3 overflow-hidden">
                    <div
                      className="bg-green-500 h-full transition-all duration-300"
                      style={{ width: `${layout.efficiency}%` }}
                    />
                  </div>
                  <div className="flex justify-between mt-1 text-xs text-gray-500">
                    <span>0%</span>
                    <span>100%</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-gray-50 rounded-lg p-4">
              <div className="flex items-center mb-3">
                <Package className="h-5 w-5 mr-2 text-gray-600" />
                <span className="font-medium text-gray-900">Items Summary</span>
              </div>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-600">Total Items:</span>
                  <span className="font-semibold text-gray-900">
                    {totalItems}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Items Placed:</span>
                  <span className="font-semibold text-green-600">
                    {layout.placedItems.length}
                  </span>
                </div>
                {totalItems !== layout.placedItems.length && (
                  <div className="mt-2 p-2 bg-yellow-50 border border-yellow-200 rounded">
                    <p className="text-xs text-yellow-800">
                      {totalItems - layout.placedItems.length} item(s) could not fit on this sheet
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {isOpen && (
        <div
          className="fixed inset-0 bg-black bg-opacity-25 z-40"
          onClick={onClose}
        />
      )}
    </>
  );
};

export default InfoPanel;
