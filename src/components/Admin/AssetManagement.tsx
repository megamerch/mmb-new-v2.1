import React, { useState, useEffect, useCallback } from 'react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import { Package, Plus, Search, Download, RefreshCw, Trash2, CreditCard as Edit2, Save, X, ChevronUp, ChevronDown, Building2, MapPin, Tag, Users, History, BarChart3, Loader2, Check, AlertTriangle, Calendar, DollarSign, QrCode, Printer, Monitor, Wrench, Car, Armchair, Box, Smartphone, Camera, HardDrive, FolderOpen, Filter, Eye, UserPlus, RotateCcw, Copy, Archive } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';

interface AssetBusiness {
  id: string;
  name: string;
  id_prefix: string;
  address: string;
  contact_person: string;
  contact_email: string;
  contact_phone: string;
  logo_url: string | null;
  next_asset_number: number;
  created_at: string;
  updated_at: string;
}

interface AssetCategory {
  id: string;
  business_id: string;
  name: string;
  description: string;
  icon: string;
  created_at: string;
}

interface AssetLocation {
  id: string;
  business_id: string;
  name: string;
  address: string;
  description: string;
  created_at: string;
}

interface Asset {
  id: string;
  business_id: string;
  category_id: string | null;
  location_id: string | null;
  asset_tag: string;
  name: string;
  description: string;
  serial_number: string;
  model: string;
  manufacturer: string;
  purchase_date: string | null;
  purchase_price: number;
  currency: string;
  warranty_expiry: string | null;
  status: string;
  condition: string;
  image_url: string | null;
  notes: string;
  custom_fields: Record<string, any>;
  created_at: string;
  updated_at: string;
  created_by: string | null;
  asset_businesses?: AssetBusiness;
  asset_categories?: AssetCategory;
  asset_locations?: AssetLocation;
}

interface AssetAssignment {
  id: string;
  asset_id: string;
  assigned_to_name: string;
  assigned_to_email: string;
  assigned_date: string;
  expected_return_date: string | null;
  actual_return_date: string | null;
  notes: string;
  assigned_by: string | null;
  created_at: string;
  assets?: Asset;
}

interface AssetHistory {
  id: string;
  asset_id: string;
  action: string;
  details: Record<string, any>;
  performed_by: string | null;
  performed_at: string;
}

type TabType = 'assets' | 'businesses' | 'categories' | 'locations' | 'assignments' | 'reports';

const CATEGORY_ICONS: Record<string, React.ReactNode> = {
  'Package': <Package className="h-4 w-4" />,
  'Monitor': <Monitor className="h-4 w-4" />,
  'Wrench': <Wrench className="h-4 w-4" />,
  'Car': <Car className="h-4 w-4" />,
  'Armchair': <Armchair className="h-4 w-4" />,
  'Box': <Box className="h-4 w-4" />,
  'Smartphone': <Smartphone className="h-4 w-4" />,
  'Camera': <Camera className="h-4 w-4" />,
  'HardDrive': <HardDrive className="h-4 w-4" />,
};

const STATUS_OPTIONS = ['Available', 'In Use', 'Maintenance', 'Retired', 'Lost'];
const CONDITION_OPTIONS = ['Excellent', 'Good', 'Fair', 'Poor'];

const AssetManagement: React.FC = () => {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<TabType>('assets');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);

  const [businesses, setBusinesses] = useState<AssetBusiness[]>([]);
  const [categories, setCategories] = useState<AssetCategory[]>([]);
  const [locations, setLocations] = useState<AssetLocation[]>([]);
  const [assets, setAssets] = useState<Asset[]>([]);
  const [assignments, setAssignments] = useState<AssetAssignment[]>([]);
  const [filteredAssets, setFilteredAssets] = useState<Asset[]>([]);

  const [selectedBusinessId, setSelectedBusinessId] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');

  const [showBusinessModal, setShowBusinessModal] = useState(false);
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [showLocationModal, setShowLocationModal] = useState(false);
  const [showAssetModal, setShowAssetModal] = useState(false);
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [showQRModal, setShowQRModal] = useState(false);
  const [showHistoryModal, setShowHistoryModal] = useState(false);

  const [editingAsset, setEditingAsset] = useState<Asset | null>(null);
  const [selectedAssetForQR, setSelectedAssetForQR] = useState<Asset | null>(null);
  const [selectedAssetHistory, setSelectedAssetHistory] = useState<AssetHistory[]>([]);
  const [selectedAssetForAssign, setSelectedAssetForAssign] = useState<Asset | null>(null);

  const [newBusiness, setNewBusiness] = useState({
    name: '',
    id_prefix: '',
    address: '',
    contact_person: '',
    contact_email: '',
    contact_phone: '',
  });

  const [newCategory, setNewCategory] = useState({
    business_id: '',
    name: '',
    description: '',
    icon: 'Package',
  });

  const [newLocation, setNewLocation] = useState({
    business_id: '',
    name: '',
    address: '',
    description: '',
  });

  const [newAsset, setNewAsset] = useState({
    business_id: '',
    category_id: '',
    location_id: '',
    name: '',
    description: '',
    serial_number: '',
    model: '',
    manufacturer: '',
    purchase_date: '',
    purchase_price: 0,
    currency: 'GBP',
    warranty_expiry: '',
    status: 'Available',
    condition: 'Good',
    notes: '',
  });

  const [newAssignment, setNewAssignment] = useState({
    assigned_to_name: '',
    assigned_to_email: '',
    assigned_date: new Date().toISOString().split('T')[0],
    expected_return_date: '',
    notes: '',
  });

  useEffect(() => {
    fetchAllData();
  }, []);

  useEffect(() => {
    filterAssets();
  }, [assets, selectedBusinessId, searchTerm, statusFilter, categoryFilter]);

  const fetchAllData = async () => {
    try {
      setLoading(true);
      console.log('Fetching asset management data...');

      const [businessesRes, categoriesRes, locationsRes, assetsRes, assignmentsRes] = await Promise.all([
        supabase.from('asset_businesses').select('*').order('name'),
        supabase.from('asset_categories').select('*').order('name'),
        supabase.from('asset_locations').select('*').order('name'),
        supabase.from('assets').select(`
          *,
          asset_businesses(*),
          asset_categories(*),
          asset_locations(*)
        `).order('asset_tag'),
        supabase.from('asset_assignments').select(`
          *,
          assets(*)
        `).order('created_at', { ascending: false }),
      ]);

      console.log('Fetch results:', {
        businesses: businessesRes,
        categories: categoriesRes,
        locations: locationsRes,
        assets: assetsRes,
        assignments: assignmentsRes,
      });

      if (businessesRes.error) throw businessesRes.error;
      if (categoriesRes.error) throw categoriesRes.error;
      if (locationsRes.error) throw locationsRes.error;
      if (assetsRes.error) throw assetsRes.error;
      if (assignmentsRes.error) throw assignmentsRes.error;

      setBusinesses(businessesRes.data || []);
      setCategories(categoriesRes.data || []);
      setLocations(locationsRes.data || []);
      setAssets(assetsRes.data || []);
      setAssignments(assignmentsRes.data || []);

      console.log('Data loaded successfully:', {
        businessCount: (businessesRes.data || []).length,
        categoryCount: (categoriesRes.data || []).length,
        locationCount: (locationsRes.data || []).length,
        assetCount: (assetsRes.data || []).length,
        assignmentCount: (assignmentsRes.data || []).length,
      });
    } catch (error: any) {
      console.error('Error fetching data:', error);
      alert('Failed to load data: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  const filterAssets = () => {
    let filtered = [...assets];

    if (selectedBusinessId !== 'all') {
      filtered = filtered.filter(a => a.business_id === selectedBusinessId);
    }

    if (statusFilter !== 'all') {
      filtered = filtered.filter(a => a.status === statusFilter);
    }

    if (categoryFilter !== 'all') {
      filtered = filtered.filter(a => a.category_id === categoryFilter);
    }

    if (searchTerm) {
      const search = searchTerm.toLowerCase();
      filtered = filtered.filter(a =>
        (a.asset_tag || '').toLowerCase().includes(search) ||
        (a.name || '').toLowerCase().includes(search) ||
        (a.serial_number || '').toLowerCase().includes(search) ||
        (a.manufacturer || '').toLowerCase().includes(search) ||
        (a.model || '').toLowerCase().includes(search)
      );
    }

    setFilteredAssets(filtered);
  };

  const handleAddBusiness = async () => {
    if (!newBusiness.name || !newBusiness.id_prefix) {
      alert('Business name and ID prefix are required');
      return;
    }

    if (!user) {
      alert('You must be logged in to add a business. Please sign out and sign back in.');
      return;
    }

    const prefixUpper = newBusiness.id_prefix.toUpperCase().trim();
    const existingPrefix = businesses.find(b => b.id_prefix.toUpperCase() === prefixUpper);
    if (existingPrefix) {
      alert(`ID prefix "${prefixUpper}" is already in use by "${existingPrefix.name}". Please use a different prefix.`);
      return;
    }

    try {
      setSaving('business');

      const { data, error } = await supabase
        .from('asset_businesses')
        .insert([{
          name: newBusiness.name.trim(),
          id_prefix: prefixUpper,
          address: newBusiness.address || '',
          contact_person: newBusiness.contact_person || '',
          contact_email: newBusiness.contact_email || '',
          contact_phone: newBusiness.contact_phone || '',
        }])
        .select()
        .single();

      if (error) {
        if (error.code === '23505') {
          alert(`ID prefix "${prefixUpper}" is already in use. Please use a different prefix.`);
        } else {
          alert('Failed to add business: ' + (error.message || 'Unknown error'));
        }
        return;
      }

      setBusinesses([...businesses, data]);
      setShowBusinessModal(false);
      setNewBusiness({
        name: '',
        id_prefix: '',
        address: '',
        contact_person: '',
        contact_email: '',
        contact_phone: '',
      });
    } catch (error: any) {
      console.error('Error adding business:', error);
      alert('Failed to add business: ' + (error.message || 'Unknown error'));
    } finally {
      setSaving(null);
    }
  };

  const handleAddCategory = async () => {
    if (!newCategory.business_id || !newCategory.name) {
      alert('Business and category name are required');
      return;
    }

    try {
      setSaving('category');
      const { data, error } = await supabase
        .from('asset_categories')
        .insert([newCategory])
        .select()
        .single();

      if (error) throw error;

      setCategories([...categories, data]);
      setShowCategoryModal(false);
      setNewCategory({
        business_id: '',
        name: '',
        description: '',
        icon: 'Package',
      });
    } catch (error: any) {
      console.error('Error adding category:', error);
      alert('Failed to add category: ' + error.message);
    } finally {
      setSaving(null);
    }
  };

  const handleAddLocation = async () => {
    if (!newLocation.business_id || !newLocation.name) {
      alert('Business and location name are required');
      return;
    }

    try {
      setSaving('location');
      const { data, error } = await supabase
        .from('asset_locations')
        .insert([newLocation])
        .select()
        .single();

      if (error) throw error;

      setLocations([...locations, data]);
      setShowLocationModal(false);
      setNewLocation({
        business_id: '',
        name: '',
        address: '',
        description: '',
      });
    } catch (error: any) {
      console.error('Error adding location:', error);
      alert('Failed to add location: ' + error.message);
    } finally {
      setSaving(null);
    }
  };

  const handleAddAsset = async () => {
    if (!newAsset.business_id || !newAsset.name) {
      alert('Business and asset name are required');
      return;
    }

    try {
      setSaving('asset');

      const { data: tagData, error: tagError } = await supabase
        .rpc('generate_asset_tag', { p_business_id: newAsset.business_id });

      if (tagError) throw tagError;

      const assetData = {
        ...newAsset,
        asset_tag: tagData,
        category_id: newAsset.category_id || null,
        location_id: newAsset.location_id || null,
        purchase_date: newAsset.purchase_date || null,
        warranty_expiry: newAsset.warranty_expiry || null,
        created_by: user?.id,
      };

      const { data, error } = await supabase
        .from('assets')
        .insert([assetData])
        .select(`
          *,
          asset_businesses(*),
          asset_categories(*),
          asset_locations(*)
        `)
        .single();

      if (error) throw error;

      setAssets([...assets, data]);
      setShowAssetModal(false);
      setNewAsset({
        business_id: '',
        category_id: '',
        location_id: '',
        name: '',
        description: '',
        serial_number: '',
        model: '',
        manufacturer: '',
        purchase_date: '',
        purchase_price: 0,
        currency: 'GBP',
        warranty_expiry: '',
        status: 'Available',
        condition: 'Good',
        notes: '',
      });
    } catch (error: any) {
      console.error('Error adding asset:', error);
      alert('Failed to add asset: ' + error.message);
    } finally {
      setSaving(null);
    }
  };

  const handleUpdateAsset = async (asset: Asset) => {
    try {
      setSaving(asset.id);
      const { error } = await supabase
        .from('assets')
        .update({
          name: asset.name,
          description: asset.description,
          serial_number: asset.serial_number,
          model: asset.model,
          manufacturer: asset.manufacturer,
          purchase_date: asset.purchase_date,
          purchase_price: asset.purchase_price,
          warranty_expiry: asset.warranty_expiry,
          status: asset.status,
          condition: asset.condition,
          category_id: asset.category_id,
          location_id: asset.location_id,
          notes: asset.notes,
          updated_at: new Date().toISOString(),
        })
        .eq('id', asset.id);

      if (error) throw error;

      setAssets(assets.map(a => a.id === asset.id ? asset : a));
      setEditingAsset(null);
    } catch (error: any) {
      console.error('Error updating asset:', error);
      alert('Failed to update asset: ' + error.message);
    } finally {
      setSaving(null);
    }
  };

  const handleDeleteAsset = async (assetId: string) => {
    if (!confirm('Are you sure you want to delete this asset?')) return;

    try {
      const { error } = await supabase
        .from('assets')
        .delete()
        .eq('id', assetId);

      if (error) throw error;

      setAssets(assets.filter(a => a.id !== assetId));
    } catch (error: any) {
      console.error('Error deleting asset:', error);
      alert('Failed to delete asset: ' + error.message);
    }
  };

  const handleAssignAsset = async () => {
    if (!selectedAssetForAssign || !newAssignment.assigned_to_name) {
      alert('Please fill in required fields');
      return;
    }

    try {
      setSaving('assignment');

      const { data, error } = await supabase
        .from('asset_assignments')
        .insert([{
          asset_id: selectedAssetForAssign.id,
          ...newAssignment,
          expected_return_date: newAssignment.expected_return_date || null,
          assigned_by: user?.id,
        }])
        .select(`*, assets(*)`)
        .single();

      if (error) throw error;

      await supabase
        .from('assets')
        .update({ status: 'In Use' })
        .eq('id', selectedAssetForAssign.id);

      setAssets(assets.map(a =>
        a.id === selectedAssetForAssign.id ? { ...a, status: 'In Use' } : a
      ));

      setAssignments([data, ...assignments]);
      setShowAssignModal(false);
      setSelectedAssetForAssign(null);
      setNewAssignment({
        assigned_to_name: '',
        assigned_to_email: '',
        assigned_date: new Date().toISOString().split('T')[0],
        expected_return_date: '',
        notes: '',
      });
    } catch (error: any) {
      console.error('Error assigning asset:', error);
      alert('Failed to assign asset: ' + error.message);
    } finally {
      setSaving(null);
    }
  };

  const handleReturnAsset = async (assignment: AssetAssignment) => {
    try {
      setSaving(assignment.id);

      const { error: assignmentError } = await supabase
        .from('asset_assignments')
        .update({ actual_return_date: new Date().toISOString().split('T')[0] })
        .eq('id', assignment.id);

      if (assignmentError) throw assignmentError;

      const { error: assetError } = await supabase
        .from('assets')
        .update({ status: 'Available' })
        .eq('id', assignment.asset_id);

      if (assetError) throw assetError;

      setAssignments(assignments.map(a =>
        a.id === assignment.id
          ? { ...a, actual_return_date: new Date().toISOString().split('T')[0] }
          : a
      ));

      setAssets(assets.map(a =>
        a.id === assignment.asset_id ? { ...a, status: 'Available' } : a
      ));
    } catch (error: any) {
      console.error('Error returning asset:', error);
      alert('Failed to return asset: ' + error.message);
    } finally {
      setSaving(null);
    }
  };

  const fetchAssetHistory = async (assetId: string) => {
    try {
      const { data, error } = await supabase
        .from('asset_history')
        .select('*')
        .eq('asset_id', assetId)
        .order('performed_at', { ascending: false });

      if (error) throw error;

      setSelectedAssetHistory(data || []);
      setShowHistoryModal(true);
    } catch (error: any) {
      console.error('Error fetching history:', error);
      alert('Failed to load history: ' + error.message);
    }
  };

  const exportToCSV = () => {
    const headers = [
      'Asset Tag', 'Name', 'Business', 'Category', 'Location', 'Status',
      'Condition', 'Serial Number', 'Model', 'Manufacturer',
      'Purchase Date', 'Purchase Price', 'Warranty Expiry', 'Notes'
    ];

    const rows = filteredAssets.map(asset => [
      asset.asset_tag,
      asset.name,
      asset.asset_businesses?.name || '',
      asset.asset_categories?.name || '',
      asset.asset_locations?.name || '',
      asset.status,
      asset.condition,
      asset.serial_number,
      asset.model,
      asset.manufacturer,
      asset.purchase_date || '',
      asset.purchase_price,
      asset.warranty_expiry || '',
      asset.notes,
    ]);

    const csvContent = [
      headers.join(','),
      ...rows.map(row => row.map(cell => `"${cell}"`).join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `assets-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
  };

  const getStatusColor = (status: string): string => {
    switch (status) {
      case 'Available': return 'bg-green-100 text-green-800';
      case 'In Use': return 'bg-blue-100 text-blue-800';
      case 'Maintenance': return 'bg-yellow-100 text-yellow-800';
      case 'Retired': return 'bg-gray-100 text-gray-800';
      case 'Lost': return 'bg-red-100 text-red-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getConditionColor = (condition: string): string => {
    switch (condition) {
      case 'Excellent': return 'text-green-600';
      case 'Good': return 'text-blue-600';
      case 'Fair': return 'text-yellow-600';
      case 'Poor': return 'text-red-600';
      default: return 'text-gray-600';
    }
  };

  const calculateStats = () => {
    const totalAssets = filteredAssets.length;
    const totalValue = filteredAssets.reduce((sum, a) => sum + (a.purchase_price || 0), 0);
    const inUse = filteredAssets.filter(a => a.status === 'In Use').length;
    const available = filteredAssets.filter(a => a.status === 'Available').length;
    const maintenance = filteredAssets.filter(a => a.status === 'Maintenance').length;
    const retired = filteredAssets.filter(a => a.status === 'Retired').length;
    const lost = filteredAssets.filter(a => a.status === 'Lost').length;

    const warrantyExpiring = filteredAssets.filter(a => {
      if (!a.warranty_expiry) return false;
      const expiry = new Date(a.warranty_expiry);
      const thirtyDays = new Date();
      thirtyDays.setDate(thirtyDays.getDate() + 30);
      return expiry <= thirtyDays && expiry >= new Date();
    }).length;

    const averageValue = totalAssets > 0 ? totalValue / totalAssets : 0;
    const excellent = filteredAssets.filter(a => a.condition === 'Excellent').length;
    const good = filteredAssets.filter(a => a.condition === 'Good').length;
    const fair = filteredAssets.filter(a => a.condition === 'Fair').length;
    const poor = filteredAssets.filter(a => a.condition === 'Poor').length;

    return {
      totalAssets,
      totalValue,
      inUse,
      available,
      maintenance,
      retired,
      lost,
      warrantyExpiring,
      averageValue,
      excellent,
      good,
      fair,
      poor,
    };
  };

  const stats = calculateStats();

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <div className="max-w-[1800px] mx-auto">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-3xl font-bold text-gray-900 flex items-center gap-3">
              <Tag className="h-8 w-8 text-blue-600" />
              Asset Management
            </h1>
            <p className="text-gray-600 mt-1">Track and manage company-owned physical assets</p>
          </div>
          <div className="flex gap-3">
            <button
              onClick={fetchAllData}
              className="px-4 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700 flex items-center gap-2"
            >
              <RefreshCw className="h-4 w-4" />
              Refresh
            </button>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow-sm border border-gray-200 mb-6">
          <div className="flex border-b border-gray-200 overflow-x-auto">
            {[
              { id: 'assets', label: 'Assets', icon: <Package className="h-4 w-4" /> },
              { id: 'businesses', label: 'Businesses', icon: <Building2 className="h-4 w-4" /> },
              { id: 'categories', label: 'Categories', icon: <FolderOpen className="h-4 w-4" /> },
              { id: 'locations', label: 'Locations', icon: <MapPin className="h-4 w-4" /> },
              { id: 'assignments', label: 'Assignments', icon: <Users className="h-4 w-4" /> },
              { id: 'reports', label: 'Reports', icon: <BarChart3 className="h-4 w-4" /> },
            ].map(tab => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as TabType)}
                className={`flex items-center gap-2 px-6 py-4 text-sm font-medium whitespace-nowrap transition-colors ${
                  activeTab === tab.id
                    ? 'text-blue-600 border-b-2 border-blue-600 bg-blue-50'
                    : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50'
                }`}
              >
                {tab.icon}
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {activeTab === 'assets' && (
          <>
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 mb-6">
              <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Business</label>
                  <select
                    value={selectedBusinessId}
                    onChange={(e) => setSelectedBusinessId(e.target.value)}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="all">All Businesses</option>
                    {businesses.map(b => (
                      <option key={b.id} value={b.id}>{b.name} ({b.id_prefix})</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Status</label>
                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="all">All Statuses</option>
                    {STATUS_OPTIONS.map(s => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Category</label>
                  <select
                    value={categoryFilter}
                    onChange={(e) => setCategoryFilter(e.target.value)}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="all">All Categories</option>
                    {categories
                      .filter(c => selectedBusinessId === 'all' || c.business_id === selectedBusinessId)
                      .map(c => (
                        <option key={c.id} value={c.id}>{c.name}</option>
                      ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Search</label>
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
                    <input
                      type="text"
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      placeholder="Search assets..."
                      className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                </div>
                <div className="flex items-end gap-2">
                  <button
                    onClick={() => setShowAssetModal(true)}
                    className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 flex items-center justify-center gap-2"
                  >
                    <Plus className="h-4 w-4" />
                    Add Asset
                  </button>
                  <button
                    onClick={exportToCSV}
                    className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700"
                    title="Export to CSV"
                  >
                    <Download className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Asset Tag</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Name</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Business</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Category</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Location</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Status</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Condition</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Value</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {filteredAssets.map(asset => (
                      <tr key={asset.id} className="hover:bg-gray-50">
                        <td className="px-4 py-3">
                          <span className="font-mono font-bold text-blue-600">{asset.asset_tag}</span>
                        </td>
                        <td className="px-4 py-3">
                          <div>
                            <div className="font-medium text-gray-900">{asset.name}</div>
                            {asset.serial_number && (
                              <div className="text-xs text-gray-500">SN: {asset.serial_number}</div>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-sm text-gray-600">
                          {asset.asset_businesses?.name || '-'}
                        </td>
                        <td className="px-4 py-3 text-sm text-gray-600">
                          {asset.asset_categories?.name || '-'}
                        </td>
                        <td className="px-4 py-3 text-sm text-gray-600">
                          {asset.asset_locations?.name || '-'}
                        </td>
                        <td className="px-4 py-3">
                          <span className={`px-2 py-1 rounded-full text-xs font-medium ${getStatusColor(asset.status)}`}>
                            {asset.status}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <span className={`text-sm font-medium ${getConditionColor(asset.condition)}`}>
                            {asset.condition}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-sm text-gray-900">
                          {asset.currency === 'GBP' ? '£' : asset.currency === 'USD' ? '$' : '€'}
                          {asset.purchase_price.toFixed(2)}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-1">
                            <button
                              onClick={() => {
                                setSelectedAssetForQR(asset);
                                setShowQRModal(true);
                              }}
                              className="p-1 text-gray-600 hover:text-blue-600"
                              title="Generate QR Code"
                            >
                              <QrCode className="h-4 w-4" />
                            </button>
                            <button
                              onClick={() => {
                                setSelectedAssetForAssign(asset);
                                setShowAssignModal(true);
                              }}
                              className="p-1 text-gray-600 hover:text-green-600"
                              title="Assign Asset"
                              disabled={asset.status === 'In Use'}
                            >
                              <UserPlus className="h-4 w-4" />
                            </button>
                            <button
                              onClick={() => fetchAssetHistory(asset.id)}
                              className="p-1 text-gray-600 hover:text-purple-600"
                              title="View History"
                            >
                              <History className="h-4 w-4" />
                            </button>
                            <button
                              onClick={() => setEditingAsset(asset)}
                              className="p-1 text-gray-600 hover:text-blue-600"
                              title="Edit"
                            >
                              <Edit2 className="h-4 w-4" />
                            </button>
                            <button
                              onClick={() => handleDeleteAsset(asset.id)}
                              className="p-1 text-gray-600 hover:text-red-600"
                              title="Delete"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {filteredAssets.length === 0 && (
                <div className="text-center py-12">
                  <Package className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                  <p className="text-gray-600">No assets found</p>
                  <button
                    onClick={() => setShowAssetModal(true)}
                    className="mt-4 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
                  >
                    Add Your First Asset
                  </button>
                </div>
              )}
            </div>
          </>
        )}

        {activeTab === 'businesses' && (
          <div className="space-y-6">
            <div className="flex justify-end">
              <button
                onClick={() => setShowBusinessModal(true)}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 flex items-center gap-2"
              >
                <Plus className="h-4 w-4" />
                Add Business
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {businesses.map(business => {
                const businessAssets = assets.filter(a => a.business_id === business.id);
                const totalValue = businessAssets.reduce((sum, a) => sum + (a.purchase_price || 0), 0);

                return (
                  <div key={business.id} className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
                    <div className="flex items-start justify-between mb-4">
                      <div className="flex items-center gap-3">
                        <div className="h-12 w-12 bg-blue-100 rounded-lg flex items-center justify-center">
                          <Building2 className="h-6 w-6 text-blue-600" />
                        </div>
                        <div>
                          <h3 className="font-bold text-gray-900">{business.name}</h3>
                          <span className="text-sm font-mono text-blue-600 bg-blue-50 px-2 py-0.5 rounded">
                            {business.id_prefix}
                          </span>
                        </div>
                      </div>
                    </div>
                    <div className="space-y-2 text-sm text-gray-600">
                      {business.contact_person && (
                        <p>Contact: {business.contact_person}</p>
                      )}
                      {business.contact_email && (
                        <p>Email: {business.contact_email}</p>
                      )}
                      {business.address && (
                        <p>Address: {business.address}</p>
                      )}
                    </div>
                    <div className="mt-4 pt-4 border-t border-gray-200 grid grid-cols-2 gap-4">
                      <div>
                        <p className="text-xs text-gray-500">Total Assets</p>
                        <p className="text-xl font-bold text-gray-900">{businessAssets.length}</p>
                      </div>
                      <div>
                        <p className="text-xs text-gray-500">Total Value</p>
                        <p className="text-xl font-bold text-gray-900">£{totalValue.toFixed(2)}</p>
                      </div>
                    </div>
                    <div className="mt-4 pt-4 border-t border-gray-200">
                      <p className="text-xs text-gray-500">Next Asset Number</p>
                      <p className="font-mono font-bold text-blue-600">
                        {business.id_prefix}-{String(business.next_asset_number).padStart(4, '0')}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>

            {businesses.length === 0 && (
              <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-12 text-center">
                <Building2 className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                <p className="text-gray-600">No businesses configured</p>
                <button
                  onClick={() => setShowBusinessModal(true)}
                  className="mt-4 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
                >
                  Add Your First Business
                </button>
              </div>
            )}
          </div>
        )}

        {activeTab === 'categories' && (
          <div className="space-y-6">
            <div className="flex justify-end">
              <button
                onClick={() => setShowCategoryModal(true)}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 flex items-center gap-2"
              >
                <Plus className="h-4 w-4" />
                Add Category
              </button>
            </div>

            <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Icon</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Name</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Business</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Description</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Assets</th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {categories.map(category => {
                    const business = businesses.find(b => b.id === category.business_id);
                    const categoryAssets = assets.filter(a => a.category_id === category.id);

                    return (
                      <tr key={category.id} className="hover:bg-gray-50">
                        <td className="px-6 py-4">
                          <div className="h-8 w-8 bg-gray-100 rounded flex items-center justify-center">
                            {CATEGORY_ICONS[category.icon] || <Package className="h-4 w-4" />}
                          </div>
                        </td>
                        <td className="px-6 py-4 font-medium text-gray-900">{category.name}</td>
                        <td className="px-6 py-4 text-gray-600">{business?.name || '-'}</td>
                        <td className="px-6 py-4 text-gray-600">{category.description || '-'}</td>
                        <td className="px-6 py-4 font-bold text-gray-900">{categoryAssets.length}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === 'locations' && (
          <div className="space-y-6">
            <div className="flex justify-end">
              <button
                onClick={() => setShowLocationModal(true)}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 flex items-center gap-2"
              >
                <Plus className="h-4 w-4" />
                Add Location
              </button>
            </div>

            <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Name</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Business</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Address</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Description</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Assets</th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {locations.map(location => {
                    const business = businesses.find(b => b.id === location.business_id);
                    const locationAssets = assets.filter(a => a.location_id === location.id);

                    return (
                      <tr key={location.id} className="hover:bg-gray-50">
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-2">
                            <MapPin className="h-4 w-4 text-gray-400" />
                            <span className="font-medium text-gray-900">{location.name}</span>
                          </div>
                        </td>
                        <td className="px-6 py-4 text-gray-600">{business?.name || '-'}</td>
                        <td className="px-6 py-4 text-gray-600">{location.address || '-'}</td>
                        <td className="px-6 py-4 text-gray-600">{location.description || '-'}</td>
                        <td className="px-6 py-4 font-bold text-gray-900">{locationAssets.length}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === 'assignments' && (
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Asset</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Assigned To</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Assigned Date</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Expected Return</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Status</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Actions</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {assignments.map(assignment => (
                  <tr key={assignment.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4">
                      <div>
                        <span className="font-mono font-bold text-blue-600">
                          {assignment.assets?.asset_tag}
                        </span>
                        <p className="text-sm text-gray-600">{assignment.assets?.name}</p>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div>
                        <p className="font-medium text-gray-900">{assignment.assigned_to_name}</p>
                        {assignment.assigned_to_email && (
                          <p className="text-sm text-gray-600">{assignment.assigned_to_email}</p>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-4 text-gray-600">
                      {new Date(assignment.assigned_date).toLocaleDateString()}
                    </td>
                    <td className="px-6 py-4 text-gray-600">
                      {assignment.expected_return_date
                        ? new Date(assignment.expected_return_date).toLocaleDateString()
                        : '-'}
                    </td>
                    <td className="px-6 py-4">
                      {assignment.actual_return_date ? (
                        <span className="px-2 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800">
                          Returned {new Date(assignment.actual_return_date).toLocaleDateString()}
                        </span>
                      ) : (
                        <span className="px-2 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                          Active
                        </span>
                      )}
                    </td>
                    <td className="px-6 py-4">
                      {!assignment.actual_return_date && (
                        <button
                          onClick={() => handleReturnAsset(assignment)}
                          disabled={saving === assignment.id}
                          className="px-3 py-1 bg-green-600 text-white text-sm rounded hover:bg-green-700 flex items-center gap-1 disabled:opacity-50"
                        >
                          {saving === assignment.id ? (
                            <Loader2 className="h-3 w-3 animate-spin" />
                          ) : (
                            <RotateCcw className="h-3 w-3" />
                          )}
                          Return
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {assignments.length === 0 && (
              <div className="text-center py-12">
                <Users className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                <p className="text-gray-600">No assignments yet</p>
              </div>
            )}
          </div>
        )}

        {activeTab === 'reports' && (
          <div className="space-y-6">
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-4">
              <p className="text-sm text-blue-900">
                Showing reports for: <span className="font-bold">{selectedBusinessId === 'all' ? 'All Businesses' : businesses.find(b => b.id === selectedBusinessId)?.name || 'Unknown'}</span>
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-600">Total Assets</p>
                    <p className="text-3xl font-bold text-gray-900 mt-2">{stats.totalAssets}</p>
                  </div>
                  <div className="p-3 bg-blue-100 rounded-full">
                    <Package className="h-8 w-8 text-blue-600" />
                  </div>
                </div>
              </div>

              <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-600">Total Value</p>
                    <p className="text-3xl font-bold text-gray-900 mt-2">£{stats.totalValue.toFixed(2)}</p>
                    <p className="text-xs text-gray-500 mt-1">Avg: £{stats.averageValue.toFixed(2)}</p>
                  </div>
                  <div className="p-3 bg-green-100 rounded-full">
                    <DollarSign className="h-8 w-8 text-green-600" />
                  </div>
                </div>
              </div>

              <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-600">In Use</p>
                    <p className="text-3xl font-bold text-blue-600 mt-2">{stats.inUse}</p>
                    <p className="text-xs text-gray-500 mt-1">{((stats.inUse / (stats.totalAssets || 1)) * 100).toFixed(0)}% of total</p>
                  </div>
                  <div className="p-3 bg-blue-100 rounded-full">
                    <Users className="h-8 w-8 text-blue-600" />
                  </div>
                </div>
              </div>

              <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-600">Available</p>
                    <p className="text-3xl font-bold text-green-600 mt-2">{stats.available}</p>
                    <p className="text-xs text-gray-500 mt-1">{((stats.available / (stats.totalAssets || 1)) * 100).toFixed(0)}% of total</p>
                  </div>
                  <div className="p-3 bg-green-100 rounded-full">
                    <Check className="h-8 w-8 text-green-600" />
                  </div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-600">Maintenance</p>
                    <p className="text-3xl font-bold text-yellow-600 mt-2">{stats.maintenance}</p>
                  </div>
                  <div className="p-3 bg-yellow-100 rounded-full">
                    <Wrench className="h-8 w-8 text-yellow-600" />
                  </div>
                </div>
              </div>

              <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-600">Retired</p>
                    <p className="text-3xl font-bold text-gray-600 mt-2">{stats.retired}</p>
                  </div>
                  <div className="p-3 bg-gray-100 rounded-full">
                    <Archive className="h-8 w-8 text-gray-600" />
                  </div>
                </div>
              </div>

              <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-600">Lost</p>
                    <p className="text-3xl font-bold text-red-600 mt-2">{stats.lost}</p>
                  </div>
                  <div className="p-3 bg-red-100 rounded-full">
                    <AlertTriangle className="h-8 w-8 text-red-600" />
                  </div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
                <h3 className="text-lg font-bold text-gray-900 mb-4">Status Breakdown</h3>
                <div className="space-y-3">
                  {STATUS_OPTIONS.map(status => {
                    const count = filteredAssets.filter(a => a.status === status).length;
                    const percentage = stats.totalAssets > 0 ? (count / stats.totalAssets) * 100 : 0;

                    return (
                      <div key={status} className="flex items-center gap-4">
                        <span className={`px-2 py-1 rounded-full text-xs font-medium ${getStatusColor(status)} w-24 text-center`}>
                          {status}
                        </span>
                        <div className="flex-1 bg-gray-200 rounded-full h-4">
                          <div
                            className={`h-4 rounded-full ${
                              status === 'Available' ? 'bg-green-500' :
                              status === 'In Use' ? 'bg-blue-500' :
                              status === 'Maintenance' ? 'bg-yellow-500' :
                              status === 'Retired' ? 'bg-gray-500' : 'bg-red-500'
                            }`}
                            style={{ width: `${percentage}%` }}
                          />
                        </div>
                        <span className="text-sm font-medium text-gray-600 w-16 text-right">{count} ({percentage.toFixed(0)}%)</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
                <h3 className="text-lg font-bold text-gray-900 mb-4">Condition Breakdown</h3>
                <div className="space-y-3">
                  <div className="flex items-center justify-between p-3 bg-green-50 rounded-lg">
                    <span className="text-sm font-medium text-green-900">Excellent</span>
                    <span className="font-bold text-green-600">{stats.excellent}</span>
                  </div>
                  <div className="flex items-center justify-between p-3 bg-blue-50 rounded-lg">
                    <span className="text-sm font-medium text-blue-900">Good</span>
                    <span className="font-bold text-blue-600">{stats.good}</span>
                  </div>
                  <div className="flex items-center justify-between p-3 bg-yellow-50 rounded-lg">
                    <span className="text-sm font-medium text-yellow-900">Fair</span>
                    <span className="font-bold text-yellow-600">{stats.fair}</span>
                  </div>
                  <div className="flex items-center justify-between p-3 bg-red-50 rounded-lg">
                    <span className="text-sm font-medium text-red-900">Poor</span>
                    <span className="font-bold text-red-600">{stats.poor}</span>
                  </div>
                </div>
              </div>

              <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
                <h3 className="text-lg font-bold text-gray-900 mb-4">Category Breakdown</h3>
                <div className="space-y-2">
                  {categories
                    .filter(c => selectedBusinessId === 'all' || c.business_id === selectedBusinessId)
                    .map(category => {
                      const count = filteredAssets.filter(a => a.category_id === category.id).length;
                      if (count === 0) return null;
                      return (
                        <div key={category.id} className="flex items-center justify-between p-2 bg-gray-50 rounded">
                          <div className="flex items-center gap-2">
                            <div className="h-6 w-6 bg-gray-100 rounded flex items-center justify-center">
                              {CATEGORY_ICONS[category.icon] || <Package className="h-3 w-3" />}
                            </div>
                            <span className="text-sm font-medium text-gray-900">{category.name}</span>
                          </div>
                          <span className="text-sm font-bold text-gray-600">{count}</span>
                        </div>
                      );
                    })}
                  {categories.filter(c => selectedBusinessId === 'all' || c.business_id === selectedBusinessId).every(c => filteredAssets.filter(a => a.category_id === c.id).length === 0) && (
                    <p className="text-sm text-gray-500 text-center py-4">No assets by category</p>
                  )}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
                <h3 className="text-lg font-bold text-gray-900 mb-4">Location Breakdown</h3>
                <div className="space-y-2">
                  {locations
                    .filter(l => selectedBusinessId === 'all' || l.business_id === selectedBusinessId)
                    .map(location => {
                      const count = filteredAssets.filter(a => a.location_id === location.id).length;
                      if (count === 0) return null;
                      return (
                        <div key={location.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                          <div className="flex items-center gap-2">
                            <MapPin className="h-4 w-4 text-gray-400" />
                            <span className="text-sm font-medium text-gray-900">{location.name}</span>
                          </div>
                          <span className="text-sm font-bold text-gray-600">{count} assets</span>
                        </div>
                      );
                    })}
                  {locations.filter(l => selectedBusinessId === 'all' || l.business_id === selectedBusinessId).every(l => filteredAssets.filter(a => a.location_id === l.id).length === 0) && (
                    <p className="text-sm text-gray-500 text-center py-4">No assets by location</p>
                  )}
                </div>
              </div>

              <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
                <h3 className="text-lg font-bold text-gray-900 mb-4">Assets by Business</h3>
                <div className="space-y-3">
                  {(selectedBusinessId === 'all' ? businesses : businesses.filter(b => b.id === selectedBusinessId)).map(business => {
                    const count = filteredAssets.filter(a => a.business_id === business.id).length;
                    const value = filteredAssets
                      .filter(a => a.business_id === business.id)
                      .reduce((sum, a) => sum + (a.purchase_price || 0), 0);

                    return (
                      <div key={business.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                        <div className="flex items-center gap-3">
                          <span className="font-mono text-xs bg-blue-100 text-blue-600 px-2 py-1 rounded">
                            {business.id_prefix}
                          </span>
                          <span className="font-medium text-gray-900">{business.name}</span>
                        </div>
                        <div className="text-right">
                          <p className="font-bold text-gray-900">{count} assets</p>
                          <p className="text-sm text-gray-600">£{value.toFixed(2)}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {stats.warrantyExpiring > 0 && (
              <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-6">
                <div className="flex items-center gap-3 mb-4">
                  <AlertTriangle className="h-6 w-6 text-yellow-600" />
                  <h3 className="text-lg font-bold text-yellow-800">
                    Warranty Expiring Soon ({stats.warrantyExpiring})
                  </h3>
                </div>
                <div className="space-y-2">
                  {filteredAssets
                    .filter(a => {
                      if (!a.warranty_expiry) return false;
                      const expiry = new Date(a.warranty_expiry);
                      const thirtyDays = new Date();
                      thirtyDays.setDate(thirtyDays.getDate() + 30);
                      return expiry <= thirtyDays && expiry >= new Date();
                    })
                    .map(asset => (
                      <div key={asset.id} className="flex items-center justify-between p-3 bg-white rounded-lg">
                        <div>
                          <span className="font-mono font-bold text-blue-600">{asset.asset_tag}</span>
                          <span className="ml-2 text-gray-900">{asset.name}</span>
                        </div>
                        <span className="text-yellow-600 font-medium">
                          Expires: {new Date(asset.warranty_expiry!).toLocaleDateString()}
                        </span>
                      </div>
                    ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {showBusinessModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6 border-b border-gray-200">
              <h2 className="text-2xl font-bold text-gray-900">Add New Business</h2>
            </div>
            <div className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Business Name *</label>
                  <input
                    type="text"
                    value={newBusiness.name}
                    onChange={(e) => setNewBusiness({ ...newBusiness, name: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    placeholder="MMB Robotics"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">ID Prefix *</label>
                  <input
                    type="text"
                    value={newBusiness.id_prefix}
                    onChange={(e) => setNewBusiness({ ...newBusiness, id_prefix: e.target.value.toUpperCase() })}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 font-mono"
                    placeholder="MMB"
                    maxLength={10}
                  />
                  <p className="text-xs text-gray-500 mt-1">Asset tags will be: {newBusiness.id_prefix || 'XXX'}-0001</p>
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Contact Person</label>
                <input
                  type="text"
                  value={newBusiness.contact_person}
                  onChange={(e) => setNewBusiness({ ...newBusiness, contact_person: e.target.value })}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Email</label>
                  <input
                    type="email"
                    value={newBusiness.contact_email}
                    onChange={(e) => setNewBusiness({ ...newBusiness, contact_email: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Phone</label>
                  <input
                    type="tel"
                    value={newBusiness.contact_phone}
                    onChange={(e) => setNewBusiness({ ...newBusiness, contact_phone: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Address</label>
                <textarea
                  value={newBusiness.address}
                  onChange={(e) => setNewBusiness({ ...newBusiness, address: e.target.value })}
                  rows={3}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>
            <div className="p-6 border-t border-gray-200 flex justify-end gap-3">
              <button
                onClick={() => setShowBusinessModal(false)}
                className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                onClick={handleAddBusiness}
                disabled={!newBusiness.name || !newBusiness.id_prefix || saving === 'business'}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 flex items-center gap-2"
              >
                {saving === 'business' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
                Add Business
              </button>
            </div>
          </div>
        </div>
      )}

      {showCategoryModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-lg w-full">
            <div className="p-6 border-b border-gray-200">
              <h2 className="text-2xl font-bold text-gray-900">Add New Category</h2>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Business *</label>
                <select
                  value={newCategory.business_id}
                  onChange={(e) => setNewCategory({ ...newCategory, business_id: e.target.value })}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">Select Business</option>
                  {businesses.map(b => (
                    <option key={b.id} value={b.id}>{b.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Category Name *</label>
                <input
                  type="text"
                  value={newCategory.name}
                  onChange={(e) => setNewCategory({ ...newCategory, name: e.target.value })}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  placeholder="e.g., Computers, Furniture, Vehicles"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Icon</label>
                <div className="grid grid-cols-5 gap-2">
                  {Object.entries(CATEGORY_ICONS).map(([name, icon]) => (
                    <button
                      key={name}
                      onClick={() => setNewCategory({ ...newCategory, icon: name })}
                      className={`p-3 rounded-lg border-2 flex items-center justify-center ${
                        newCategory.icon === name
                          ? 'border-blue-500 bg-blue-50'
                          : 'border-gray-200 hover:border-gray-300'
                      }`}
                    >
                      {icon}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Description</label>
                <textarea
                  value={newCategory.description}
                  onChange={(e) => setNewCategory({ ...newCategory, description: e.target.value })}
                  rows={2}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>
            <div className="p-6 border-t border-gray-200 flex justify-end gap-3">
              <button onClick={() => setShowCategoryModal(false)} className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50">Cancel</button>
              <button
                onClick={handleAddCategory}
                disabled={!newCategory.business_id || !newCategory.name || saving === 'category'}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 flex items-center gap-2"
              >
                {saving === 'category' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
                Add Category
              </button>
            </div>
          </div>
        </div>
      )}

      {showLocationModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-lg w-full">
            <div className="p-6 border-b border-gray-200">
              <h2 className="text-2xl font-bold text-gray-900">Add New Location</h2>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Business *</label>
                <select
                  value={newLocation.business_id}
                  onChange={(e) => setNewLocation({ ...newLocation, business_id: e.target.value })}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">Select Business</option>
                  {businesses.map(b => (
                    <option key={b.id} value={b.id}>{b.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Location Name *</label>
                <input
                  type="text"
                  value={newLocation.name}
                  onChange={(e) => setNewLocation({ ...newLocation, name: e.target.value })}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  placeholder="e.g., Main Office, Warehouse A"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Address</label>
                <textarea
                  value={newLocation.address}
                  onChange={(e) => setNewLocation({ ...newLocation, address: e.target.value })}
                  rows={2}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Description</label>
                <textarea
                  value={newLocation.description}
                  onChange={(e) => setNewLocation({ ...newLocation, description: e.target.value })}
                  rows={2}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>
            <div className="p-6 border-t border-gray-200 flex justify-end gap-3">
              <button onClick={() => setShowLocationModal(false)} className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50">Cancel</button>
              <button
                onClick={handleAddLocation}
                disabled={!newLocation.business_id || !newLocation.name || saving === 'location'}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 flex items-center gap-2"
              >
                {saving === 'location' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
                Add Location
              </button>
            </div>
          </div>
        </div>
      )}

      {showAssetModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-4xl w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6 border-b border-gray-200">
              <h2 className="text-2xl font-bold text-gray-900">Add New Asset</h2>
            </div>
            <div className="p-6 space-y-4">
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Business *</label>
                  <select
                    value={newAsset.business_id}
                    onChange={(e) => setNewAsset({ ...newAsset, business_id: e.target.value, category_id: '', location_id: '' })}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="">Select Business</option>
                    {businesses.map(b => (
                      <option key={b.id} value={b.id}>{b.name} ({b.id_prefix})</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Category</label>
                  <select
                    value={newAsset.category_id}
                    onChange={(e) => setNewAsset({ ...newAsset, category_id: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    disabled={!newAsset.business_id}
                  >
                    <option value="">Select Category</option>
                    {categories
                      .filter(c => c.business_id === newAsset.business_id)
                      .map(c => (
                        <option key={c.id} value={c.id}>{c.name}</option>
                      ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Location</label>
                  <select
                    value={newAsset.location_id}
                    onChange={(e) => setNewAsset({ ...newAsset, location_id: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    disabled={!newAsset.business_id}
                  >
                    <option value="">Select Location</option>
                    {locations
                      .filter(l => l.business_id === newAsset.business_id)
                      .map(l => (
                        <option key={l.id} value={l.id}>{l.name}</option>
                      ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Asset Name *</label>
                <input
                  type="text"
                  value={newAsset.name}
                  onChange={(e) => setNewAsset({ ...newAsset, name: e.target.value })}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  placeholder="e.g., Dell Laptop XPS 15"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Description</label>
                <textarea
                  value={newAsset.description}
                  onChange={(e) => setNewAsset({ ...newAsset, description: e.target.value })}
                  rows={2}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Serial Number</label>
                  <input
                    type="text"
                    value={newAsset.serial_number}
                    onChange={(e) => setNewAsset({ ...newAsset, serial_number: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Model</label>
                  <input
                    type="text"
                    value={newAsset.model}
                    onChange={(e) => setNewAsset({ ...newAsset, model: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Manufacturer</label>
                  <input
                    type="text"
                    value={newAsset.manufacturer}
                    onChange={(e) => setNewAsset({ ...newAsset, manufacturer: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>
              <div className="grid grid-cols-4 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Purchase Date</label>
                  <input
                    type="date"
                    value={newAsset.purchase_date}
                    onChange={(e) => setNewAsset({ ...newAsset, purchase_date: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Purchase Price</label>
                  <div className="flex">
                    <select
                      value={newAsset.currency}
                      onChange={(e) => setNewAsset({ ...newAsset, currency: e.target.value })}
                      className="px-3 py-2 border border-r-0 border-gray-300 rounded-l-lg bg-gray-50"
                    >
                      <option value="GBP">£</option>
                      <option value="USD">$</option>
                      <option value="EUR">€</option>
                    </select>
                    <input
                      type="number"
                      step="0.01"
                      value={newAsset.purchase_price}
                      onChange={(e) => setNewAsset({ ...newAsset, purchase_price: parseFloat(e.target.value) || 0 })}
                      className="flex-1 px-4 py-2 border border-gray-300 rounded-r-lg focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Warranty Expiry</label>
                  <input
                    type="date"
                    value={newAsset.warranty_expiry}
                    onChange={(e) => setNewAsset({ ...newAsset, warranty_expiry: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Condition</label>
                  <select
                    value={newAsset.condition}
                    onChange={(e) => setNewAsset({ ...newAsset, condition: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  >
                    {CONDITION_OPTIONS.map(c => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Notes</label>
                <textarea
                  value={newAsset.notes}
                  onChange={(e) => setNewAsset({ ...newAsset, notes: e.target.value })}
                  rows={2}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>
            <div className="p-6 border-t border-gray-200 flex justify-end gap-3">
              <button onClick={() => setShowAssetModal(false)} className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50">Cancel</button>
              <button
                onClick={handleAddAsset}
                disabled={!newAsset.business_id || !newAsset.name || saving === 'asset'}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 flex items-center gap-2"
              >
                {saving === 'asset' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
                Add Asset
              </button>
            </div>
          </div>
        </div>
      )}

      {showAssignModal && selectedAssetForAssign && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-lg w-full">
            <div className="p-6 border-b border-gray-200">
              <h2 className="text-2xl font-bold text-gray-900">Assign Asset</h2>
              <p className="text-gray-600 mt-1">
                <span className="font-mono font-bold text-blue-600">{selectedAssetForAssign.asset_tag}</span>
                {' - '}{selectedAssetForAssign.name}
              </p>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Assign To *</label>
                <input
                  type="text"
                  value={newAssignment.assigned_to_name}
                  onChange={(e) => setNewAssignment({ ...newAssignment, assigned_to_name: e.target.value })}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  placeholder="Person or department name"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Email</label>
                <input
                  type="email"
                  value={newAssignment.assigned_to_email}
                  onChange={(e) => setNewAssignment({ ...newAssignment, assigned_to_email: e.target.value })}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Assigned Date</label>
                  <input
                    type="date"
                    value={newAssignment.assigned_date}
                    onChange={(e) => setNewAssignment({ ...newAssignment, assigned_date: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Expected Return</label>
                  <input
                    type="date"
                    value={newAssignment.expected_return_date}
                    onChange={(e) => setNewAssignment({ ...newAssignment, expected_return_date: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Notes</label>
                <textarea
                  value={newAssignment.notes}
                  onChange={(e) => setNewAssignment({ ...newAssignment, notes: e.target.value })}
                  rows={2}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>
            <div className="p-6 border-t border-gray-200 flex justify-end gap-3">
              <button
                onClick={() => { setShowAssignModal(false); setSelectedAssetForAssign(null); }}
                className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                onClick={handleAssignAsset}
                disabled={!newAssignment.assigned_to_name || saving === 'assignment'}
                className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 flex items-center gap-2"
              >
                {saving === 'assignment' ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />}
                Assign Asset
              </button>
            </div>
          </div>
        </div>
      )}

      {showQRModal && selectedAssetForQR && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full">
            <div className="p-6 border-b border-gray-200">
              <h2 className="text-2xl font-bold text-gray-900">Asset QR Code</h2>
            </div>
            <div className="p-6 flex flex-col items-center">
              <div id="qr-download-container" className="bg-white p-4 border-2 border-gray-200 rounded-lg mb-4 flex flex-col items-center">
                <QRCodeSVG
                  value={`ASSET:${selectedAssetForQR.asset_tag}|${selectedAssetForQR.name}|${selectedAssetForQR.serial_number || 'N/A'}`}
                  size={200}
                  level="H"
                  includeMargin
                />
                <p className="font-mono text-lg font-bold text-black mt-2">{selectedAssetForQR.asset_tag}</p>
              </div>
              <div className="text-center mb-4">
                <p className="text-gray-600">{selectedAssetForQR.name}</p>
                {selectedAssetForQR.serial_number && (
                  <p className="text-sm text-gray-500">SN: {selectedAssetForQR.serial_number}</p>
                )}
              </div>
              <button
                onClick={async () => {
                  const container = document.getElementById('qr-download-container');
                  if (!container) return;

                  const targetWidthPx = 591;
                  const scale = targetWidthPx / container.offsetWidth;

                  const html2canvas = (await import('html2canvas')).default;
                  const canvas = await html2canvas(container, {
                    scale: scale,
                    backgroundColor: '#ffffff',
                    useCORS: true,
                  });

                  const a = document.createElement('a');
                  a.download = `${selectedAssetForQR.asset_tag}-qr.png`;
                  a.href = canvas.toDataURL('image/png');
                  a.click();
                }}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 flex items-center gap-2"
              >
                <Download className="h-4 w-4" />
                Download QR Code
              </button>
            </div>
            <div className="p-6 border-t border-gray-200 flex justify-end">
              <button
                onClick={() => { setShowQRModal(false); setSelectedAssetForQR(null); }}
                className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {showHistoryModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6 border-b border-gray-200">
              <h2 className="text-2xl font-bold text-gray-900">Asset History</h2>
            </div>
            <div className="p-6">
              {selectedAssetHistory.length === 0 ? (
                <p className="text-center text-gray-600 py-8">No history available</p>
              ) : (
                <div className="space-y-4">
                  {selectedAssetHistory.map(entry => (
                    <div key={entry.id} className="border-l-4 border-blue-500 pl-4 py-2">
                      <div className="flex items-center justify-between">
                        <span className="font-medium text-gray-900">{entry.action}</span>
                        <span className="text-sm text-gray-500">
                          {new Date(entry.performed_at).toLocaleString()}
                        </span>
                      </div>
                      {entry.details && Object.keys(entry.details).length > 0 && (
                        <pre className="mt-2 text-xs text-gray-600 bg-gray-50 p-2 rounded overflow-x-auto">
                          {JSON.stringify(entry.details, null, 2)}
                        </pre>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div className="p-6 border-t border-gray-200 flex justify-end">
              <button
                onClick={() => { setShowHistoryModal(false); setSelectedAssetHistory([]); }}
                className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {editingAsset && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-4xl w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6 border-b border-gray-200">
              <h2 className="text-2xl font-bold text-gray-900">Edit Asset</h2>
              <p className="text-gray-600 font-mono">{editingAsset.asset_tag}</p>
            </div>
            <div className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Category</label>
                  <select
                    value={editingAsset.category_id || ''}
                    onChange={(e) => setEditingAsset({ ...editingAsset, category_id: e.target.value || null })}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="">No Category</option>
                    {categories
                      .filter(c => c.business_id === editingAsset.business_id)
                      .map(c => (
                        <option key={c.id} value={c.id}>{c.name}</option>
                      ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Location</label>
                  <select
                    value={editingAsset.location_id || ''}
                    onChange={(e) => setEditingAsset({ ...editingAsset, location_id: e.target.value || null })}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="">No Location</option>
                    {locations
                      .filter(l => l.business_id === editingAsset.business_id)
                      .map(l => (
                        <option key={l.id} value={l.id}>{l.name}</option>
                      ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Asset Name</label>
                <input
                  type="text"
                  value={editingAsset.name}
                  onChange={(e) => setEditingAsset({ ...editingAsset, name: e.target.value })}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Serial Number</label>
                  <input
                    type="text"
                    value={editingAsset.serial_number}
                    onChange={(e) => setEditingAsset({ ...editingAsset, serial_number: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Model</label>
                  <input
                    type="text"
                    value={editingAsset.model}
                    onChange={(e) => setEditingAsset({ ...editingAsset, model: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Manufacturer</label>
                  <input
                    type="text"
                    value={editingAsset.manufacturer}
                    onChange={(e) => setEditingAsset({ ...editingAsset, manufacturer: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Status</label>
                  <select
                    value={editingAsset.status}
                    onChange={(e) => setEditingAsset({ ...editingAsset, status: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  >
                    {STATUS_OPTIONS.map(s => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Condition</label>
                  <select
                    value={editingAsset.condition}
                    onChange={(e) => setEditingAsset({ ...editingAsset, condition: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  >
                    {CONDITION_OPTIONS.map(c => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Notes</label>
                <textarea
                  value={editingAsset.notes}
                  onChange={(e) => setEditingAsset({ ...editingAsset, notes: e.target.value })}
                  rows={3}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>
            <div className="p-6 border-t border-gray-200 flex justify-end gap-3">
              <button
                onClick={() => setEditingAsset(null)}
                className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                onClick={() => handleUpdateAsset(editingAsset)}
                disabled={saving === editingAsset.id}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 flex items-center gap-2"
              >
                {saving === editingAsset.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                Save Changes
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AssetManagement;
