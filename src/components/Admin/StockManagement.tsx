import React, { useState, useEffect, useCallback } from 'react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import {
  Package, Plus, Search, Filter, Download, Upload, RefreshCw,
  Trash2, Edit2, Save, X, ChevronUp, ChevronDown, Building2,
  TrendingUp, TrendingDown, AlertTriangle, ExternalLink, Image as ImageIcon,
  FileSpreadsheet, BarChart3, DollarSign, Loader2, Check, Copy
} from 'lucide-react';

interface Company {
  id: string;
  name: string;
  contact_person: string;
  email: string;
  phone: string;
  address: string;
  notes: string;
  logo_url: string | null;
  created_at: string;
  updated_at: string;
}

interface StockItem {
  id: string;
  company_id: string | null;
  stock_type: string;
  product_name: string;
  product_description: string;
  sku: string;
  quantity: number;
  reorder_level: number;
  unit: string;
  supplier_name: string;
  supplier_cost: number;
  selling_price: number;
  currency: string;
  supplier_url: string;
  product_image_url: string | null;
  import_source_url: string | null;
  last_imported_at: string | null;
  product_metadata: any;
  dimensions: string;
  weight: number | null;
  last_stock_check: string | null;
  created_at: string;
  updated_at: string;
  companies?: Company;
}

interface StockStats {
  totalValue: number;
  totalItems: number;
  lowStockCount: number;
  outOfStockCount: number;
  totalProfit: number;
  averageMargin: number;
}

const StockManagement: React.FC = () => {
  const { profile } = useAuth();
  const [companies, setCompanies] = useState<Company[]>([]);
  const [stockItems, setStockItems] = useState<StockItem[]>([]);
  const [filteredItems, setFilteredItems] = useState<StockItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);

  const [selectedCompanyId, setSelectedCompanyId] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [sortColumn, setSortColumn] = useState<keyof StockItem>('product_name');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');

  const [showCompanyModal, setShowCompanyModal] = useState(false);
  const [showItemModal, setShowItemModal] = useState(false);
  const [showReportingView, setShowReportingView] = useState(false);
  const [editingItem, setEditingItem] = useState<StockItem | null>(null);
  const [editingCompany, setEditingCompany] = useState<Company | null>(null);

  const [selectedItems, setSelectedItems] = useState<Set<string>>(new Set());
  const [uploadingImage, setUploadingImage] = useState<string | null>(null);

  const [localEdits, setLocalEdits] = useState<Record<string, Partial<StockItem>>>({});
  const [saveTimers, setSaveTimers] = useState<Record<string, NodeJS.Timeout>>({});

  const [stockStats, setStockStats] = useState<StockStats>({
    totalValue: 0,
    totalItems: 0,
    lowStockCount: 0,
    outOfStockCount: 0,
    totalProfit: 0,
    averageMargin: 0,
  });

  const [newCompany, setNewCompany] = useState({
    name: '',
    contact_person: '',
    email: '',
    phone: '',
    address: '',
    notes: '',
  });

  const [newItem, setNewItem] = useState({
    company_id: '',
    stock_type: '',
    product_name: '',
    product_description: '',
    sku: '',
    quantity: 0,
    reorder_level: 0,
    unit: 'pcs',
    supplier_name: '',
    supplier_cost: 0,
    selling_price: 0,
    currency: 'GBP',
    supplier_url: '',
    dimensions: '',
    weight: 0,
  });

  useEffect(() => {
    fetchData();

    return () => {
      Object.values(saveTimers).forEach(timer => clearTimeout(timer));
    };
  }, []);

  useEffect(() => {
    filterAndSortItems();
  }, [stockItems, selectedCompanyId, searchTerm, sortColumn, sortDirection]);

  useEffect(() => {
    calculateStats();
  }, [filteredItems]);

  const fetchData = async () => {
    try {
      setLoading(true);

      const [companiesResult, stockResult] = await Promise.all([
        supabase.from('companies').select('*').order('name'),
        supabase.from('stock_items').select(`
          *,
          companies(*)
        `).order('product_name'),
      ]);

      if (companiesResult.error) throw companiesResult.error;
      if (stockResult.error) throw stockResult.error;

      setCompanies(companiesResult.data || []);
      setStockItems(stockResult.data || []);
    } catch (error: any) {
      console.error('Error fetching data:', error);
      alert('Failed to load data: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  const filterAndSortItems = () => {
    let filtered = [...stockItems];

    if (selectedCompanyId !== 'all') {
      filtered = filtered.filter(item => item.company_id === selectedCompanyId);
    }

    if (searchTerm) {
      const search = searchTerm.toLowerCase();
      filtered = filtered.filter(item =>
        item.product_name.toLowerCase().includes(search) ||
        item.product_description.toLowerCase().includes(search) ||
        item.sku.toLowerCase().includes(search) ||
        item.supplier_name.toLowerCase().includes(search) ||
        item.stock_type.toLowerCase().includes(search)
      );
    }

    filtered.sort((a, b) => {
      const aVal = a[sortColumn];
      const bVal = b[sortColumn];

      if (aVal === null || aVal === undefined) return 1;
      if (bVal === null || bVal === undefined) return -1;

      if (typeof aVal === 'string' && typeof bVal === 'string') {
        return sortDirection === 'asc'
          ? aVal.localeCompare(bVal)
          : bVal.localeCompare(aVal);
      }

      return sortDirection === 'asc'
        ? (aVal > bVal ? 1 : -1)
        : (bVal > aVal ? 1 : -1);
    });

    setFilteredItems(filtered);
  };

  const calculateStats = () => {
    const stats = filteredItems.reduce((acc, item) => {
      const itemValue = item.quantity * item.supplier_cost;
      const itemProfit = item.quantity * (item.selling_price - item.supplier_cost);
      const margin = item.selling_price > 0
        ? ((item.selling_price - item.supplier_cost) / item.selling_price) * 100
        : 0;

      return {
        totalValue: acc.totalValue + itemValue,
        totalItems: acc.totalItems + item.quantity,
        lowStockCount: acc.lowStockCount + (item.quantity <= item.reorder_level && item.quantity > 0 ? 1 : 0),
        outOfStockCount: acc.outOfStockCount + (item.quantity === 0 ? 1 : 0),
        totalProfit: acc.totalProfit + itemProfit,
        averageMargin: acc.averageMargin + margin,
      };
    }, {
      totalValue: 0,
      totalItems: 0,
      lowStockCount: 0,
      outOfStockCount: 0,
      totalProfit: 0,
      averageMargin: 0,
    });

    stats.averageMargin = filteredItems.length > 0 ? stats.averageMargin / filteredItems.length : 0;
    setStockStats(stats);
  };

  const handleSort = (column: keyof StockItem) => {
    if (sortColumn === column) {
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setSortColumn(column);
      setSortDirection('asc');
    }
  };

  const handleAddCompany = async () => {
    try {
      setSaving('company');

      const { data: sessionData } = await supabase.auth.getSession();
      if (!sessionData.session) {
        throw new Error('You must be logged in to add a company. Please log out and log back in.');
      }

      const { data, error } = await supabase
        .from('companies')
        .insert([newCompany])
        .select()
        .single();

      if (error) {
        console.error('Company insert error:', error);
        if (error.code === '42501' || error.message.includes('policy')) {
          throw new Error('Permission denied. Please log out and log back in to refresh your admin permissions.');
        }
        throw error;
      }

      setCompanies([...companies, data]);
      setShowCompanyModal(false);
      setNewCompany({
        name: '',
        contact_person: '',
        email: '',
        phone: '',
        address: '',
        notes: '',
      });
    } catch (error: any) {
      console.error('Add company error:', error);
      alert('Failed to add company: ' + error.message);
    } finally {
      setSaving(null);
    }
  };

  const handleAddStockItem = async () => {
    try {
      setSaving('item');
      const { data, error } = await supabase
        .from('stock_items')
        .insert([newItem])
        .select(`
          *,
          companies(*)
        `)
        .single();

      if (error) throw error;

      setStockItems([...stockItems, data]);
      setShowItemModal(false);
      setNewItem({
        company_id: '',
        stock_type: '',
        product_name: '',
        product_description: '',
        sku: '',
        quantity: 0,
        reorder_level: 0,
        unit: 'pcs',
        supplier_name: '',
        supplier_cost: 0,
        selling_price: 0,
        currency: 'GBP',
        supplier_url: '',
        dimensions: '',
        weight: 0,
      });
    } catch (error: any) {
      alert('Failed to add stock item: ' + error.message);
    } finally {
      setSaving(null);
    }
  };

  const handleUpdateStockItem = async (itemId: string, updates: Partial<StockItem>) => {
    try {
      setSaving(itemId);
      const { error } = await supabase
        .from('stock_items')
        .update(updates)
        .eq('id', itemId);

      if (error) throw error;

      setStockItems(stockItems.map(item =>
        item.id === itemId ? { ...item, ...updates } : item
      ));

      setLocalEdits(prev => {
        const newEdits = { ...prev };
        delete newEdits[itemId];
        return newEdits;
      });
    } catch (error: any) {
      alert('Failed to update item: ' + error.message);
    } finally {
      setSaving(null);
    }
  };

  const handleFieldChange = (itemId: string, field: keyof StockItem, value: any) => {
    setLocalEdits(prev => ({
      ...prev,
      [itemId]: {
        ...prev[itemId],
        [field]: value,
      }
    }));

    setStockItems(stockItems.map(item =>
      item.id === itemId ? { ...item, [field]: value } : item
    ));

    if (saveTimers[itemId]) {
      clearTimeout(saveTimers[itemId]);
    }

    const timer = setTimeout(() => {
      const updates = localEdits[itemId] || {};
      updates[field] = value;
      handleUpdateStockItem(itemId, updates);
    }, 1000);

    setSaveTimers(prev => ({
      ...prev,
      [itemId]: timer,
    }));
  };

  const handleFieldBlur = (itemId: string) => {
    if (saveTimers[itemId]) {
      clearTimeout(saveTimers[itemId]);
    }

    const updates = localEdits[itemId];
    if (updates && Object.keys(updates).length > 0) {
      handleUpdateStockItem(itemId, updates);
    }
  };

  const handleDeleteStockItem = async (itemId: string) => {
    if (!confirm('Are you sure you want to delete this item?')) return;

    try {
      const { error } = await supabase
        .from('stock_items')
        .delete()
        .eq('id', itemId);

      if (error) throw error;

      setStockItems(stockItems.filter(item => item.id !== itemId));
      setSelectedItems(prev => {
        const newSet = new Set(prev);
        newSet.delete(itemId);
        return newSet;
      });
    } catch (error: any) {
      alert('Failed to delete item: ' + error.message);
    }
  };

  const handleImageUpload = async (itemId: string, file: File) => {
    try {
      const validTypes = ['image/jpeg', 'image/png'];
      if (!validTypes.includes(file.type)) {
        alert('Please upload a PNG or JPEG image only');
        return;
      }

      if (file.size > 5 * 1024 * 1024) {
        alert('Image must be smaller than 5MB');
        return;
      }

      setUploadingImage(itemId);

      const fileExt = file.type === 'image/png' ? 'png' : 'jpg';
      const fileName = `${itemId}-${Date.now()}.${fileExt}`;
      const filePath = `stock-items/${fileName}`;

      const { error: uploadError } = await supabase.storage
        .from('stock-images')
        .upload(filePath, file, { upsert: true });

      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage
        .from('stock-images')
        .getPublicUrl(filePath);

      await handleUpdateStockItem(itemId, { product_image_url: publicUrl });
    } catch (error: any) {
      alert('Failed to upload image: ' + error.message);
    } finally {
      setUploadingImage(null);
    }
  };

  const handleDuplicateStockItem = async (item: StockItem) => {
    try {
      setSaving('duplicate');
      const { data, error } = await supabase
        .from('stock_items')
        .insert([{
          company_id: item.company_id,
          stock_type: item.stock_type,
          product_name: `${item.product_name} (Copy)`,
          product_description: item.product_description,
          sku: `${item.sku}-COPY`,
          quantity: item.quantity,
          reorder_level: item.reorder_level,
          unit: item.unit,
          supplier_name: item.supplier_name,
          supplier_cost: item.supplier_cost,
          selling_price: item.selling_price,
          currency: item.currency,
          supplier_url: item.supplier_url,
          product_image_url: item.product_image_url,
          dimensions: item.dimensions,
          weight: item.weight,
        }])
        .select(`
          *,
          companies(*)
        `)
        .single();

      if (error) throw error;

      setStockItems([...stockItems, data]);
    } catch (error: any) {
      alert('Failed to duplicate item: ' + error.message);
    } finally {
      setSaving(null);
    }
  };

  const handleBulkDelete = async () => {
    if (selectedItems.size === 0) return;
    if (!confirm(`Delete ${selectedItems.size} selected items?`)) return;

    try {
      const { error } = await supabase
        .from('stock_items')
        .delete()
        .in('id', Array.from(selectedItems));

      if (error) throw error;

      setStockItems(stockItems.filter(item => !selectedItems.has(item.id)));
      setSelectedItems(new Set());
    } catch (error: any) {
      alert('Failed to delete items: ' + error.message);
    }
  };

  const exportToCSV = () => {
    const headers = [
      'Company', 'Type', 'Product Name', 'SKU', 'Quantity', 'Unit',
      'Reorder Level', 'Supplier', 'Supplier Cost', 'Selling Price',
      'Currency', 'Margin %', 'Supplier URL'
    ];

    const rows = filteredItems.map(item => {
      const margin = item.selling_price > 0
        ? (((item.selling_price - item.supplier_cost) / item.selling_price) * 100).toFixed(2)
        : '0';

      return [
        item.companies?.name || '',
        item.stock_type,
        item.product_name,
        item.sku,
        item.quantity,
        item.unit,
        item.reorder_level,
        item.supplier_name,
        item.supplier_cost,
        item.selling_price,
        item.currency,
        margin,
        item.supplier_url,
      ];
    });

    const csvContent = [
      headers.join(','),
      ...rows.map(row => row.map(cell => `"${cell}"`).join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `stock-inventory-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
  };

  const toggleItemSelection = (itemId: string) => {
    setSelectedItems(prev => {
      const newSet = new Set(prev);
      if (newSet.has(itemId)) {
        newSet.delete(itemId);
      } else {
        newSet.add(itemId);
      }
      return newSet;
    });
  };

  const calculateMargin = (cost: number, price: number): string => {
    if (price === 0) return '0';
    return (((price - cost) / price) * 100).toFixed(1);
  };

  const getStockStatusColor = (quantity: number, reorderLevel: number): string => {
    if (quantity === 0) return 'text-red-600 bg-red-50';
    if (quantity <= reorderLevel) return 'text-yellow-600 bg-yellow-50';
    return 'text-green-600 bg-green-50';
  };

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
              <Package className="h-8 w-8 text-blue-600" />
              Stock Management System
            </h1>
            <p className="text-gray-600 mt-1">Manage inventory, suppliers, and stock levels</p>
          </div>
          <div className="flex gap-3">
            <button
              onClick={() => setShowReportingView(!showReportingView)}
              className="px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 flex items-center gap-2"
            >
              <BarChart3 className="h-4 w-4" />
              {showReportingView ? 'Show Table' : 'Show Reports'}
            </button>
            <button
              onClick={() => setShowCompanyModal(true)}
              className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 flex items-center gap-2"
            >
              <Plus className="h-4 w-4" />
              Add Company
            </button>
            <button
              onClick={() => setShowItemModal(true)}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 flex items-center gap-2"
            >
              <Plus className="h-4 w-4" />
              Add Stock Item
            </button>
            <button
              onClick={fetchData}
              className="px-4 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700 flex items-center gap-2"
            >
              <RefreshCw className="h-4 w-4" />
              Refresh
            </button>
          </div>
        </div>

        {showReportingView ? (
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-600">Total Stock Value</p>
                    <p className="text-3xl font-bold text-gray-900 mt-2">
                      £{stockStats.totalValue.toFixed(2)}
                    </p>
                  </div>
                  <div className="p-3 bg-blue-100 rounded-full">
                    <DollarSign className="h-8 w-8 text-blue-600" />
                  </div>
                </div>
              </div>

              <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-600">Total Items in Stock</p>
                    <p className="text-3xl font-bold text-gray-900 mt-2">
                      {stockStats.totalItems}
                    </p>
                  </div>
                  <div className="p-3 bg-green-100 rounded-full">
                    <Package className="h-8 w-8 text-green-600" />
                  </div>
                </div>
              </div>

              <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-600">Average Margin</p>
                    <p className="text-3xl font-bold text-gray-900 mt-2">
                      {stockStats.averageMargin.toFixed(1)}%
                    </p>
                  </div>
                  <div className="p-3 bg-purple-100 rounded-full">
                    <TrendingUp className="h-8 w-8 text-purple-600" />
                  </div>
                </div>
              </div>

              <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-600">Potential Profit</p>
                    <p className="text-3xl font-bold text-gray-900 mt-2">
                      £{stockStats.totalProfit.toFixed(2)}
                    </p>
                  </div>
                  <div className="p-3 bg-green-100 rounded-full">
                    <TrendingUp className="h-8 w-8 text-green-600" />
                  </div>
                </div>
              </div>

              <div className="bg-white p-6 rounded-lg shadow-sm border border-yellow-300">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-600">Low Stock Items</p>
                    <p className="text-3xl font-bold text-yellow-600 mt-2">
                      {stockStats.lowStockCount}
                    </p>
                  </div>
                  <div className="p-3 bg-yellow-100 rounded-full">
                    <AlertTriangle className="h-8 w-8 text-yellow-600" />
                  </div>
                </div>
              </div>

              <div className="bg-white p-6 rounded-lg shadow-sm border border-red-300">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-600">Out of Stock</p>
                    <p className="text-3xl font-bold text-red-600 mt-2">
                      {stockStats.outOfStockCount}
                    </p>
                  </div>
                  <div className="p-3 bg-red-100 rounded-full">
                    <AlertTriangle className="h-8 w-8 text-red-600" />
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
              <h3 className="text-lg font-bold text-gray-900 mb-4">Stock by Company</h3>
              <div className="space-y-3">
                {companies.map(company => {
                  const companyItems = stockItems.filter(item => item.company_id === company.id);
                  const companyValue = companyItems.reduce((sum, item) =>
                    sum + (item.quantity * item.supplier_cost), 0
                  );
                  const companyQuantity = companyItems.reduce((sum, item) => sum + item.quantity, 0);

                  return (
                    <div key={company.id} className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                      <div className="flex items-center gap-3">
                        {company.logo_url ? (
                          <img src={company.logo_url} alt={company.name} className="h-10 w-10 object-contain rounded" />
                        ) : (
                          <div className="h-10 w-10 bg-gray-300 rounded flex items-center justify-center">
                            <Building2 className="h-5 w-5 text-gray-600" />
                          </div>
                        )}
                        <div>
                          <p className="font-medium text-gray-900">{company.name}</p>
                          <p className="text-sm text-gray-600">{companyItems.length} products</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="font-bold text-gray-900">£{companyValue.toFixed(2)}</p>
                        <p className="text-sm text-gray-600">{companyQuantity} units</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        ) : (
          <>
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 mb-6">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Select Company
                  </label>
                  <select
                    value={selectedCompanyId}
                    onChange={(e) => setSelectedCompanyId(e.target.value)}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  >
                    <option value="all">All Companies</option>
                    {companies.map(company => (
                      <option key={company.id} value={company.id}>
                        {company.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Search Products
                  </label>
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
                    <input
                      type="text"
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      placeholder="Search by name, SKU, supplier..."
                      className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    />
                  </div>
                </div>

                <div className="flex items-end gap-2">
                  <button
                    onClick={exportToCSV}
                    className="flex-1 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 flex items-center justify-center gap-2"
                  >
                    <Download className="h-4 w-4" />
                    Export CSV
                  </button>
                  {selectedItems.size > 0 && (
                    <button
                      onClick={handleBulkDelete}
                      className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 flex items-center gap-2"
                    >
                      <Trash2 className="h-4 w-4" />
                      Delete ({selectedItems.size})
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-4 py-3 text-left">
                        <input
                          type="checkbox"
                          checked={selectedItems.size === filteredItems.length && filteredItems.length > 0}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setSelectedItems(new Set(filteredItems.map(item => item.id)));
                            } else {
                              setSelectedItems(new Set());
                            }
                          }}
                          className="rounded border-gray-300"
                        />
                      </th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Image
                      </th>
                      {[
                        { key: 'product_name', label: 'Product Name' },
                        { key: 'stock_type', label: 'Type' },
                        { key: 'sku', label: 'SKU' },
                        { key: 'quantity', label: 'Qty' },
                        { key: 'unit', label: 'Unit' },
                        { key: 'reorder_level', label: 'Reorder' },
                        { key: 'supplier_name', label: 'Supplier' },
                        { key: 'supplier_cost', label: 'Cost' },
                        { key: 'selling_price', label: 'Price' },
                        { key: 'supplier_url', label: 'URL' },
                      ].map(({ key, label }) => (
                        <th
                          key={key}
                          onClick={() => handleSort(key as keyof StockItem)}
                          className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider cursor-pointer hover:bg-gray-100"
                        >
                          <div className="flex items-center gap-1">
                            {label}
                            {sortColumn === key && (
                              sortDirection === 'asc' ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />
                            )}
                          </div>
                        </th>
                      ))}
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Margin %
                      </th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {filteredItems.map((item) => (
                      <tr key={item.id} className="hover:bg-gray-50">
                        <td className="px-4 py-3">
                          <input
                            type="checkbox"
                            checked={selectedItems.has(item.id)}
                            onChange={() => toggleItemSelection(item.id)}
                            className="rounded border-gray-300"
                          />
                        </td>
                        <td className="px-4 py-3">
                          <div className="relative group">
                            {item.product_image_url ? (
                              <img
                                src={item.product_image_url}
                                alt={item.product_name}
                                className="h-12 w-12 object-cover rounded cursor-pointer"
                              />
                            ) : (
                              <div className="h-12 w-12 bg-gray-200 rounded flex items-center justify-center">
                                <ImageIcon className="h-6 w-6 text-gray-400" />
                              </div>
                            )}
                            <label className="absolute inset-0 flex items-center justify-center bg-black bg-opacity-50 opacity-0 group-hover:opacity-100 cursor-pointer rounded">
                              <input
                                type="file"
                                accept=".png,.jpg,.jpeg"
                                onChange={(e) => {
                                  const file = e.target.files?.[0];
                                  if (file) handleImageUpload(item.id, file);
                                }}
                                className="hidden"
                              />
                              {uploadingImage === item.id ? (
                                <Loader2 className="h-5 w-5 text-white animate-spin" />
                              ) : (
                                <Upload className="h-5 w-5 text-white" />
                              )}
                            </label>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <input
                            type="text"
                            value={item.product_name}
                            onChange={(e) => handleFieldChange(item.id, 'product_name', e.target.value)}
                            onBlur={() => handleFieldBlur(item.id)}
                            className="w-full px-2 py-1 border border-gray-300 rounded focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                          />
                        </td>
                        <td className="px-4 py-3">
                          <input
                            type="text"
                            value={item.stock_type}
                            onChange={(e) => handleFieldChange(item.id, 'stock_type', e.target.value)}
                            onBlur={() => handleFieldBlur(item.id)}
                            className="w-32 px-2 py-1 border border-gray-300 rounded focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                          />
                        </td>
                        <td className="px-4 py-3">
                          <input
                            type="text"
                            value={item.sku}
                            onChange={(e) => handleFieldChange(item.id, 'sku', e.target.value)}
                            onBlur={() => handleFieldBlur(item.id)}
                            className="w-32 px-2 py-1 border border-gray-300 rounded focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                          />
                        </td>
                        <td className="px-4 py-3">
                          <div className={`px-2 py-1 rounded ${getStockStatusColor(item.quantity, item.reorder_level)}`}>
                            <input
                              type="number"
                              value={item.quantity}
                              onChange={(e) => handleFieldChange(item.id, 'quantity', parseInt(e.target.value) || 0)}
                              onBlur={() => handleFieldBlur(item.id)}
                              className="w-20 bg-transparent text-center font-medium focus:outline-none"
                            />
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <input
                            type="text"
                            value={item.unit}
                            onChange={(e) => handleFieldChange(item.id, 'unit', e.target.value)}
                            onBlur={() => handleFieldBlur(item.id)}
                            className="w-20 px-2 py-1 border border-gray-300 rounded focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                          />
                        </td>
                        <td className="px-4 py-3">
                          <input
                            type="number"
                            value={item.reorder_level}
                            onChange={(e) => handleFieldChange(item.id, 'reorder_level', parseInt(e.target.value) || 0)}
                            onBlur={() => handleFieldBlur(item.id)}
                            className="w-20 px-2 py-1 border border-gray-300 rounded focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                          />
                        </td>
                        <td className="px-4 py-3">
                          <input
                            type="text"
                            value={item.supplier_name}
                            onChange={(e) => handleFieldChange(item.id, 'supplier_name', e.target.value)}
                            onBlur={() => handleFieldBlur(item.id)}
                            className="w-32 px-2 py-1 border border-gray-300 rounded focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                          />
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-1">
                            <span className="text-gray-500">£</span>
                            <input
                              type="number"
                              step="0.01"
                              value={item.supplier_cost}
                              onChange={(e) => handleFieldChange(item.id, 'supplier_cost', parseFloat(e.target.value) || 0)}
                              onBlur={() => handleFieldBlur(item.id)}
                              className="w-24 px-2 py-1 border border-gray-300 rounded focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                            />
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-1">
                            <span className="text-gray-500">£</span>
                            <input
                              type="number"
                              step="0.01"
                              value={item.selling_price}
                              onChange={(e) => handleFieldChange(item.id, 'selling_price', parseFloat(e.target.value) || 0)}
                              onBlur={() => handleFieldBlur(item.id)}
                              className="w-24 px-2 py-1 border border-gray-300 rounded focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                            />
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          {item.supplier_url ? (
                            <a
                              href={item.supplier_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-blue-600 hover:text-blue-800"
                            >
                              <ExternalLink className="h-4 w-4" />
                            </a>
                          ) : (
                            <span className="text-gray-400">-</span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <span className={`px-2 py-1 rounded-full text-sm font-medium ${
                            parseFloat(calculateMargin(item.supplier_cost, item.selling_price)) > 30
                              ? 'bg-green-100 text-green-800'
                              : parseFloat(calculateMargin(item.supplier_cost, item.selling_price)) > 15
                              ? 'bg-yellow-100 text-yellow-800'
                              : 'bg-red-100 text-red-800'
                          }`}>
                            {calculateMargin(item.supplier_cost, item.selling_price)}%
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            {saving === item.id || saving === 'duplicate' ? (
                              <div className="flex items-center gap-1 text-blue-600">
                                <Loader2 className="h-4 w-4 animate-spin" />
                                <span className="text-xs">Saving...</span>
                              </div>
                            ) : localEdits[item.id] ? (
                              <div className="flex items-center gap-1 text-gray-500">
                                <span className="text-xs">Unsaved</span>
                              </div>
                            ) : null}
                            <button
                              onClick={() => handleDuplicateStockItem(item)}
                              className="text-blue-600 hover:text-blue-800"
                              title="Duplicate item"
                            >
                              <Copy className="h-4 w-4" />
                            </button>
                            <button
                              onClick={() => handleDeleteStockItem(item.id)}
                              className="text-red-600 hover:text-red-800"
                              title="Delete item"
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

              {filteredItems.length === 0 && (
                <div className="text-center py-12">
                  <Package className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                  <p className="text-gray-600">No stock items found</p>
                  <button
                    onClick={() => setShowItemModal(true)}
                    className="mt-4 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
                  >
                    Add Your First Item
                  </button>
                </div>
              )}
            </div>
          </>
        )}
      </div>

      {showCompanyModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6 border-b border-gray-200">
              <h2 className="text-2xl font-bold text-gray-900">Add New Company</h2>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Company Name *
                </label>
                <input
                  type="text"
                  value={newCompany.name}
                  onChange={(e) => setNewCompany({ ...newCompany, name: e.target.value })}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Contact Person
                </label>
                <input
                  type="text"
                  value={newCompany.contact_person}
                  onChange={(e) => setNewCompany({ ...newCompany, contact_person: e.target.value })}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Email
                  </label>
                  <input
                    type="email"
                    value={newCompany.email}
                    onChange={(e) => setNewCompany({ ...newCompany, email: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Phone
                  </label>
                  <input
                    type="tel"
                    value={newCompany.phone}
                    onChange={(e) => setNewCompany({ ...newCompany, phone: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Address
                </label>
                <textarea
                  value={newCompany.address}
                  onChange={(e) => setNewCompany({ ...newCompany, address: e.target.value })}
                  rows={3}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Notes
                </label>
                <textarea
                  value={newCompany.notes}
                  onChange={(e) => setNewCompany({ ...newCompany, notes: e.target.value })}
                  rows={3}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>
            <div className="p-6 border-t border-gray-200 flex justify-end gap-3">
              <button
                onClick={() => setShowCompanyModal(false)}
                className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                onClick={handleAddCompany}
                disabled={!newCompany.name || saving === 'company'}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 flex items-center gap-2"
              >
                {saving === 'company' ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Saving...
                  </>
                ) : (
                  <>
                    <Plus className="h-4 w-4" />
                    Add Company
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {showItemModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-4xl w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6 border-b border-gray-200">
              <h2 className="text-2xl font-bold text-gray-900">Add New Stock Item</h2>
            </div>
            <div className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Company
                  </label>
                  <select
                    value={newItem.company_id}
                    onChange={(e) => setNewItem({ ...newItem, company_id: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="">Select Company (Optional)</option>
                    {companies.map(company => (
                      <option key={company.id} value={company.id}>
                        {company.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Stock Type/Category
                  </label>
                  <input
                    type="text"
                    value={newItem.stock_type}
                    onChange={(e) => setNewItem({ ...newItem, stock_type: e.target.value })}
                    placeholder="e.g., Electronics, Tools, Materials"
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Product Name *
                </label>
                <input
                  type="text"
                  value={newItem.product_name}
                  onChange={(e) => setNewItem({ ...newItem, product_name: e.target.value })}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Description
                </label>
                <textarea
                  value={newItem.product_description}
                  onChange={(e) => setNewItem({ ...newItem, product_description: e.target.value })}
                  rows={3}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    SKU / Barcode
                  </label>
                  <input
                    type="text"
                    value={newItem.sku}
                    onChange={(e) => setNewItem({ ...newItem, sku: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Quantity
                  </label>
                  <input
                    type="number"
                    value={newItem.quantity}
                    onChange={(e) => setNewItem({ ...newItem, quantity: parseInt(e.target.value) || 0 })}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Reorder Level
                  </label>
                  <input
                    type="number"
                    value={newItem.reorder_level}
                    onChange={(e) => setNewItem({ ...newItem, reorder_level: parseInt(e.target.value) || 0 })}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Unit of Measurement
                  </label>
                  <input
                    type="text"
                    value={newItem.unit}
                    onChange={(e) => setNewItem({ ...newItem, unit: e.target.value })}
                    placeholder="pcs, kg, m, etc."
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Supplier Name
                  </label>
                  <input
                    type="text"
                    value={newItem.supplier_name}
                    onChange={(e) => setNewItem({ ...newItem, supplier_name: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Supplier Cost
                  </label>
                  <div className="flex items-center gap-2">
                    <span className="text-gray-500">£</span>
                    <input
                      type="number"
                      step="0.01"
                      value={newItem.supplier_cost}
                      onChange={(e) => setNewItem({ ...newItem, supplier_cost: parseFloat(e.target.value) || 0 })}
                      className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Selling Price
                  </label>
                  <div className="flex items-center gap-2">
                    <span className="text-gray-500">£</span>
                    <input
                      type="number"
                      step="0.01"
                      value={newItem.selling_price}
                      onChange={(e) => setNewItem({ ...newItem, selling_price: parseFloat(e.target.value) || 0 })}
                      className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Currency
                  </label>
                  <select
                    value={newItem.currency}
                    onChange={(e) => setNewItem({ ...newItem, currency: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="GBP">GBP (£)</option>
                    <option value="USD">USD ($)</option>
                    <option value="EUR">EUR (€)</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Supplier Webshop URL
                </label>
                <input
                  type="url"
                  value={newItem.supplier_url}
                  onChange={(e) => setNewItem({ ...newItem, supplier_url: e.target.value })}
                  placeholder="https://"
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Dimensions
                  </label>
                  <input
                    type="text"
                    value={newItem.dimensions}
                    onChange={(e) => setNewItem({ ...newItem, dimensions: e.target.value })}
                    placeholder="L x W x H"
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Weight (kg)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={newItem.weight}
                    onChange={(e) => setNewItem({ ...newItem, weight: parseFloat(e.target.value) || 0 })}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>
            </div>
            <div className="p-6 border-t border-gray-200 flex justify-end gap-3">
              <button
                onClick={() => setShowItemModal(false)}
                className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                onClick={handleAddStockItem}
                disabled={!newItem.product_name || saving === 'item'}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 flex items-center gap-2"
              >
                {saving === 'item' ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Saving...
                  </>
                ) : (
                  <>
                    <Plus className="h-4 w-4" />
                    Add Item
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default StockManagement;