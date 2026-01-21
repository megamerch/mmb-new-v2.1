import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';
import {
  Calculator,
  Search,
  Filter,
  Archive,
  Star,
  StarOff,
  Trash2,
  ShoppingCart,
  ArchiveRestore,
  Tag,
  Calendar,
  Grid3x3,
  List,
  Check,
  X,
  FolderOpen,
  Building2,
  ChevronDown,
  ChevronUp,
  Loader2,
  Eye,
  Layers,
  Edit,
} from 'lucide-react';
import CalculationThumbnail from '../components/Calculator/CalculationThumbnail';
import SheetLayoutPreview from '../components/Calculator/SheetLayoutPreview';

interface SavedCalculation {
  id: string;
  user_id: string;
  name: string;
  calculation_type: 'transfer' | 'gang_sheet';
  company_name?: string;
  artwork_url?: string;
  artwork_storage_path?: string;
  thumbnail_url?: string;
  file_size?: number;
  file_type?: string;
  final_width: number;
  final_height: number;
  number_of_logos: number;
  spacing_horizontal: number;
  spacing_vertical: number;
  rotation: 0 | 90;
  calculation_result: any;
  gang_sheet_layout_data?: any;
  gang_sheet_width?: number;
  gang_sheet_height?: number;
  gang_sheet_total_items?: number;
  gang_sheet_efficiency?: number;
  production_file_url?: string;
  tags?: string[];
  is_favorite: boolean;
  is_archived: boolean;
  archived_at?: string;
  is_draft: boolean;
  last_auto_saved_at?: string;
  created_at: string;
  updated_at?: string;
}

type ViewMode = 'grid' | 'list';
type SortOption = 'date_desc' | 'date_asc' | 'name_asc' | 'name_desc' | 'company_asc';

const SavedCalculations: React.FC = () => {
  const { user, profile } = useAuth();
  const navigate = useNavigate();

  const [calculations, setCalculations] = useState<SavedCalculation[]>([]);
  const [filteredCalculations, setFilteredCalculations] = useState<SavedCalculation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [searchQuery, setSearchQuery] = useState('');
  const [showArchived, setShowArchived] = useState(false);
  const [showFavoritesOnly, setShowFavoritesOnly] = useState(false);
  const [selectedCompanies, setSelectedCompanies] = useState<string[]>([]);
  const [calculationTypeFilter, setCalculationTypeFilter] = useState<'all' | 'transfer' | 'gang_sheet'>('all');
  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const [sortBy, setSortBy] = useState<SortOption>('date_desc');
  const [showFilters, setShowFilters] = useState(true);

  const [selectedItems, setSelectedItems] = useState<Set<string>>(new Set());
  const [bulkActionMode, setBulkActionMode] = useState(false);

  const [availableCompanies, setAvailableCompanies] = useState<string[]>([]);

  useEffect(() => {
    console.log('🔄 SavedCalculations useEffect triggered, user:', user?.id);
    if (user) {
      fetchCalculations();
    } else {
      console.log('⚠️ No user available in useEffect');
      setLoading(false);
    }
  }, [user, showArchived]);

  useEffect(() => {
    applyFiltersAndSort();
  }, [calculations, searchQuery, showArchived, showFavoritesOnly, selectedCompanies, calculationTypeFilter, sortBy]);

  const fetchCalculations = async () => {
    if (!user) {
      console.log('❌ No user found in fetchCalculations');
      setLoading(false);
      return;
    }

    console.log('📥 Fetching calculations for user:', user.id);
    setLoading(true);
    try {
      let query = supabase
        .from('saved_calculations')
        .select('*')
        .eq('user_id', user.id)
        .eq('is_draft', false);

      if (!showArchived) {
        query = query.eq('is_archived', false);
      }

      console.log('🔍 Executing query...');
      const { data, error: fetchError } = await query.order('created_at', { ascending: false });

      if (fetchError) {
        console.error('❌ Query error:', fetchError);
        throw fetchError;
      }

      console.log('✅ Calculations fetched:', data?.length || 0);
      setCalculations(data || []);

      const companies = Array.from(
        new Set(
          (data || [])
            .map((calc) => calc.company_name)
            .filter((name): name is string => !!name)
        )
      ).sort();
      setAvailableCompanies(companies);
    } catch (err) {
      console.error('❌ Error fetching calculations:', err);
      setError('Failed to load saved calculations');
    } finally {
      console.log('✅ Fetch complete, setting loading to false');
      setLoading(false);
    }
  };

  const applyFiltersAndSort = () => {
    let filtered = [...calculations];

    if (calculationTypeFilter !== 'all') {
      filtered = filtered.filter((calc) => calc.calculation_type === calculationTypeFilter);
    }

    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(
        (calc) =>
          calc.name.toLowerCase().includes(query) ||
          calc.company_name?.toLowerCase().includes(query) ||
          calc.tags?.some((tag) => tag.toLowerCase().includes(query))
      );
    }

    if (showFavoritesOnly) {
      filtered = filtered.filter((calc) => calc.is_favorite);
    }

    if (selectedCompanies.length > 0) {
      filtered = filtered.filter((calc) =>
        calc.company_name ? selectedCompanies.includes(calc.company_name) : false
      );
    }

    switch (sortBy) {
      case 'date_desc':
        filtered.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
        break;
      case 'date_asc':
        filtered.sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
        break;
      case 'name_asc':
        filtered.sort((a, b) => a.name.localeCompare(b.name));
        break;
      case 'name_desc':
        filtered.sort((a, b) => b.name.localeCompare(a.name));
        break;
      case 'company_asc':
        filtered.sort((a, b) =>
          (a.company_name || '').localeCompare(b.company_name || '')
        );
        break;
    }

    setFilteredCalculations(filtered);
  };

  const toggleFavorite = async (id: string) => {
    try {
      const { data, error } = await supabase.rpc('toggle_calculation_favorite', {
        calculation_id: id,
      });

      if (error) throw error;

      setCalculations((prev) =>
        prev.map((calc) =>
          calc.id === id ? { ...calc, is_favorite: data } : calc
        )
      );

      setSuccess('Favorite updated');
      setTimeout(() => setSuccess(''), 2000);
    } catch (err) {
      console.error('Error toggling favorite:', err);
      setError('Failed to update favorite status');
      setTimeout(() => setError(''), 3000);
    }
  };

  const archiveCalculation = async (id: string) => {
    if (!confirm('Archive this calculation? You can restore it later.')) return;

    try {
      const { error } = await supabase.rpc('archive_calculation', {
        calculation_id: id,
      });

      if (error) throw error;

      setSuccess('Calculation archived');
      setTimeout(() => setSuccess(''), 2000);
      fetchCalculations();
    } catch (err) {
      console.error('Error archiving calculation:', err);
      setError('Failed to archive calculation');
      setTimeout(() => setError(''), 3000);
    }
  };

  const unarchiveCalculation = async (id: string) => {
    try {
      const { error } = await supabase.rpc('unarchive_calculation', {
        calculation_id: id,
      });

      if (error) throw error;

      setSuccess('Calculation restored');
      setTimeout(() => setSuccess(''), 2000);
      fetchCalculations();
    } catch (err) {
      console.error('Error unarchiving calculation:', err);
      setError('Failed to restore calculation');
      setTimeout(() => setError(''), 3000);
    }
  };

  const deleteCalculation = async (id: string) => {
    if (!confirm('Permanently delete this calculation? This cannot be undone.')) return;

    try {
      const { error } = await supabase
        .from('saved_calculations')
        .delete()
        .eq('id', id);

      if (error) throw error;

      setSuccess('Calculation deleted');
      setTimeout(() => setSuccess(''), 2000);
      fetchCalculations();
    } catch (err) {
      console.error('Error deleting calculation:', err);
      setError('Failed to delete calculation');
      setTimeout(() => setError(''), 3000);
    }
  };

  const loadToCalculator = (calc: SavedCalculation) => {
    navigate('/calculator', {
      state: {
        loadedCalculation: {
          finalWidth: calc.final_width.toString(),
          finalHeight: calc.final_height.toString(),
          numberOfLogos: calc.number_of_logos.toString(),
          spacingHorizontal: calc.spacing_horizontal.toString(),
          spacingVertical: calc.spacing_vertical.toString(),
          rotation: calc.rotation,
          calculation: calc.calculation_result,
          sheetName: calc.name,
          companyName: calc.company_name,
          artworkUrl: calc.artwork_url,
          artworkStoragePath: calc.artwork_storage_path,
          fileSize: calc.file_size,
          fileType: calc.file_type,
        },
      },
    });
  };

  const loadToGangSheetBuilder = async (calc: SavedCalculation) => {
    try {
      const { data: items, error: itemsError } = await supabase
        .from('gang_sheet_items')
        .select('*')
        .eq('calculation_id', calc.id)
        .order('sort_order', { ascending: true });

      if (itemsError) {
        console.error('Error loading gang sheet items:', itemsError);
        setError('Failed to load gang sheet items');
        return;
      }

      navigate('/gang-sheet-builder', {
        state: {
          loadedGangSheet: {
            id: calc.id,
            name: calc.name,
            company_name: calc.company_name,
            layout_data: calc.gang_sheet_layout_data || calc.calculation_result,
            items: items || [],
          },
        },
      });
    } catch (err) {
      console.error('Exception loading gang sheet:', err);
      setError('Failed to load gang sheet');
    }
  };

  const addToOrder = async (calc: SavedCalculation) => {
    if (calc.calculation_type === 'gang_sheet') {
      try {
        const { data: items, error: itemsError } = await supabase
          .from('gang_sheet_items')
          .select('*')
          .eq('calculation_id', calc.id)
          .order('sort_order', { ascending: true });

        if (itemsError) {
          console.error('Error loading gang sheet items:', itemsError);
          setError('Failed to load gang sheet items');
          return;
        }

        const files = (items || []).map(item => ({
          id: item.id,
          artworkFile: null,
          artworkFileName: item.artwork_file_name,
          artworkFileUrl: item.artwork_file_url,
          artworkPreview: item.artwork_file_url,
          artworkStoragePath: item.artwork_storage_path,
          sourceFileName: item.source_file_name,
          sourceFileUrl: item.source_file_url,
          sourceStoragePath: item.source_storage_path,
          artworkWidth: item.artwork_width,
          artworkHeight: item.artwork_height,
          quantity: item.quantity,
          spacingTop: item.spacing_top,
          spacingRight: item.spacing_right,
          spacingBottom: item.spacing_bottom,
          spacingLeft: item.spacing_left,
          rotation: item.rotation || 0,
          locked: item.locked || false,
          alignment: item.alignment || 'left',
        }));

        navigate('/orders/new', {
          state: {
            gangSheetData: {
              name: calc.name,
              layout: calc.gang_sheet_layout_data || calc.calculation_result,
              files: files,
              sheetWidth: calc.gang_sheet_width,
              sheetHeight: calc.gang_sheet_height,
              thumbnailUrl: calc.thumbnail_url,
              companyName: calc.company_name,
            },
          },
        });
      } catch (err) {
        console.error('Exception adding gang sheet to order:', err);
        setError('Failed to add gang sheet to order');
      }
    } else {
      const calculation = calc.calculation_result;

      navigate('/orders/new', {
        state: {
          calculationData: {
            width: calc.final_width,
            height: calc.final_height,
            quantity: calc.number_of_logos,
            transfersPerSheet: calculation.transfersPerSheet,
            totalSheets: calculation.totalSheets,
            costPerTransfer: calculation.costPerTransfer,
            totalCost: calculation.totalCost,
            artworkFilename: calc.name,
            materialUsedMm: calculation.materialUsedMm,
            sheetName: calc.name,
            artworkPreview: calc.artwork_url,
            companyName: calc.company_name,
          },
        },
      });
    }
  };

  const toggleCompanyFilter = (company: string) => {
    setSelectedCompanies((prev) =>
      prev.includes(company)
        ? prev.filter((c) => c !== company)
        : [...prev, company]
    );
  };

  const clearFilters = () => {
    setSearchQuery('');
    setShowFavoritesOnly(false);
    setSelectedCompanies([]);
    setCalculationTypeFilter('all');
  };

  const toggleSelectItem = (id: string) => {
    setSelectedItems((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(id)) {
        newSet.delete(id);
      } else {
        newSet.add(id);
      }
      return newSet;
    });
  };

  const selectAll = () => {
    setSelectedItems(new Set(filteredCalculations.map((calc) => calc.id)));
  };

  const deselectAll = () => {
    setSelectedItems(new Set());
  };

  const bulkArchive = async () => {
    if (selectedItems.size === 0) return;
    if (!confirm(`Archive ${selectedItems.size} calculation(s)?`)) return;

    try {
      const promises = Array.from(selectedItems).map((id) =>
        supabase.rpc('archive_calculation', { calculation_id: id })
      );

      await Promise.all(promises);

      setSuccess(`Archived ${selectedItems.size} calculation(s)`);
      setTimeout(() => setSuccess(''), 2000);
      setSelectedItems(new Set());
      setBulkActionMode(false);
      fetchCalculations();
    } catch (err) {
      console.error('Error bulk archiving:', err);
      setError('Failed to archive calculations');
      setTimeout(() => setError(''), 3000);
    }
  };

  const bulkDelete = async () => {
    if (selectedItems.size === 0) return;
    if (!confirm(`Permanently delete ${selectedItems.size} calculation(s)? This cannot be undone.`)) return;

    try {
      const { error } = await supabase
        .from('saved_calculations')
        .delete()
        .in('id', Array.from(selectedItems));

      if (error) throw error;

      setSuccess(`Deleted ${selectedItems.size} calculation(s)`);
      setTimeout(() => setSuccess(''), 2000);
      setSelectedItems(new Set());
      setBulkActionMode(false);
      fetchCalculations();
    } catch (err) {
      console.error('Error bulk deleting:', err);
      setError('Failed to delete calculations');
      setTimeout(() => setError(''), 3000);
    }
  };

  const activeFiltersCount =
    (searchQuery ? 1 : 0) +
    (showFavoritesOnly ? 1 : 0) +
    (calculationTypeFilter !== 'all' ? 1 : 0) +
    selectedCompanies.length;

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-blue-100 rounded-lg">
              <FolderOpen className="w-6 h-6 text-blue-600" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Saved Calculations</h1>
              <p className="text-sm text-gray-600">
                Manage and organize your saved transfer calculations
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => navigate('/calculator')}
              className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
            >
              <Calculator className="w-4 h-4" />
              <span>New Calculation</span>
            </button>
          </div>
        </div>

        {error && (
          <div className="mb-4 bg-red-50 border border-red-200 rounded-lg p-4 flex items-center gap-2">
            <X className="w-5 h-5 text-red-600" />
            <p className="text-sm text-red-800">{error}</p>
          </div>
        )}

        {success && (
          <div className="mb-4 bg-green-50 border border-green-200 rounded-lg p-4 flex items-center gap-2">
            <Check className="w-5 h-5 text-green-600" />
            <p className="text-sm text-green-800">{success}</p>
          </div>
        )}

        <div className="flex flex-col lg:flex-row gap-6">
          <div className={`${showFilters ? 'lg:w-64' : 'w-auto'} flex-shrink-0`}>
            <div className="bg-gray-50 rounded-lg border border-gray-200 p-4">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-semibold text-gray-900 flex items-center gap-2">
                  <Filter className="w-4 h-4" />
                  Filters
                  {activeFiltersCount > 0 && (
                    <span className="px-2 py-0.5 bg-blue-600 text-white text-xs rounded-full">
                      {activeFiltersCount}
                    </span>
                  )}
                </h3>
                <button
                  onClick={() => setShowFilters(!showFilters)}
                  className="lg:hidden p-1 hover:bg-gray-200 rounded"
                >
                  {showFilters ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                </button>
              </div>

              {showFilters && (
                <div className="space-y-4">
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search calculations..."
                      className="w-full pl-10 pr-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={showFavoritesOnly}
                        onChange={(e) => setShowFavoritesOnly(e.target.checked)}
                        className="w-4 h-4 text-blue-600 rounded focus:ring-blue-500"
                      />
                      <Star className="w-4 h-4 text-yellow-500" />
                      <span className="text-sm text-gray-700">Favorites Only</span>
                    </label>

                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={showArchived}
                        onChange={(e) => setShowArchived(e.target.checked)}
                        className="w-4 h-4 text-blue-600 rounded focus:ring-blue-500"
                      />
                      <Archive className="w-4 h-4 text-gray-500" />
                      <span className="text-sm text-gray-700">Show Archived</span>
                    </label>
                  </div>

                  <div>
                    <h4 className="text-sm font-medium text-gray-700 mb-2">Type</h4>
                    <div className="space-y-2">
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="radio"
                          checked={calculationTypeFilter === 'all'}
                          onChange={() => setCalculationTypeFilter('all')}
                          className="w-4 h-4 text-blue-600 focus:ring-blue-500"
                        />
                        <span className="text-sm text-gray-700">All</span>
                      </label>
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="radio"
                          checked={calculationTypeFilter === 'transfer'}
                          onChange={() => setCalculationTypeFilter('transfer')}
                          className="w-4 h-4 text-blue-600 focus:ring-blue-500"
                        />
                        <Calculator className="w-4 h-4 text-blue-600" />
                        <span className="text-sm text-gray-700">Transfer Calculations</span>
                      </label>
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="radio"
                          checked={calculationTypeFilter === 'gang_sheet'}
                          onChange={() => setCalculationTypeFilter('gang_sheet')}
                          className="w-4 h-4 text-blue-600 focus:ring-blue-500"
                        />
                        <Layers className="w-4 h-4 text-green-600" />
                        <span className="text-sm text-gray-700">Gang Sheets</span>
                      </label>
                    </div>
                  </div>

                  {availableCompanies.length > 0 && (
                    <div>
                      <h4 className="text-sm font-medium text-gray-700 mb-2 flex items-center gap-1">
                        <Building2 className="w-4 h-4" />
                        Company
                      </h4>
                      <div className="space-y-2 max-h-40 overflow-y-auto">
                        {availableCompanies.map((company) => (
                          <label key={company} className="flex items-center gap-2 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={selectedCompanies.includes(company)}
                              onChange={() => toggleCompanyFilter(company)}
                              className="w-4 h-4 text-blue-600 rounded focus:ring-blue-500"
                            />
                            <span className="text-sm text-gray-700 truncate">{company}</span>
                          </label>
                        ))}
                      </div>
                    </div>
                  )}

                  {activeFiltersCount > 0 && (
                    <button
                      onClick={clearFilters}
                      className="w-full px-3 py-2 text-sm text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                    >
                      Clear All Filters
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <span className="text-sm text-gray-600">
                  {filteredCalculations.length} calculation{filteredCalculations.length !== 1 ? 's' : ''}
                </span>

                {bulkActionMode && (
                  <div className="flex items-center gap-2 ml-4">
                    <button
                      onClick={selectAll}
                      className="text-sm text-blue-600 hover:text-blue-700"
                    >
                      Select All
                    </button>
                    <button
                      onClick={deselectAll}
                      className="text-sm text-gray-600 hover:text-gray-700"
                    >
                      Deselect All
                    </button>
                    {selectedItems.size > 0 && (
                      <span className="text-sm text-gray-600">
                        ({selectedItems.size} selected)
                      </span>
                    )}
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => setBulkActionMode(!bulkActionMode)}
                  className={`p-2 rounded-lg transition-colors ${
                    bulkActionMode
                      ? 'bg-blue-100 text-blue-600'
                      : 'text-gray-600 hover:bg-gray-100'
                  }`}
                  title="Bulk Actions"
                >
                  <Check className="w-5 h-5" />
                </button>

                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as SortOption)}
                  className="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                >
                  <option value="date_desc">Newest First</option>
                  <option value="date_asc">Oldest First</option>
                  <option value="name_asc">Name A-Z</option>
                  <option value="name_desc">Name Z-A</option>
                  <option value="company_asc">Company A-Z</option>
                </select>

                <button
                  onClick={() => setViewMode('grid')}
                  className={`p-2 rounded-lg transition-colors ${
                    viewMode === 'grid'
                      ? 'bg-blue-100 text-blue-600'
                      : 'text-gray-600 hover:bg-gray-100'
                  }`}
                >
                  <Grid3x3 className="w-5 h-5" />
                </button>

                <button
                  onClick={() => setViewMode('list')}
                  className={`p-2 rounded-lg transition-colors ${
                    viewMode === 'list'
                      ? 'bg-blue-100 text-blue-600'
                      : 'text-gray-600 hover:bg-gray-100'
                  }`}
                >
                  <List className="w-5 h-5" />
                </button>
              </div>
            </div>

            {bulkActionMode && selectedItems.size > 0 && (
              <div className="mb-4 bg-blue-50 border border-blue-200 rounded-lg p-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-blue-900">
                    {selectedItems.size} item{selectedItems.size !== 1 ? 's' : ''} selected
                  </span>
                  <div className="flex items-center gap-2">
                    {!showArchived && (
                      <button
                        onClick={bulkArchive}
                        className="flex items-center gap-1 px-3 py-1.5 bg-orange-600 text-white rounded hover:bg-orange-700 text-sm"
                      >
                        <Archive className="w-4 h-4" />
                        Archive
                      </button>
                    )}
                    <button
                      onClick={bulkDelete}
                      className="flex items-center gap-1 px-3 py-1.5 bg-red-600 text-white rounded hover:bg-red-700 text-sm"
                    >
                      <Trash2 className="w-4 h-4" />
                      Delete
                    </button>
                  </div>
                </div>
              </div>
            )}

            {loading ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="w-8 h-8 text-blue-600 animate-spin" />
              </div>
            ) : filteredCalculations.length === 0 ? (
              <div className="text-center py-12">
                <Calculator className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                <p className="text-gray-600">
                  {calculations.length === 0
                    ? 'No saved calculations yet'
                    : 'No calculations match your filters'}
                </p>
                <button
                  onClick={() => navigate('/calculator')}
                  className="mt-4 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
                >
                  Create Your First Calculation
                </button>
              </div>
            ) : (
              <div
                className={
                  viewMode === 'grid'
                    ? 'grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4'
                    : 'space-y-3'
                }
              >
                {filteredCalculations.map((calc) => (
                  <CalculationCard
                    key={calc.id}
                    calculation={calc}
                    viewMode={viewMode}
                    isSelected={selectedItems.has(calc.id)}
                    bulkActionMode={bulkActionMode}
                    onToggleSelect={() => toggleSelectItem(calc.id)}
                    onToggleFavorite={() => toggleFavorite(calc.id)}
                    onArchive={() => archiveCalculation(calc.id)}
                    onUnarchive={() => unarchiveCalculation(calc.id)}
                    onDelete={() => deleteCalculation(calc.id)}
                    onLoadToCalculator={() => loadToCalculator(calc)}
                    onLoadToGangSheetBuilder={() => loadToGangSheetBuilder(calc)}
                    onAddToOrder={() => addToOrder(calc)}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

interface CalculationCardProps {
  calculation: SavedCalculation;
  viewMode: ViewMode;
  isSelected: boolean;
  bulkActionMode: boolean;
  onToggleSelect: () => void;
  onToggleFavorite: () => void;
  onArchive: () => void;
  onUnarchive: () => void;
  onDelete: () => void;
  onLoadToCalculator: () => void;
  onLoadToGangSheetBuilder: () => void;
  onAddToOrder: () => void;
}

const CalculationCard: React.FC<CalculationCardProps> = ({
  calculation,
  viewMode,
  isSelected,
  bulkActionMode,
  onToggleSelect,
  onToggleFavorite,
  onArchive,
  onUnarchive,
  onDelete,
  onLoadToCalculator,
  onLoadToGangSheetBuilder,
  onAddToOrder,
}) => {
  const [showPreviewModal, setShowPreviewModal] = useState(false);

  const cardClasses = calculation.is_archived
    ? 'opacity-60 bg-gray-50'
    : 'bg-white hover:shadow-md';

  const isGangSheet = calculation.calculation_type === 'gang_sheet';

  if (viewMode === 'list') {
    return (
      <div
        className={`${cardClasses} border border-gray-200 rounded-lg p-4 transition-all ${
          isSelected ? 'ring-2 ring-blue-500' : ''
        }`}
      >
        <div className="flex items-center gap-4">
          {bulkActionMode && (
            <input
              type="checkbox"
              checked={isSelected}
              onChange={onToggleSelect}
              className="w-5 h-5 text-blue-600 rounded focus:ring-blue-500"
            />
          )}

          <button
            onClick={() => setShowPreviewModal(true)}
            className="w-20 h-16 flex-shrink-0 border border-gray-300 rounded overflow-hidden hover:border-green-500 hover:ring-2 hover:ring-green-200 transition-all cursor-pointer relative group"
            title="Click to view full sheet layout"
          >
            {isGangSheet && calculation.thumbnail_url ? (
              <img
                src={calculation.thumbnail_url}
                alt={calculation.name}
                className="w-full h-full object-cover"
              />
            ) : (
              <CalculationThumbnail
                calculationResult={calculation.calculation_result}
                artworkUrl={calculation.artwork_url}
                width={80}
                height={64}
              />
            )}
            <div className="absolute inset-0 bg-green-600 bg-opacity-0 group-hover:bg-opacity-20 flex items-center justify-center transition-all">
              <Eye className="w-4 h-4 text-white opacity-0 group-hover:opacity-100 transition-all" />
            </div>
          </button>

          <div className="flex-1 min-w-0">
            <div className="flex items-start gap-2">
              <h3 className="font-semibold text-gray-900 truncate">{calculation.name}</h3>
              {isGangSheet ? (
                <span className="px-2 py-0.5 bg-green-100 text-green-700 text-xs rounded-full flex-shrink-0 flex items-center gap-1">
                  <Layers className="w-3 h-3" />
                  Gang Sheet
                </span>
              ) : (
                <span className="px-2 py-0.5 bg-blue-100 text-blue-700 text-xs rounded-full flex-shrink-0 flex items-center gap-1">
                  <Calculator className="w-3 h-3" />
                  Transfer
                </span>
              )}
              {calculation.is_favorite && (
                <Star className="w-4 h-4 text-yellow-500 fill-yellow-500 flex-shrink-0" />
              )}
              {calculation.is_archived && (
                <span className="px-2 py-0.5 bg-gray-200 text-gray-700 text-xs rounded-full flex-shrink-0">
                  Archived
                </span>
              )}
            </div>
            {calculation.company_name && (
              <div className="flex items-center gap-1 mt-1">
                <Building2 className="w-3 h-3 text-gray-500" />
                <span className="text-sm text-gray-600">{calculation.company_name}</span>
              </div>
            )}
            <div className="flex items-center gap-4 mt-2 text-xs text-gray-500">
              {isGangSheet ? (
                <>
                  <span>{calculation.gang_sheet_width}mm × {calculation.gang_sheet_height}mm</span>
                  <span>{calculation.gang_sheet_total_items} items</span>
                  <span>{calculation.gang_sheet_efficiency?.toFixed(1)}% efficiency</span>
                </>
              ) : (
                <>
                  <span>{calculation.final_width}mm × {calculation.final_height}mm</span>
                  <span>{calculation.number_of_logos} logos</span>
                </>
              )}
              <span>{new Date(calculation.created_at).toLocaleDateString()}</span>
            </div>
          </div>

          <div className="flex items-center gap-1 flex-shrink-0">
            <button
              onClick={onToggleFavorite}
              className="p-2 text-gray-600 hover:bg-gray-100 rounded transition-colors"
              title={calculation.is_favorite ? 'Remove from favorites' : 'Add to favorites'}
            >
              {calculation.is_favorite ? (
                <StarOff className="w-4 h-4" />
              ) : (
                <Star className="w-4 h-4" />
              )}
            </button>

            <button
              onClick={onAddToOrder}
              className="p-2 text-blue-600 hover:bg-blue-50 rounded transition-colors"
              title="Add to Order"
            >
              <ShoppingCart className="w-4 h-4" />
            </button>

            {isGangSheet ? (
              <button
                onClick={onLoadToGangSheetBuilder}
                className="p-2 text-green-600 hover:bg-green-50 rounded transition-colors"
                title="Edit in Gang Sheet Builder"
              >
                <Edit className="w-4 h-4" />
              </button>
            ) : (
              <button
                onClick={onLoadToCalculator}
                className="p-2 text-green-600 hover:bg-green-50 rounded transition-colors"
                title="Load to Calculator"
              >
                <Calculator className="w-4 h-4" />
              </button>
            )}

            {calculation.is_archived ? (
              <button
                onClick={onUnarchive}
                className="p-2 text-orange-600 hover:bg-orange-50 rounded transition-colors"
                title="Restore"
              >
                <ArchiveRestore className="w-4 h-4" />
              </button>
            ) : (
              <button
                onClick={onArchive}
                className="p-2 text-orange-600 hover:bg-orange-50 rounded transition-colors"
                title="Archive"
              >
                <Archive className="w-4 h-4" />
              </button>
            )}

            <button
              onClick={onDelete}
              className="p-2 text-red-600 hover:bg-red-50 rounded transition-colors"
              title="Delete"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>

        {showPreviewModal && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-lg shadow-xl max-w-5xl w-full max-h-[90vh] overflow-hidden">
              <div className="flex items-center justify-between p-4 border-b border-gray-200">
                <div>
                  <h2 className="text-lg font-semibold text-gray-900">{calculation.name}</h2>
                  {calculation.company_name && (
                    <p className="text-sm text-gray-600">{calculation.company_name}</p>
                  )}
                </div>
                <button
                  onClick={() => setShowPreviewModal(false)}
                  className="p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="p-6 overflow-y-auto max-h-[calc(90vh-80px)]">
                <SheetLayoutPreview
                  calculation={calculation.calculation_result}
                  artworkImage={calculation.artwork_url}
                  rotation={calculation.rotation}
                />
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      className={`${cardClasses} border border-gray-200 rounded-lg overflow-hidden transition-all ${
        isSelected ? 'ring-2 ring-blue-500' : ''
      }`}
    >
      {bulkActionMode && (
        <div className="p-3 bg-gray-50 border-b border-gray-200">
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={isSelected}
              onChange={onToggleSelect}
              className="w-5 h-5 text-blue-600 rounded focus:ring-blue-500"
            />
            <span className="text-sm text-gray-700">Select</span>
          </label>
        </div>
      )}

      <div className="relative h-48">
        {isGangSheet && calculation.thumbnail_url ? (
          <img
            src={calculation.thumbnail_url}
            alt={calculation.name}
            className="w-full h-full object-cover"
          />
        ) : (
          <CalculationThumbnail
            calculationResult={calculation.calculation_result}
            artworkUrl={calculation.artwork_url}
            width={300}
            height={192}
            className="w-full h-full"
          />
        )}
        <button
          onClick={() => setShowPreviewModal(true)}
          className="absolute bottom-2 left-2 flex items-center gap-1 px-2 py-1 bg-green-600 text-white text-xs rounded font-medium hover:bg-green-700 transition-colors cursor-pointer"
        >
          <Eye className="w-3 h-3" />
          Sheet Layout
        </button>
        {calculation.is_favorite && (
          <div className="absolute top-2 right-2">
            <Star className="w-5 h-5 text-yellow-500 fill-yellow-500" />
          </div>
        )}
        {calculation.is_archived && (
          <div className="absolute top-2 left-2">
            <span className="px-2 py-1 bg-gray-800 bg-opacity-75 text-white text-xs rounded">
              Archived
            </span>
          </div>
        )}
      </div>

      <div className="p-4">
        <div className="flex items-center gap-2 mb-2">
          <h3 className="font-semibold text-gray-900 truncate flex-1">{calculation.name}</h3>
          {isGangSheet ? (
            <span className="px-2 py-0.5 bg-green-100 text-green-700 text-xs rounded-full flex-shrink-0 flex items-center gap-1">
              <Layers className="w-3 h-3" />
            </span>
          ) : (
            <span className="px-2 py-0.5 bg-blue-100 text-blue-700 text-xs rounded-full flex-shrink-0 flex items-center gap-1">
              <Calculator className="w-3 h-3" />
            </span>
          )}
        </div>

        {calculation.company_name && (
          <div className="flex items-center gap-1 mb-3">
            <Building2 className="w-3 h-3 text-gray-500 flex-shrink-0" />
            <span className="text-xs text-gray-600 truncate">{calculation.company_name}</span>
          </div>
        )}

        <div className="space-y-1 mb-4 text-sm text-gray-600">
          <div className="flex items-center gap-1">
            <Grid3x3 className="w-3 h-3" />
            <span>
              {isGangSheet
                ? `${calculation.gang_sheet_width}mm × ${calculation.gang_sheet_height}mm`
                : `${calculation.final_width}mm × ${calculation.final_height}mm`}
            </span>
          </div>
          <div className="flex items-center gap-1">
            <Tag className="w-3 h-3" />
            <span>
              {isGangSheet
                ? `${calculation.gang_sheet_total_items} items`
                : `${calculation.number_of_logos} logos`}
            </span>
          </div>
          {isGangSheet && calculation.gang_sheet_efficiency && (
            <div className="flex items-center gap-1">
              <Layers className="w-3 h-3" />
              <span>{calculation.gang_sheet_efficiency.toFixed(1)}% efficiency</span>
            </div>
          )}
          <div className="flex items-center gap-1">
            <Calendar className="w-3 h-3" />
            <span>{new Date(calculation.created_at).toLocaleDateString()}</span>
          </div>
        </div>

        <div className="flex items-center gap-1">
          <button
            onClick={onToggleFavorite}
            className="flex-1 px-3 py-2 text-sm text-gray-700 hover:bg-gray-100 rounded transition-colors"
            title={calculation.is_favorite ? 'Remove from favorites' : 'Add to favorites'}
          >
            {calculation.is_favorite ? <StarOff className="w-4 h-4 mx-auto" /> : <Star className="w-4 h-4 mx-auto" />}
          </button>

          <button
            onClick={onAddToOrder}
            className="flex-1 px-3 py-2 text-sm text-white bg-blue-600 hover:bg-blue-700 rounded transition-colors"
            title="Add to Order"
          >
            <ShoppingCart className="w-4 h-4 mx-auto" />
          </button>

          {isGangSheet ? (
            <button
              onClick={onLoadToGangSheetBuilder}
              className="flex-1 px-3 py-2 text-sm text-white bg-green-600 hover:bg-green-700 rounded transition-colors"
              title="Edit in Gang Sheet Builder"
            >
              <Edit className="w-4 h-4 mx-auto" />
            </button>
          ) : (
            <button
              onClick={onLoadToCalculator}
              className="flex-1 px-3 py-2 text-sm text-white bg-green-600 hover:bg-green-700 rounded transition-colors"
              title="Load to Calculator"
            >
              <Calculator className="w-4 h-4 mx-auto" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-1 mt-2">
          {calculation.is_archived ? (
            <button
              onClick={onUnarchive}
              className="flex-1 px-3 py-2 text-sm text-orange-600 hover:bg-orange-50 rounded transition-colors"
            >
              <ArchiveRestore className="w-4 h-4 mx-auto" />
            </button>
          ) : (
            <button
              onClick={onArchive}
              className="flex-1 px-3 py-2 text-sm text-orange-600 hover:bg-orange-50 rounded transition-colors"
            >
              <Archive className="w-4 h-4 mx-auto" />
            </button>
          )}

          <button
            onClick={onDelete}
            className="flex-1 px-3 py-2 text-sm text-red-600 hover:bg-red-50 rounded transition-colors"
          >
            <Trash2 className="w-4 h-4 mx-auto" />
          </button>
        </div>
      </div>

      {showPreviewModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-5xl w-full max-h-[90vh] overflow-hidden">
            <div className="flex items-center justify-between p-4 border-b border-gray-200">
              <div>
                <h2 className="text-lg font-semibold text-gray-900">{calculation.name}</h2>
                {calculation.company_name && (
                  <p className="text-sm text-gray-600">{calculation.company_name}</p>
                )}
              </div>
              <button
                onClick={() => setShowPreviewModal(false)}
                className="p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 overflow-y-auto max-h-[calc(90vh-80px)]">
              <SheetLayoutPreview
                calculation={calculation.calculation_result}
                artworkImage={calculation.artwork_url}
                rotation={calculation.rotation}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default SavedCalculations;
