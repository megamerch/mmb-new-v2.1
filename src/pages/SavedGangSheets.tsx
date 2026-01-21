import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';
import {
  Layers,
  Search,
  Filter,
  Archive,
  Star,
  StarOff,
  Trash2,
  ArchiveRestore,
  Tag,
  Calendar,
  Grid3x3,
  List,
  ChevronDown,
  ChevronUp,
  Loader2,
  Eye,
  Edit,
  Copy,
  Download,
  Building2,
  FolderOpen,
} from 'lucide-react';

interface SavedGangSheet {
  id: string;
  user_id: string;
  name: string;
  company_name?: string;
  sheet_width: number;
  sheet_height: number;
  total_items: number;
  efficiency_percentage: number;
  layout_data: any;
  thumbnail_url?: string;
  production_file_url?: string;
  tags?: string[];
  is_draft: boolean;
  is_archived: boolean;
  created_at: string;
  updated_at?: string;
}

type ViewMode = 'grid' | 'list';
type SortOption = 'date_desc' | 'date_asc' | 'name_asc' | 'name_desc' | 'efficiency_desc';

const SavedGangSheets: React.FC = () => {
  const { user, profile } = useAuth();
  const navigate = useNavigate();

  const [gangSheets, setGangSheets] = useState<SavedGangSheet[]>([]);
  const [filteredGangSheets, setFilteredGangSheets] = useState<SavedGangSheet[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [searchQuery, setSearchQuery] = useState('');
  const [activeFolder, setActiveFolder] = useState<'active' | 'archived'>('active');
  const [selectedCompanies, setSelectedCompanies] = useState<string[]>([]);
  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const [sortBy, setSortBy] = useState<SortOption>('date_desc');
  const [showFilters, setShowFilters] = useState(false);

  const [availableCompanies, setAvailableCompanies] = useState<string[]>([]);
  const [activeFolderCount, setActiveFolderCount] = useState(0);
  const [archivedFolderCount, setArchivedFolderCount] = useState(0);

  useEffect(() => {
    if (user) {
      fetchGangSheets();
    } else {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    applyFiltersAndSort();
  }, [gangSheets, searchQuery, activeFolder, selectedCompanies, sortBy]);

  const fetchGangSheets = async () => {
    if (!user) {
      console.log('❌ No user found');
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      console.log('📊 Fetching gang sheets for user:', user.id);

      const { data, error: fetchError } = await supabase
        .from('gang_sheet_builds')
        .select('*')
        .eq('user_id', user.id)
        .eq('is_draft', false)
        .order('created_at', { ascending: false });

      if (fetchError) {
        console.error('❌ Error fetching gang sheets:', fetchError);
        setError('Failed to load saved gang sheets');
        setLoading(false);
        return;
      }

      console.log('✅ Fetched gang sheets:', data?.length || 0);
      setGangSheets(data || []);

      const activeCount = data?.filter(gs => !gs.is_archived).length || 0;
      const archivedCount = data?.filter(gs => gs.is_archived).length || 0;
      setActiveFolderCount(activeCount);
      setArchivedFolderCount(archivedCount);

      const companies = [...new Set(data?.map(gs => gs.company_name).filter(Boolean) as string[])];
      setAvailableCompanies(companies);
    } catch (err) {
      console.error('❌ Exception fetching gang sheets:', err);
      setError('Failed to load saved gang sheets');
    } finally {
      setLoading(false);
    }
  };

  const applyFiltersAndSort = () => {
    let filtered = [...gangSheets];

    filtered = filtered.filter(gs =>
      activeFolder === 'active' ? !gs.is_archived : gs.is_archived
    );

    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(
        gs =>
          gs.name.toLowerCase().includes(query) ||
          gs.company_name?.toLowerCase().includes(query) ||
          gs.tags?.some(tag => tag.toLowerCase().includes(query))
      );
    }

    if (selectedCompanies.length > 0) {
      filtered = filtered.filter(gs => gs.company_name && selectedCompanies.includes(gs.company_name));
    }

    switch (sortBy) {
      case 'date_asc':
        filtered.sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
        break;
      case 'date_desc':
        filtered.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
        break;
      case 'name_asc':
        filtered.sort((a, b) => a.name.localeCompare(b.name));
        break;
      case 'name_desc':
        filtered.sort((a, b) => b.name.localeCompare(a.name));
        break;
      case 'efficiency_desc':
        filtered.sort((a, b) => (b.efficiency_percentage || 0) - (a.efficiency_percentage || 0));
        break;
    }

    setFilteredGangSheets(filtered);
  };

  const handleLoadGangSheet = async (gangSheet: SavedGangSheet) => {
    console.log('🔄 Loading gang sheet:', gangSheet.id);

    try {
      const { data: items, error: itemsError } = await supabase
        .from('gang_sheet_items')
        .select('*')
        .eq('gang_sheet_id', gangSheet.id)
        .order('sort_order', { ascending: true });

      if (itemsError) {
        console.error('❌ Error loading items:', itemsError);
        setError('Failed to load gang sheet items');
        return;
      }

      navigate('/gang-sheet-builder', {
        state: {
          loadedGangSheet: {
            ...gangSheet,
            items: items || [],
          },
        },
      });
    } catch (err) {
      console.error('❌ Exception loading gang sheet:', err);
      setError('Failed to load gang sheet');
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this gang sheet?')) return;

    try {
      const { error: deleteError } = await supabase
        .from('gang_sheet_builds')
        .delete()
        .eq('id', id)
        .eq('user_id', user?.id);

      if (deleteError) {
        console.error('❌ Error deleting gang sheet:', deleteError);
        setError('Failed to delete gang sheet');
        return;
      }

      setSuccess('Gang sheet deleted successfully');
      setTimeout(() => setSuccess(''), 3000);
      fetchGangSheets();
    } catch (err) {
      console.error('❌ Exception deleting gang sheet:', err);
      setError('Failed to delete gang sheet');
    }
  };

  const handleArchive = async (id: string, currentlyArchived: boolean) => {
    try {
      const { error: updateError } = await supabase
        .from('gang_sheet_builds')
        .update({ is_archived: !currentlyArchived })
        .eq('id', id)
        .eq('user_id', user?.id);

      if (updateError) {
        console.error('❌ Error archiving gang sheet:', updateError);
        setError('Failed to update gang sheet');
        return;
      }

      setSuccess(currentlyArchived ? 'Gang sheet restored' : 'Gang sheet archived');
      setTimeout(() => setSuccess(''), 3000);
      fetchGangSheets();
    } catch (err) {
      console.error('❌ Exception archiving gang sheet:', err);
      setError('Failed to update gang sheet');
    }
  };

  const toggleCompanyFilter = (company: string) => {
    setSelectedCompanies(prev =>
      prev.includes(company) ? prev.filter(c => c !== company) : [...prev, company]
    );
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="h-8 w-8 text-blue-600 animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-7xl mx-auto px-4 py-8">
        <div className="mb-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold text-gray-900 mb-2">Gang Sheet Library</h1>
              <p className="text-gray-600">Organize and manage your gang sheet layouts</p>
            </div>
            <button
              onClick={() => navigate('/gang-sheet-builder')}
              className="px-6 py-3 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors flex items-center gap-2"
            >
              <Layers className="h-5 w-5" />
              New Gang Sheet
            </button>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow-sm border border-gray-200 mb-6">
          <div className="border-b border-gray-200">
            <div className="flex">
              <button
                onClick={() => setActiveFolder('active')}
                className={`flex-1 px-6 py-4 text-left font-medium transition-colors relative ${
                  activeFolder === 'active'
                    ? 'text-blue-600 bg-blue-50 border-b-2 border-blue-600'
                    : 'text-gray-600 hover:bg-gray-50'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <FolderOpen className="h-5 w-5" />
                    <span>Active Sheets</span>
                  </div>
                  <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                    activeFolder === 'active'
                      ? 'bg-blue-100 text-blue-700'
                      : 'bg-gray-100 text-gray-600'
                  }`}>
                    {activeFolderCount}
                  </span>
                </div>
              </button>
              <button
                onClick={() => setActiveFolder('archived')}
                className={`flex-1 px-6 py-4 text-left font-medium transition-colors relative ${
                  activeFolder === 'archived'
                    ? 'text-blue-600 bg-blue-50 border-b-2 border-blue-600'
                    : 'text-gray-600 hover:bg-gray-50'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Archive className="h-5 w-5" />
                    <span>Archived Sheets</span>
                  </div>
                  <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                    activeFolder === 'archived'
                      ? 'bg-blue-100 text-blue-700'
                      : 'bg-gray-100 text-gray-600'
                  }`}>
                    {archivedFolderCount}
                  </span>
                </div>
              </button>
            </div>
          </div>
        </div>

        {(error || success) && (
          <div className="mb-4">
            {error && (
              <div className="bg-red-50 border border-red-200 text-red-800 px-4 py-3 rounded-md flex items-center">
                {error}
              </div>
            )}
            {success && (
              <div className="bg-green-50 border border-green-200 text-green-800 px-4 py-3 rounded-md flex items-center">
                {success}
              </div>
            )}
          </div>
        )}

        <div className="bg-white rounded-lg shadow-sm border border-gray-200 mb-6 p-4">
          <div className="flex flex-col lg:flex-row gap-4">
            <div className="flex-1">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
                <input
                  type="text"
                  placeholder="Search by name, company, or tags..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>
            </div>

            <div className="flex gap-2">
              <button
                onClick={() => setShowFilters(!showFilters)}
                className="px-4 py-2 border border-gray-300 rounded-md hover:bg-gray-50 flex items-center gap-2"
              >
                <Filter className="h-4 w-4" />
                Filters
                {showFilters ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
              </button>

              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                className="px-4 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500"
              >
                <option value="date_desc">Newest First</option>
                <option value="date_asc">Oldest First</option>
                <option value="name_asc">Name (A-Z)</option>
                <option value="name_desc">Name (Z-A)</option>
                <option value="efficiency_desc">Efficiency</option>
              </select>

              <div className="flex border border-gray-300 rounded-md overflow-hidden">
                <button
                  onClick={() => setViewMode('grid')}
                  className={`px-3 py-2 ${
                    viewMode === 'grid' ? 'bg-blue-50 text-blue-600' : 'bg-white text-gray-600 hover:bg-gray-50'
                  }`}
                >
                  <Grid3x3 className="h-4 w-4" />
                </button>
                <button
                  onClick={() => setViewMode('list')}
                  className={`px-3 py-2 border-l border-gray-300 ${
                    viewMode === 'list' ? 'bg-blue-50 text-blue-600' : 'bg-white text-gray-600 hover:bg-gray-50'
                  }`}
                >
                  <List className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>

          {showFilters && availableCompanies.length > 0 && (
            <div className="mt-4 pt-4 border-t border-gray-200">
              <div className="flex flex-wrap gap-4">
                <div className="flex-1">
                  <label className="text-sm font-medium text-gray-700 mb-2 block">Filter by Company:</label>
                  <div className="flex flex-wrap gap-2">
                    {availableCompanies.map((company) => (
                      <button
                        key={company}
                        onClick={() => toggleCompanyFilter(company)}
                        className={`px-3 py-1 rounded-full text-sm ${
                          selectedCompanies.includes(company)
                            ? 'bg-blue-100 text-blue-700 border border-blue-300'
                            : 'bg-gray-100 text-gray-700 border border-gray-300 hover:bg-gray-200'
                        }`}
                      >
                        <Building2 className="h-3 w-3 inline mr-1" />
                        {company}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {filteredGangSheets.length === 0 ? (
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-12 text-center">
            {activeFolder === 'active' ? (
              <FolderOpen className="h-16 w-16 text-gray-300 mx-auto mb-4" />
            ) : (
              <Archive className="h-16 w-16 text-gray-300 mx-auto mb-4" />
            )}
            <h3 className="text-xl font-semibold text-gray-900 mb-2">
              {activeFolder === 'active' ? 'No active gang sheets' : 'No archived gang sheets'}
            </h3>
            <p className="text-gray-600 mb-6">
              {searchQuery || selectedCompanies.length > 0
                ? 'Try adjusting your filters'
                : activeFolder === 'active'
                ? 'Create your first gang sheet layout'
                : 'Archived gang sheets will appear here'}
            </p>
            {activeFolder === 'active' && (
              <button
                onClick={() => navigate('/gang-sheet-builder')}
                className="px-6 py-3 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors"
              >
                Create Gang Sheet
              </button>
            )}
          </div>
        ) : (
          <div
            className={
              viewMode === 'grid'
                ? 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6'
                : 'space-y-4'
            }
          >
            {filteredGangSheets.map((gangSheet) => (
              <div
                key={gangSheet.id}
                className={`bg-white rounded-lg shadow-sm border border-gray-200 hover:shadow-md transition-shadow ${
                  viewMode === 'list' ? 'flex gap-4 p-4' : 'overflow-hidden'
                }`}
              >
                {viewMode === 'grid' ? (
                  <div className="relative bg-gradient-to-br from-gray-50 to-gray-100 flex items-center justify-center overflow-hidden h-96">
                    {gangSheet.thumbnail_url ? (
                      <img
                        src={gangSheet.thumbnail_url}
                        alt={gangSheet.name}
                        className="w-full h-full object-contain p-4"
                        loading="lazy"
                      />
                    ) : (
                      <div className="flex flex-col items-center justify-center text-gray-400">
                        <Layers className="h-32 w-32 mb-2" />
                        <span className="text-sm">No Preview</span>
                      </div>
                    )}
                    {gangSheet.is_archived && (
                      <div className="absolute top-2 right-2 bg-gray-900/75 text-white px-2 py-1 rounded text-xs flex items-center gap-1">
                        <Archive className="h-3 w-3" />
                        Archived
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="relative w-96 h-72 bg-gradient-to-br from-gray-50 to-gray-100 rounded-lg flex items-center justify-center flex-shrink-0 overflow-hidden">
                    {gangSheet.thumbnail_url ? (
                      <img
                        src={gangSheet.thumbnail_url}
                        alt={gangSheet.name}
                        className="w-full h-full object-contain p-4"
                        loading="lazy"
                      />
                    ) : (
                      <Layers className="h-24 w-24 text-gray-300" />
                    )}
                  </div>
                )}

                <div className={viewMode === 'grid' ? 'p-4' : 'flex-1'}>
                  <div className="flex items-start justify-between mb-2">
                    <div className="flex-1">
                      <h3 className="font-semibold text-gray-900 truncate">{gangSheet.name}</h3>
                      {gangSheet.company_name && (
                        <div className="flex items-center text-sm text-gray-600 mt-1">
                          <Building2 className="h-3 w-3 mr-1" />
                          {gangSheet.company_name}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="space-y-1 text-sm text-gray-600 mb-3">
                    <div className="flex items-center justify-between">
                      <span>Items:</span>
                      <span className="font-medium">{gangSheet.total_items}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span>Efficiency:</span>
                      <span className="font-medium">{gangSheet.efficiency_percentage.toFixed(1)}%</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span>Size:</span>
                      <span className="font-medium">
                        {gangSheet.sheet_width}×{gangSheet.sheet_height}mm
                      </span>
                    </div>
                  </div>

                  {gangSheet.tags && gangSheet.tags.length > 0 && (
                    <div className="flex flex-wrap gap-1 mb-3">
                      {gangSheet.tags.map((tag, idx) => (
                        <span
                          key={idx}
                          className="px-2 py-0.5 bg-gray-100 text-gray-600 rounded text-xs"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="flex items-center gap-2 pt-3 border-t border-gray-100">
                    <button
                      onClick={() => handleLoadGangSheet(gangSheet)}
                      className="flex-1 px-3 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors text-sm flex items-center justify-center gap-1"
                      title="Load into builder for editing"
                    >
                      <Edit className="h-4 w-4" />
                      Edit
                    </button>
                    <button
                      onClick={() => handleArchive(gangSheet.id, gangSheet.is_archived)}
                      className={`px-3 py-2 border rounded-md transition-colors ${
                        gangSheet.is_archived
                          ? 'border-green-300 hover:bg-green-50'
                          : 'border-gray-300 hover:bg-gray-50'
                      }`}
                      title={gangSheet.is_archived ? 'Restore to Active Sheets' : 'Move to Archive'}
                    >
                      {gangSheet.is_archived ? (
                        <ArchiveRestore className="h-4 w-4 text-green-600" />
                      ) : (
                        <Archive className="h-4 w-4 text-gray-600" />
                      )}
                    </button>
                    <button
                      onClick={() => handleDelete(gangSheet.id)}
                      className="px-3 py-2 border border-red-300 rounded-md hover:bg-red-50 transition-colors"
                      title="Delete permanently"
                    >
                      <Trash2 className="h-4 w-4 text-red-600" />
                    </button>
                  </div>

                  <div className="flex items-center text-xs text-gray-500 mt-2">
                    <Calendar className="h-3 w-3 mr-1" />
                    {new Date(gangSheet.created_at).toLocaleDateString()}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default SavedGangSheets;
