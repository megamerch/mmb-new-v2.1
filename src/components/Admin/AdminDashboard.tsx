import React, { useState, useEffect, useRef } from 'react';
import JSZip from 'jszip';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import FilePreviewModal from './FilePreviewModal';
import { generateInvoicePDF, generatePackingSheetPDF } from './InvoiceGenerator';
import { useAutoSave, AutoSaveIndicator } from '../../utils/autoSave';
import { ShippingManagement } from './ShippingManagement';
import { CustomerOrderHistory } from './CustomerOrderHistory';
import { handleSupabaseError, withRetry, logError } from '../../utils/errorHandling';
import { useAsyncOperations } from '../../hooks/useSafeAsync';
import {
  Package, Download, Eye, Clock, CheckCircle, XCircle, RefreshCw,
  FileText, Calendar, Plus, Filter, Search, ArrowUpDown, Printer,
  User, Building, MapPin, Phone, Mail, ExternalLink, Users, MessageSquare,
  ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, X, Archive, Loader2
} from 'lucide-react';

interface OrderItem {
  id: string;
  artwork_file_name: string;
  artwork_file_url: string;
  number_of_sheets: number;
  price_per_sheet: number;
  total_price: number;
  printer_assigned: string | null;
  choke: number | null;
  eclosion_mode: string | null;
  eclosion_type: string | null;
  product_id: string | null;
  product_name: string | null;
  product_description: string | null;
  demo_preview_url?: string | null;
  original_artwork_url?: string | null;
  sheet_name?: string | null;
  source_file_url?: string | null;
}

interface Address {
  name?: string;
  company?: string;
  address_line_1?: string;
  address_line_2?: string;
  city?: string;
  postal_code?: string;
  country?: string;
}

interface Order {
  id: string;
  order_number: string;
  company_name: string;
  customer_name: string;
  total_amount: number;
  vat_amount: number;
  shipping_amount: number;
  status: 'pending' | 'processing' | 'completed' | 'cancelled';
  created_at: string;
  delivery_address: Address | string | null;
  billing_address: Address | string | null;
  tracking_number: string | null;
  tracking_url: string | null;
  admin_notes: string | null;
  order_items: OrderItem[];
  profiles: {
    email: string;
    phone: string;
    company_logo_url?: string;
  };
}

const AdminDashboard: React.FC = () => {
  const { profile } = useAuth();
  const { autoSaveState, withAutoSave } = useAutoSave();
  const { executeAsync } = useAsyncOperations();
  const isMountedRef = useRef(true);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [sortBy, setSortBy] = useState<'date' | 'amount' | 'status'>('date');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [previewFile, setPreviewFile] = useState<{ url: string; name: string } | null>(null);
  const [updatingPrinter, setUpdatingPrinter] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'orders' | 'shipping' | 'customers'>('orders');

  const [currentPage, setCurrentPage] = useState(1);
  const [ordersPerPage, setOrdersPerPage] = useState(10);
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [savingItemId, setSavingItemId] = useState<string | null>(null);
  const [expandedNotesOrderId, setExpandedNotesOrderId] = useState<string | null>(null);
  const [downloadingOrderId, setDownloadingOrderId] = useState<string | null>(null);
  const [downloadingItemId, setDownloadingItemId] = useState<string | null>(null);
  const [notesSaveTimestamps, setNotesSaveTimestamps] = useState<Record<string, Date>>({});
  const [notesSavingStates, setNotesSavingStates] = useState<Record<string, boolean>>({});
  const [debounceTimers, setDebounceTimers] = useState<Record<string, NodeJS.Timeout>>({});

  const printerOptions = ['DTF2', 'DTF4', 'DTF4-B', 'DTFUV1'];

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      Object.values(debounceTimers).forEach(timer => clearTimeout(timer));
    };
  }, []);
  
  // Debug function to test Supabase connection
  const testSupabaseConnection = async () => {
    try {
      console.log('🔍 Testing Supabase connection...');
      const { data, error } = await supabase
        .from('orders')
        .select('count')
        .limit(1);
      
      if (error) {
        console.error('❌ Supabase connection failed:', error);
        setError(`Supabase connection error: ${error.message}`);
        return false;
      }
      
      console.log('✅ Supabase connection successful');
      return true;
    } catch (err) {
      console.error('❌ Supabase connection test failed:', err);
      setError(`Connection test failed: ${err.message}`);
      return false;
    }
  };

  // Generate DPD tracking link from tracking number
  const generateTrackingLink = (trackingNumber: string) => {
    if (!trackingNumber || trackingNumber.length < 10) return null;
    return `https://track.dpdlocal.co.uk/parcels/1597${trackingNumber}*21010`;
  };

  useEffect(() => {
    fetchOrders();
  }, []);

  const fetchOrders = async (isRefresh = false) => {
    if (!isMountedRef.current) return;

    try {
      if (isRefresh) {
        setRefreshing(true);
      }
      setError('');

      const result = await withRetry(
        async () => {
          const { data, error } = await supabase
            .from('orders')
            .select(`
              *,
              order_items (*),
              profiles (email, phone, company_logo_url)
            `)
            .order('created_at', { ascending: false });

          if (error) throw error;
          return data || [];
        },
        {
          maxRetries: 3,
          delayMs: 1000,
          onRetry: (attempt, error) => {
            console.warn(`Retrying fetchOrders (attempt ${attempt}):`, error.message);
          }
        }
      );

      if (isMountedRef.current) {
        setOrders(result);
      }
    } catch (err: any) {
      const errorResult = handleSupabaseError(err);
      logError('fetchOrders', err);

      if (isMountedRef.current) {
        setError(errorResult.message);
      }
    } finally {
      if (isMountedRef.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  };

  const updateOrderStatus = async (orderId: string, status: string) => {
    await withAutoSave(async () => {
      setError(''); // Clear any previous errors
      
      const { error } = await supabase
        .from('orders')
        .update({ 
          status,
          updated_at: new Date().toISOString()
        })
        .eq('id', orderId);

      if (error) {
        console.error('Database error updating order status:', error);
        throw error;
      }
      
      // Update local state immediately for better UX
      setOrders(prevOrders => 
        prevOrders.map(order => 
          order.id === orderId 
            ? { ...order, status: status as any, updated_at: new Date().toISOString() }
            : order
        )
      );
    }, `Order ${orderId} status to ${status}`);
  };

  const updateTrackingNumber = async (orderId: string, trackingNumber: string) => {
    console.log('🚀 Starting tracking number update...');
    console.log('Order ID:', orderId);
    console.log('New tracking number:', trackingNumber);
    console.log('Current user profile:', profile);
    
    // Test Supabase connection first
    const connectionOk = await testSupabaseConnection();
    if (!connectionOk) {
      console.error('❌ Aborting tracking update due to connection issues');
      return;
    }
    
    await withAutoSave(async () => {
      setError(''); // Clear any previous errors
      
      console.log('📝 Updating tracking number in database...');
      const { error } = await supabase
        .from('orders')
        .update({ 
          tracking_number: trackingNumber,
          updated_at: new Date().toISOString()
        })
        .eq('id', orderId);

      if (error) {
        console.error('Database error updating tracking number:', error);
        console.error('Error details:', {
          message: error.message,
          details: error.details,
          hint: error.hint,
          code: error.code
        });
        throw error;
      }
      
      console.log('✅ Database update successful');
      
      // Update local state immediately
      setOrders(prevOrders => 
        prevOrders.map(order => 
          order.id === orderId 
            ? { ...order, tracking_number: trackingNumber, updated_at: new Date().toISOString() }
            : order
        )
      );
      
      console.log('✅ Local state updated');
    }, `Order ${orderId} tracking number`);
  };

  const updatePrinterAssignment = async (itemId: string, printer: string) => {
    console.log('🖨️ Updating printer assignment:', { itemId, printer });
    setSavingItemId(itemId);

    try {
      await withAutoSave(async () => {
        const { error } = await supabase
          .from('order_items')
          .update({
            printer_assigned: printer
          })
          .eq('id', itemId);

        if (error) {
          console.error('Database error updating printer:', error);
          throw error;
        }

        console.log('Printer assignment updated in database');

        setOrders(prevOrders =>
          prevOrders.map(order => ({
            ...order,
            order_items: order.order_items.map(item =>
              item.id === itemId ? { ...item, printer_assigned: printer } : item
            )
          }))
        );
      }, `Printer assignment for item ${itemId}`);
    } finally {
      setSavingItemId(null);
    }
  };

  const updateChokeAssignment = async (itemId: string, choke: number | null) => {
    console.log('Updating choke assignment:', { itemId, choke });
    setSavingItemId(itemId);

    try {
      await withAutoSave(async () => {
        const { error } = await supabase
          .from('order_items')
          .update({
            choke: choke
          })
          .eq('id', itemId);

        if (error) {
          console.error('Database error updating choke:', error);
          throw error;
        }

        console.log('Choke assignment updated in database');

        setOrders(prevOrders =>
          prevOrders.map(order => ({
            ...order,
            order_items: order.order_items.map(item =>
              item.id === itemId ? { ...item, choke: choke } : item
            )
          }))
        );
      }, `Choke assignment for item ${itemId}`);
    } finally {
      setSavingItemId(null);
    }
  };

  // Debounced auto-save for printer selection
  const updatePrinterAssignmentDebounced = (itemId: string, printer: string) => {
    // Clear existing timer for this item
    if (debounceTimers[itemId]) {
      clearTimeout(debounceTimers[itemId]);
    }

    // Update local state immediately for responsive UI
    setOrders(prevOrders =>
      prevOrders.map(order => ({
        ...order,
        order_items: order.order_items.map(item =>
          item.id === itemId ? { ...item, printer_assigned: printer } : item
        )
      }))
    );

    // Set new timer for database save
    const timer = setTimeout(() => {
      updatePrinterAssignment(itemId, printer);
      // Clean up timer reference
      setDebounceTimers(prev => {
        const newTimers = { ...prev };
        delete newTimers[itemId];
        return newTimers;
      });
    }, 500); // 500ms delay

    // Store timer reference
    setDebounceTimers(prev => ({
      ...prev,
      [itemId]: timer
    }));
  };

  // Debounced auto-save for choke selection
  const updateChokeAssignmentDebounced = (itemId: string, choke: number | null) => {
    // Clear existing timer for this item
    if (debounceTimers[`${itemId}-choke`]) {
      clearTimeout(debounceTimers[`${itemId}-choke`]);
    }

    // Update local state immediately for responsive UI
    setOrders(prevOrders =>
      prevOrders.map(order => ({
        ...order,
        order_items: order.order_items.map(item =>
          item.id === itemId ? { ...item, choke: choke } : item
        )
      }))
    );

    // Set new timer for database save
    const timer = setTimeout(() => {
      updateChokeAssignment(itemId, choke);
      // Clean up timer reference
      setDebounceTimers(prev => {
        const newTimers = { ...prev };
        delete newTimers[`${itemId}-choke`];
        return newTimers;
      });
    }, 500); // 500ms delay

    // Store timer reference
    setDebounceTimers(prev => ({
      ...prev,
      [`${itemId}-choke`]: timer
    }));
  };

  // Update eclosion mode
  const updateEclosionMode = async (itemId: string, mode: string | null) => {
    console.log('🎨 Updating eclosion mode:', { itemId, mode });

    await withAutoSave(async () => {
      const { error } = await supabase
        .from('order_items')
        .update({
          eclosion_mode: mode
        })
        .eq('id', itemId);

      if (error) {
        console.error('❌ Database error updating eclosion mode:', error);
        throw error;
      }

      console.log('✅ Eclosion mode updated in database');

      // Update local state
      setOrders(prevOrders =>
        prevOrders.map(order => ({
          ...order,
          order_items: order.order_items.map(item =>
            item.id === itemId ? { ...item, eclosion_mode: mode } : item
          )
        }))
      );
    }, `Eclosion mode for item ${itemId}`);
  };

  // Debounced auto-save for eclosion mode
  const updateEclosionModeDebounced = (itemId: string, mode: string | null) => {
    if (debounceTimers[`${itemId}-eclosion-mode`]) {
      clearTimeout(debounceTimers[`${itemId}-eclosion-mode`]);
    }

    setOrders(prevOrders =>
      prevOrders.map(order => ({
        ...order,
        order_items: order.order_items.map(item =>
          item.id === itemId ? { ...item, eclosion_mode: mode } : item
        )
      }))
    );

    const timer = setTimeout(() => {
      updateEclosionMode(itemId, mode);
      setDebounceTimers(prev => {
        const newTimers = { ...prev };
        delete newTimers[`${itemId}-eclosion-mode`];
        return newTimers;
      });
    }, 500);

    setDebounceTimers(prev => ({
      ...prev,
      [`${itemId}-eclosion-mode`]: timer
    }));
  };

  // Update eclosion type
  const updateEclosionType = async (itemId: string, type: string | null) => {
    console.log('🎨 Updating eclosion type:', { itemId, type });

    await withAutoSave(async () => {
      const { error } = await supabase
        .from('order_items')
        .update({
          eclosion_type: type
        })
        .eq('id', itemId);

      if (error) {
        console.error('❌ Database error updating eclosion type:', error);
        throw error;
      }

      console.log('✅ Eclosion type updated in database');

      // Update local state
      setOrders(prevOrders =>
        prevOrders.map(order => ({
          ...order,
          order_items: order.order_items.map(item =>
            item.id === itemId ? { ...item, eclosion_type: type } : item
          )
        }))
      );
    }, `Eclosion type for item ${itemId}`);
  };

  // Debounced auto-save for eclosion type
  const updateEclosionTypeDebounced = (itemId: string, type: string | null) => {
    if (debounceTimers[`${itemId}-eclosion-type`]) {
      clearTimeout(debounceTimers[`${itemId}-eclosion-type`]);
    }

    setOrders(prevOrders =>
      prevOrders.map(order => ({
        ...order,
        order_items: order.order_items.map(item =>
          item.id === itemId ? { ...item, eclosion_type: type } : item
        )
      }))
    );

    const timer = setTimeout(() => {
      updateEclosionType(itemId, type);
      setDebounceTimers(prev => {
        const newTimers = { ...prev };
        delete newTimers[`${itemId}-eclosion-type`];
        return newTimers;
      });
    }, 500);

    setDebounceTimers(prev => ({
      ...prev,
      [`${itemId}-eclosion-type`]: timer
    }));
  };

  // Debounced auto-save for tracking number
  const updateTrackingNumberDebounced = (orderId: string, trackingNumber: string) => {
    // Clear existing timer for this order
    if (debounceTimers[`tracking_${orderId}`]) {
      clearTimeout(debounceTimers[`tracking_${orderId}`]);
    }

    // Update local state immediately for responsive UI
    setOrders(prevOrders =>
      prevOrders.map(order =>
        order.id === orderId
          ? { ...order, tracking_number: trackingNumber }
          : order
      )
    );

    // Set new timer for database save
    const timer = setTimeout(() => {
      updateTrackingNumber(orderId, trackingNumber);
      // Clean up timer reference
      setDebounceTimers(prev => {
        const newTimers = { ...prev };
        delete newTimers[`tracking_${orderId}`];
        return newTimers;
      });
    }, 1500); // 1.5 second delay for tracking numbers

    // Store timer reference
    setDebounceTimers(prev => ({
      ...prev,
      [`tracking_${orderId}`]: timer
    }));
  };

  const updateTrackingUrl = async (orderId: string, trackingUrl: string) => {
    console.log('🚀 Starting tracking URL update...');
    console.log('Order ID:', orderId);
    console.log('New tracking URL:', trackingUrl);

    const connectionOk = await testSupabaseConnection();
    if (!connectionOk) {
      console.error('❌ Aborting tracking URL update due to connection issues');
      return;
    }

    await withAutoSave(async () => {
      setError('');

      console.log('📝 Updating tracking URL in database...');
      const { error } = await supabase
        .from('orders')
        .update({
          tracking_url: trackingUrl,
          updated_at: new Date().toISOString()
        })
        .eq('id', orderId);

      if (error) {
        console.error('Database error updating tracking URL:', error);
        throw error;
      }

      console.log('✅ Database update successful');

      setOrders(prevOrders =>
        prevOrders.map(order =>
          order.id === orderId
            ? { ...order, tracking_url: trackingUrl, updated_at: new Date().toISOString() }
            : order
        )
      );

      console.log('✅ Local state updated');
    }, `Tracking URL for order ${orderId}`);
  };

  const updateTrackingUrlDebounced = (orderId: string, trackingUrl: string) => {
    if (debounceTimers[`tracking_url_${orderId}`]) {
      clearTimeout(debounceTimers[`tracking_url_${orderId}`]);
    }

    setOrders(prevOrders =>
      prevOrders.map(order =>
        order.id === orderId
          ? { ...order, tracking_url: trackingUrl }
          : order
      )
    );

    const timer = setTimeout(() => {
      updateTrackingUrl(orderId, trackingUrl);
      setDebounceTimers(prev => {
        const newTimers = { ...prev };
        delete newTimers[`tracking_url_${orderId}`];
        return newTimers;
      });
    }, 1500);

    setDebounceTimers(prev => ({
      ...prev,
      [`tracking_url_${orderId}`]: timer
    }));
  };

  // Immediate status update function
  const updateOrderStatusImmediate = async (orderId: string, status: string) => {
    try {
      await updateOrderStatus(orderId, status);
    } catch (error) {
      console.error('Failed to update order status:', error);
      setError('Failed to update order status: ' + (error as Error).message);
    }
  };

  const updateAdminNotes = async (orderId: string, notes: string) => {
    try {
      setNotesSavingStates(prev => ({ ...prev, [orderId]: true }));

      const { error } = await supabase
        .from('orders')
        .update({ admin_notes: notes, updated_at: new Date().toISOString() })
        .eq('id', orderId);

      if (error) throw error;

      setOrders(prevOrders =>
        prevOrders.map(order =>
          order.id === orderId
            ? { ...order, admin_notes: notes }
            : order
        )
      );

      // Set the timestamp when save is successful
      const now = new Date();
      setNotesSaveTimestamps(prev => ({
        ...prev,
        [orderId]: now
      }));

      setNotesSavingStates(prev => ({ ...prev, [orderId]: false }));
    } catch (error) {
      console.error('Failed to save admin notes:', error);
      setNotesSavingStates(prev => ({ ...prev, [orderId]: false }));
      setError('Failed to save admin notes');
    }
  };

  const updateAdminNotesDebounced = (orderId: string, notes: string) => {
    if (debounceTimers[`notes_${orderId}`]) {
      clearTimeout(debounceTimers[`notes_${orderId}`]);
    }

    setOrders(prevOrders =>
      prevOrders.map(order =>
        order.id === orderId
          ? { ...order, admin_notes: notes }
          : order
      )
    );

    const timer = setTimeout(() => {
      updateAdminNotes(orderId, notes);
      setDebounceTimers(prev => {
        const newTimers = { ...prev };
        delete newTimers[`notes_${orderId}`];
        return newTimers;
      });
    }, 1000);

    setDebounceTimers(prev => ({
      ...prev,
      [`notes_${orderId}`]: timer
    }));
  };

  const downloadAllArtwork = async (order: Order) => {
    if (downloadingOrderId) return;

    setDownloadingOrderId(order.id);

    try {
      const zip = new JSZip();
      const folder = zip.folder(`${order.order_number}_artwork`);

      if (!folder) throw new Error('Failed to create zip folder');

      let skippedCount = 0;
      for (const item of order.order_items) {
        try {
          let downloadUrl = item.artwork_file_url;
          let fileName = item.artwork_file_name;

          if (downloadUrl.startsWith('blob:')) {
            if (item.demo_preview_url && item.demo_preview_url.startsWith('data:')) {
              downloadUrl = item.demo_preview_url;
              const baseName = fileName.replace(/\.[^/.]+$/, '');
              fileName = `${baseName}_preview.jpg`;
            } else {
              console.warn(`Skipping ${item.artwork_file_name}: blob URL no longer valid`);
              skippedCount++;
              continue;
            }
          }

          if (downloadUrl.startsWith('data:')) {
            const response = await fetch(downloadUrl);
            const blob = await response.blob();
            folder.file(fileName, blob);
          } else {
            const response = await fetch(downloadUrl);
            if (!response.ok) continue;
            const blob = await response.blob();
            folder.file(fileName, blob);
          }
        } catch (err) {
          console.warn(`Failed to download ${item.artwork_file_name}:`, err);
        }
      }

      const content = await zip.generateAsync({ type: 'blob' });
      const url = window.URL.createObjectURL(content);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${order.order_number}_artwork.zip`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);

      if (skippedCount > 0) {
        setError(`Download complete. ${skippedCount} file(s) could not be included due to invalid temporary URLs.`);
      }
    } catch (error) {
      console.error('Failed to download artwork:', error);
      setError('Failed to download artwork: ' + (error as Error).message);
    } finally {
      setDownloadingOrderId(null);
    }
  };


  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'pending':
        return <Clock className="h-4 w-4 text-yellow-500" />;
      case 'processing':
        return <Package className="h-4 w-4 text-blue-500" />;
      case 'completed':
        return <CheckCircle className="h-4 w-4 text-green-500" />;
      case 'cancelled':
        return <XCircle className="h-4 w-4 text-red-500" />;
      default:
        return <Clock className="h-4 w-4 text-gray-500" />;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'pending':
        return 'bg-yellow-100 text-yellow-800 border-yellow-200';
      case 'processing':
        return 'bg-blue-100 text-blue-800 border-blue-200';
      case 'completed':
        return 'bg-green-100 text-green-800 border-green-200';
      case 'cancelled':
        return 'bg-red-100 text-red-800 border-red-200';
      default:
        return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  const formatPrice = (amount: number, currency: string = 'GBP') => {
    return new Intl.NumberFormat('en-GB', {
      style: 'currency',
      currency: currency,
    }).format(amount);
  };

  const filteredAndSortedOrders = orders
    .filter(order => {
      const matchesStatus = statusFilter === 'all' || order.status === statusFilter;
      const matchesSearch = searchTerm === '' ||
        order.order_number?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        order.company_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        order.customer_name?.toLowerCase().includes(searchTerm.toLowerCase());

      const orderDate = new Date(order.created_at);
      const matchesDateFrom = !dateFrom || orderDate >= new Date(dateFrom);
      const matchesDateTo = !dateTo || orderDate <= new Date(dateTo + 'T23:59:59');

      return matchesStatus && matchesSearch && matchesDateFrom && matchesDateTo;
    })
    .sort((a, b) => {
      let comparison = 0;
      switch (sortBy) {
        case 'date':
          comparison = new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
          break;
        case 'amount':
          comparison = a.total_amount - b.total_amount;
          break;
        case 'status':
          comparison = a.status.localeCompare(b.status);
          break;
      }
      return sortOrder === 'asc' ? comparison : -comparison;
    });

  const totalPages = Math.ceil(filteredAndSortedOrders.length / ordersPerPage);
  const startIndex = (currentPage - 1) * ordersPerPage;
  const endIndex = startIndex + ordersPerPage;
  const paginatedOrders = filteredAndSortedOrders.slice(startIndex, endIndex);

  useEffect(() => {
    setCurrentPage(1);
  }, [statusFilter, searchTerm, dateFrom, dateTo, ordersPerPage]);

  const clearFilters = () => {
    setStatusFilter('all');
    setSearchTerm('');
    setDateFrom('');
    setDateTo('');
    setCurrentPage(1);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
          <div className="text-center">
            <div className="animate-spin rounded-full h-16 w-16 border-b-2 border-blue-600 mx-auto mb-4"></div>
            <p className="text-gray-600">Loading admin dashboard...</p>
          </div>
        </div>
    );
  }

  return (
    <>
      <div className="space-y-8">
        {/* ADMIN DASHBOARD Title Banner */}
        <div className="bg-gradient-to-r from-gray-700 to-gray-600 shadow-xl rounded-lg overflow-hidden border-4 border-gray-500">
          <div className="px-8 py-4 text-center">
            <div className="inline-flex items-center justify-center space-x-3 bg-gray-800 px-6 py-3 rounded-lg border-2 border-gray-400">
              <Users className="h-8 w-8 text-yellow-400" />
              <h1 className="text-4xl font-black text-white uppercase tracking-wider">Admin Dashboard</h1>
              <Users className="h-8 w-8 text-yellow-400" />
            </div>
            <p className="text-gray-100 mt-3 text-lg font-semibold">Administrative Control Panel</p>
          </div>
        </div>

        {/* Header */}
        <div className="bg-white shadow-lg rounded-lg overflow-hidden">
          <div className="px-8 py-3 text-white" style={{ backgroundColor: '#6b7280' }}>
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-2xl font-bold">Order Management</h2>
                <p className="text-gray-100 mt-1">Manage orders and production workflow</p>
              </div>
              <div className="text-right space-y-2">
                <div>
                  <div className="text-2xl font-bold">{filteredAndSortedOrders.length}</div>
                  <div className="text-gray-100 text-sm">Total Orders</div>
                </div>
                <AutoSaveIndicator autoSaveState={autoSaveState} />
              </div>
            </div>
          </div>

          {/* Tabs */}
          <div className="border-b border-gray-200">
            <nav className="flex -mb-px">
              <button
                onClick={() => setActiveTab('orders')}
                className={`px-6 py-4 text-sm font-medium border-b-2 transition-colors ${
                  activeTab === 'orders'
                    ? 'border-blue-600 text-blue-600'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                }`}
              >
                <div className="flex items-center gap-2">
                  <Package className="w-4 h-4" />
                  Orders
                </div>
              </button>
              <button
                onClick={() => setActiveTab('customers')}
                className={`px-6 py-4 text-sm font-medium border-b-2 transition-colors ${
                  activeTab === 'customers'
                    ? 'border-blue-600 text-blue-600'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                }`}
              >
                <div className="flex items-center gap-2">
                  <Users className="w-4 h-4" />
                  Customers
                </div>
              </button>
              <button
                onClick={() => setActiveTab('shipping')}
                className={`px-6 py-4 text-sm font-medium border-b-2 transition-colors ${
                  activeTab === 'shipping'
                    ? 'border-blue-600 text-blue-600'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                }`}
              >
                <div className="flex items-center gap-2">
                  <Package className="w-4 h-4" />
                  Shipping Options
                </div>
              </button>
            </nav>
          </div>

          {/* Filters - only show on orders tab */}
          {activeTab === 'orders' && (
            <div className="px-8 py-4 bg-gray-50 border-b">
              <div className="flex flex-col gap-4">
                <div className="flex flex-wrap items-center gap-3">
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                    <input
                      type="text"
                      placeholder="Search orders..."
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      className="pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 w-full sm:w-56"
                    />
                  </div>

                  <div className="relative">
                    <Filter className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                    <select
                      value={statusFilter}
                      onChange={(e) => setStatusFilter(e.target.value)}
                      className="pl-10 pr-8 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-gray-500 focus:border-gray-500 appearance-none bg-white"
                    >
                      <option value="all">All Status</option>
                      <option value="pending">Pending</option>
                      <option value="processing">Processing</option>
                      <option value="completed">Completed</option>
                      <option value="cancelled">Cancelled</option>
                    </select>
                  </div>

                  <div className="flex items-center gap-2">
                    <label className="text-sm text-gray-600 whitespace-nowrap">From:</label>
                    <input
                      type="date"
                      value={dateFrom}
                      onChange={(e) => setDateFrom(e.target.value)}
                      className="px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    />
                  </div>

                  <div className="flex items-center gap-2">
                    <label className="text-sm text-gray-600 whitespace-nowrap">To:</label>
                    <input
                      type="date"
                      value={dateTo}
                      onChange={(e) => setDateTo(e.target.value)}
                      className="px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    />
                  </div>

                  {(searchTerm || statusFilter !== 'all' || dateFrom || dateTo) && (
                    <button
                      onClick={clearFilters}
                      className="flex items-center gap-1 px-3 py-2 text-sm text-gray-600 hover:text-gray-900 hover:bg-gray-200 rounded-lg transition-colors"
                    >
                      <X className="h-4 w-4" />
                      Clear
                    </button>
                  )}

                  <div className="ml-auto flex items-center gap-3">
                    <div className="flex items-center gap-2">
                      <label className="text-sm text-gray-600">Show:</label>
                      <select
                        value={ordersPerPage}
                        onChange={(e) => setOrdersPerPage(Number(e.target.value))}
                        className="px-2 py-1 border border-gray-300 rounded text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                      >
                        <option value={10}>10</option>
                        <option value={25}>25</option>
                        <option value={50}>50</option>
                        <option value={100}>100</option>
                      </select>
                    </div>

                    <button
                      onClick={() => fetchOrders(true)}
                      disabled={refreshing}
                      className="flex items-center space-x-2 px-4 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700 transition-colors disabled:opacity-50"
                    >
                      <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
                      <span>{refreshing ? 'Refreshing...' : 'Refresh'}</span>
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between text-sm text-gray-600">
                  <span>
                    Showing {filteredAndSortedOrders.length === 0 ? 0 : startIndex + 1} - {Math.min(endIndex, filteredAndSortedOrders.length)} of {filteredAndSortedOrders.length} orders
                    {filteredAndSortedOrders.length !== orders.length && ` (filtered from ${orders.length} total)`}
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-600 px-6 py-4 rounded-lg">
            {error}
          </div>
        )}

        {/* Tab Content */}
        {activeTab === 'shipping' ? (
          <div className="bg-white shadow-lg rounded-lg p-6">
            <ShippingManagement />
          </div>
        ) : activeTab === 'customers' ? (
          <div className="bg-white shadow-lg rounded-lg p-6">
            <CustomerOrderHistory />
          </div>
        ) : (
          <div className="space-y-3">
            {paginatedOrders.map((order) => (
            <div key={order.id} className="bg-white shadow-lg rounded-lg overflow-hidden">
              {/* Order Header */}
              <div className="px-4 py-1 border-b border-gray-200 text-white" style={{ backgroundColor: '#6b7280' }}>
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-3">
                    {order.profiles?.company_logo_url && (
                      <img
                        src={order.profiles.company_logo_url}
                        alt={`${order.company_name} logo`}
                        className="w-8 h-8 object-contain rounded bg-white p-1"
                      />
                    )}
                    {getStatusIcon(order.status)}
                    <div className="leading-tight">
                      <h3 className="text-base font-semibold text-white leading-none">{order.order_number}</h3>
                      <p className="text-xs text-gray-400 mt-0.5">
                        {new Date(order.created_at).toLocaleDateString('en-GB')} • {order.company_name}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center space-x-3">
                    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium border ${getStatusColor(order.status)}`}>
                      {order.status.charAt(0).toUpperCase() + order.status.slice(1)}
                    </span>
                    <div className="text-right leading-tight">
                      <div className="text-base font-bold text-green-400 leading-none">{formatPrice(order.total_amount)}</div>
                      <div className="text-xs text-gray-400 mt-0.5">{order.order_items.length} items</div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Customer & Delivery Info */}
              <div className="px-4 py-2 bg-blue-50 border-b">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <h4 className="text-sm font-medium text-gray-900 mb-1 flex items-center leading-tight">
                      <User className="h-3.5 w-3.5 mr-1.5" />
                      Customer Information
                    </h4>
                    <div className="text-xs text-gray-700 space-y-0.5 leading-relaxed">
                      <div className="flex items-center space-x-1.5">
                        <Building className="h-2.5 w-2.5" />
                        <span>{order.company_name}</span>
                      </div>
                      <div className="flex items-center space-x-1.5">
                        <User className="h-2.5 w-2.5" />
                        <span>{order.customer_name}</span>
                      </div>
                      {order.profiles?.email && (
                        <div className="flex items-center space-x-1.5">
                          <Mail className="h-2.5 w-2.5" />
                          <span>{order.profiles.email}</span>
                        </div>
                      )}
                      {order.profiles?.phone && (
                        <div className="flex items-center space-x-1.5">
                          <Phone className="h-2.5 w-2.5" />
                          <span>{order.profiles.phone}</span>
                        </div>
                      )}
                    </div>
                  </div>
                  <div>
                    <h4 className="text-sm font-medium text-gray-900 mb-1 flex items-center leading-tight">
                      <MapPin className="h-3.5 w-3.5 mr-1.5" />
                      Delivery Address
                    </h4>
                    <div className="text-xs text-gray-700 leading-relaxed">
                      {(() => {
                        try {
                          const address: Address = typeof order.delivery_address === 'string'
                            ? JSON.parse(order.delivery_address)
                            : order.delivery_address;
                          if (!address) return <div>No address provided</div>;
                          return (
                            <div className="space-y-0.5">
                              {address.name && <div>{address.name}</div>}
                              {address.company && <div>{address.company}</div>}
                              {address.address_line_1 && <div>{address.address_line_1}</div>}
                              {address.address_line_2 && <div>{address.address_line_2}</div>}
                              {(address.city || address.postal_code) && (
                                <div>{[address.city, address.postal_code].filter(Boolean).join(', ')}</div>
                              )}
                            </div>
                          );
                        } catch {
                          return <div>Invalid address format</div>;
                        }
                      })()}
                    </div>
                  </div>
                </div>
              </div>

              {/* Order Items */}
              <div className="px-4 py-2">
                <h4 className="text-sm font-medium text-gray-900 mb-2 flex items-center leading-tight">
                  <Package className="h-3.5 w-3.5 mr-1.5" />
                  Order Items ({order.order_items.length})
                </h4>
                <div className="overflow-x-auto">
                  <table className="min-w-full">
                    <thead className="bg-gray-100">
                      <tr>
                        <th className="px-3 py-1.5 text-left text-xs font-semibold text-gray-800 uppercase tracking-wide border-b border-gray-300">Product</th>
                        <th className="px-3 py-1.5 text-left text-xs font-semibold text-gray-800 uppercase tracking-wide border-b border-gray-300">Artwork</th>
                        <th className="px-3 py-1.5 text-left text-xs font-semibold text-gray-800 uppercase tracking-wide border-b border-gray-300">Sheets</th>
                        <th className="px-3 py-1.5 text-left text-xs font-semibold text-gray-800 uppercase tracking-wide border-b border-gray-300">Price</th>
                        <th className="px-3 py-1.5 text-left text-xs font-semibold text-gray-800 uppercase tracking-wide border-b border-gray-300">Printer</th>
                        <th className="px-3 py-1.5 text-left text-xs font-semibold text-gray-800 uppercase tracking-wide border-b border-gray-300">Choke</th>
                        <th className="px-3 py-1.5 text-left text-xs font-semibold text-gray-800 uppercase tracking-wide border-b border-gray-300">Eclosion Mode</th>
                        <th className="px-3 py-1.5 text-left text-xs font-semibold text-gray-800 uppercase tracking-wide border-b border-gray-300">Eclosion Type</th>
                        <th className="px-3 py-1.5 text-left text-xs font-semibold text-gray-800 uppercase tracking-wide border-b border-gray-300">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200">
                      {order.order_items.map((item, index) => (
                        <tr key={item.id} className={`${index % 2 === 0 ? 'bg-white' : 'bg-gray-50'} ${savingItemId === item.id ? 'opacity-70' : ''}`}>
                          <td className="px-3 py-1.5">
                            <div className="flex items-center space-x-1.5">
                              {savingItemId === item.id ? (
                                <RefreshCw className="h-3 w-3 text-blue-600 flex-shrink-0 animate-spin" />
                              ) : (
                                <Package className="h-3 w-3 text-green-600 flex-shrink-0" />
                              )}
                              <div className="leading-tight">
                                <div className="font-medium text-gray-900 text-xs leading-none">
                                  {item.product_name || 'DTF Transfer Sheet'}
                                </div>
                                <div className="text-[10px] text-gray-500 mt-0.5 leading-tight">
                                  {item.product_description || 'Transfers 560x1000mm'}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="px-3 py-1.5">
                            <div className="flex items-center space-x-1.5">
                              <FileText className="h-3 w-3 text-blue-600 flex-shrink-0" />
                              <div className="leading-tight">
                                <div className="font-medium text-gray-900 text-xs truncate max-w-[150px]" title={item.artwork_file_name}>
                                  {item.artwork_file_name}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="px-3 py-1.5">
                            <div className="inline-flex items-center justify-center bg-green-600 rounded-full px-3 py-1.5 min-w-[50px]">
                              <span className="text-sm font-bold text-white">{item.number_of_sheets}</span>
                            </div>
                          </td>
                          <td className="px-3 py-1.5">
                            <span className="text-xs font-medium">{formatPrice(item.total_price)}</span>
                          </td>
                          <td className="px-3 py-1.5">
                            <div className="flex items-center space-x-1">
                              <Printer className="h-3 w-3 text-gray-400" />
                              <select
                                value={item.printer_assigned || ''}
                                onChange={(e) => updatePrinterAssignmentDebounced(item.id, e.target.value)}
                                className="text-xs border border-gray-300 rounded px-1.5 py-0.5 focus:outline-none focus:ring-1 focus:ring-gray-500 focus:border-gray-500 disabled:opacity-50"
                              >
                                <option value="">Select</option>
                                {printerOptions.map((printer) => (
                                  <option key={printer} value={printer}>
                                    {printer}
                                  </option>
                                ))}
                              </select>
                            </div>
                          </td>
                          <td className="px-3 py-1.5">
                            <select
                              value={item.choke || ''}
                              onChange={(e) => updateChokeAssignmentDebounced(item.id, e.target.value ? parseInt(e.target.value) : null)}
                              className="text-xs border border-gray-300 rounded px-1 py-0.5 focus:outline-none focus:ring-1 focus:ring-gray-500 focus:border-gray-500 disabled:opacity-50 w-12"
                              style={{ minWidth: '3ch' }}
                            >
                              <option value="">-</option>
                              {Array.from({ length: 15 }, (_, i) => i + 1).map((num) => (
                                <option key={num} value={num}>
                                  {num}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="px-3 py-1.5">
                            <select
                              value={item.eclosion_mode || ''}
                              onChange={(e) => updateEclosionModeDebounced(item.id, e.target.value || null)}
                              className="text-xs border border-gray-300 rounded px-1.5 py-0.5 focus:outline-none focus:ring-1 focus:ring-gray-500 focus:border-gray-500 disabled:opacity-50"
                            >
                              <option value="">-</option>
                              <option value="Normal">Normal</option>
                              <option value="Off">Off</option>
                              <option value="Light">Light</option>
                              <option value="Depth">Depth</option>
                              <option value="Super">Super</option>
                            </select>
                          </td>
                          <td className="px-3 py-1.5">
                            <select
                              value={item.eclosion_type || ''}
                              onChange={(e) => updateEclosionTypeDebounced(item.id, e.target.value || null)}
                              className="text-xs border border-gray-300 rounded px-1.5 py-0.5 focus:outline-none focus:ring-1 focus:ring-gray-500 focus:border-gray-500 disabled:opacity-50"
                            >
                              <option value="">-</option>
                              <option value="Fog Type">Fog Type</option>
                              <option value="Strong A">Strong A</option>
                              <option value="Strong B">Strong B</option>
                              <option value="Fix Type">Fix Type</option>
                              <option value="Rand Type">Rand Type</option>
                              <option value="Asymmetry">Asymmetry</option>
                            </select>
                          </td>
                          <td className="px-3 py-1.5">
                            <div className="flex space-x-1">
                              {item.source_file_url && (
                                <button
                                  onClick={async () => {
                                    if (downloadingItemId === `source-${item.id}`) return;
                                    setDownloadingItemId(`source-${item.id}`);
                                    try {
                                      const downloadUrl = item.source_file_url!;
                                      const response = await fetch(downloadUrl);
                                      if (!response.ok) throw new Error('Download failed');
                                      const blob = await response.blob();
                                      const url = window.URL.createObjectURL(blob);
                                      const link = document.createElement('a');
                                      link.href = url;
                                      const customerName = order.customer_name.replace(/[^a-zA-Z0-9]/g, '_');
                                      const orderNumber = order.order_number;
                                      const fileName = item.source_file_url.split('/').pop() || 'source_file';
                                      link.download = `${customerName}_${orderNumber}_source_${fileName}`;
                                      document.body.appendChild(link);
                                      link.click();
                                      document.body.removeChild(link);
                                      window.URL.revokeObjectURL(url);
                                    } catch (error) {
                                      console.error('Download error:', error);
                                      setError('Failed to download source file. Please try again.');
                                    } finally {
                                      setDownloadingItemId(null);
                                    }
                                  }}
                                  disabled={downloadingItemId === `source-${item.id}`}
                                  className="flex items-center space-x-0.5 px-2 py-1 text-[10px] bg-blue-600 text-white rounded hover:bg-blue-700 transition-colors font-medium disabled:opacity-50"
                                  title="Download customer's original file"
                                >
                                  {downloadingItemId === `source-${item.id}` ? (
                                    <Loader2 className="h-3 w-3 animate-spin" />
                                  ) : (
                                    <Download className="h-3 w-3" />
                                  )}
                                  <span>Source</span>
                                </button>
                              )}
                              <button
                                onClick={async () => {
                                  if (downloadingItemId === `sheet-${item.id}`) return;
                                  setDownloadingItemId(`sheet-${item.id}`);
                                  try {
                                    let downloadUrl = item.artwork_file_url;
                                    let fileExt = item.artwork_file_name.split('.').pop() || 'png';

                                    if (downloadUrl.startsWith('blob:')) {
                                      if (item.demo_preview_url && item.demo_preview_url.startsWith('data:')) {
                                        downloadUrl = item.demo_preview_url;
                                        fileExt = 'jpg';
                                      } else {
                                        setError('This file was created with a temporary URL that is no longer valid. The original file cannot be recovered.');
                                        return;
                                      }
                                    }

                                    if (downloadUrl.startsWith('data:')) {
                                      const link = document.createElement('a');
                                      link.href = downloadUrl;
                                      const customerName = order.customer_name.replace(/[^a-zA-Z0-9]/g, '_');
                                      const orderNumber = order.order_number;
                                      const artworkNameWithoutExt = item.artwork_file_name.replace(/\.[^/.]+$/, '');
                                      link.download = `${customerName}_${orderNumber}_${artworkNameWithoutExt}_${item.number_of_sheets}sheets.${fileExt}`;
                                      document.body.appendChild(link);
                                      link.click();
                                      document.body.removeChild(link);
                                      return;
                                    }

                                    const response = await fetch(downloadUrl);
                                    if (!response.ok) throw new Error('Download failed');
                                    const blob = await response.blob();
                                    const url = window.URL.createObjectURL(blob);
                                    const link = document.createElement('a');
                                    link.href = url;
                                    const artworkNameWithoutExt = item.artwork_file_name.replace(/\.[^/.]+$/, '');
                                    const customerName = order.customer_name.replace(/[^a-zA-Z0-9]/g, '_');
                                    const orderNumber = order.order_number;
                                    link.download = `${customerName}_${orderNumber}_${artworkNameWithoutExt}_${item.number_of_sheets}sheets.${fileExt}`;
                                    document.body.appendChild(link);
                                    link.click();
                                    document.body.removeChild(link);
                                    window.URL.revokeObjectURL(url);
                                  } catch (error) {
                                    console.error('Download error:', error);
                                    setError('Failed to download calculator sheet. Please try again.');
                                  } finally {
                                    setDownloadingItemId(null);
                                  }
                                }}
                                disabled={downloadingItemId === `sheet-${item.id}`}
                                className="flex items-center space-x-0.5 px-2 py-1 text-[10px] bg-green-600 text-white rounded hover:bg-green-700 transition-colors font-medium disabled:opacity-50"
                                title="Download calculator sheet"
                              >
                                {downloadingItemId === `sheet-${item.id}` ? (
                                  <Loader2 className="h-3 w-3 animate-spin" />
                                ) : (
                                  <Download className="h-3 w-3" />
                                )}
                                <span>Sheet</span>
                              </button>
                              <button
                                onClick={() => {
                                  let previewUrl: string | null = null;

                                  if (item.demo_preview_url && !item.demo_preview_url.startsWith('blob:')) {
                                    previewUrl = item.demo_preview_url;
                                  } else if (item.original_artwork_url && !item.original_artwork_url.startsWith('blob:')) {
                                    previewUrl = item.original_artwork_url;
                                  } else if (item.artwork_file_url && !item.artwork_file_url.startsWith('blob:')) {
                                    previewUrl = item.artwork_file_url;
                                  } else if (item.demo_preview_url?.startsWith('data:')) {
                                    previewUrl = item.demo_preview_url;
                                  }

                                  if (previewUrl) {
                                    setPreviewFile({ url: previewUrl, name: item.artwork_file_name });
                                  } else {
                                    setError('No preview available for this file. The original file URL has expired.');
                                  }
                                }}
                                className="flex items-center space-x-0.5 px-1.5 py-1 text-[10px] bg-blue-100 text-blue-700 rounded hover:bg-blue-200 transition-colors"
                                title="Preview artwork file"
                              >
                                <Eye className="h-3 w-3" />
                                <span>View</span>
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Order Actions */}
              <div className="px-4 py-2 bg-gray-50 border-t">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center space-x-3">
                    <div>
                      <label className="block text-[10px] font-medium text-gray-700 mb-0.5 leading-tight">Order Status</label>
                      <select
                        value={order.status}
                        onChange={(e) => updateOrderStatusImmediate(order.id, e.target.value)}
                        className="text-xs border border-gray-300 rounded px-2 py-1 focus:outline-none focus:ring-1 focus:ring-gray-500 focus:border-gray-500 bg-white min-w-[100px]"
                      >
                        <option value="pending">Pending</option>
                        <option value="processing">Processing</option>
                        <option value="completed">Completed</option>
                        <option value="cancelled">Cancelled</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] font-medium text-gray-700 mb-0.5 leading-tight">Tracking Number</label>
                      <div className="flex items-center space-x-1.5">
                        <input
                          type="text"
                          value={order.tracking_number || ''}
                          onChange={(e) => updateTrackingNumberDebounced(order.id, e.target.value)}
                          placeholder="Enter tracking number"
                          className="text-xs border border-gray-300 rounded px-2 py-1 focus:outline-none focus:ring-1 focus:ring-gray-500 focus:border-gray-500 w-40 bg-white"
                        />
                        {order.tracking_number && generateTrackingLink(order.tracking_number) && (
                          <a
                            href={generateTrackingLink(order.tracking_number)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center space-x-0.5 px-1.5 py-1 bg-blue-100 text-blue-700 rounded hover:bg-blue-200 transition-colors text-[10px]"
                            title="Track package with DPD"
                          >
                            <ExternalLink className="h-3 w-3" />
                            <span>Track</span>
                          </a>
                        )}
                      </div>
                    </div>
                    <div>
                      <label className="block text-[10px] font-medium text-gray-700 mb-0.5 leading-tight">Tracking URL</label>
                      <div className="flex items-center space-x-1.5">
                        <input
                          type="url"
                          value={order.tracking_url || ''}
                          onChange={(e) => updateTrackingUrlDebounced(order.id, e.target.value)}
                          placeholder="Enter tracking URL"
                          className="text-xs border border-gray-300 rounded px-2 py-1 focus:outline-none focus:ring-1 focus:ring-gray-500 focus:border-gray-500 w-60 bg-white"
                        />
                        {order.tracking_url && (
                          <a
                            href={order.tracking_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center space-x-0.5 px-1.5 py-1 bg-blue-100 text-blue-700 rounded hover:bg-blue-200 transition-colors text-[10px]"
                            title="Open tracking URL"
                          >
                            <ExternalLink className="h-3 w-3" />
                            <span>Open</span>
                          </a>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center space-x-1.5">
                    <button
                      onClick={() => setExpandedNotesOrderId(expandedNotesOrderId === order.id ? null : order.id)}
                      className={`flex items-center space-x-1 px-2.5 py-1.5 rounded transition-colors text-xs ${
                        order.admin_notes
                          ? 'bg-amber-100 text-amber-700 hover:bg-amber-200'
                          : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                      }`}
                      title={order.admin_notes ? 'View/Edit Notes' : 'Add Notes'}
                    >
                      <MessageSquare className="h-3 w-3" />
                      <span>Notes</span>
                      {order.admin_notes && <span className="w-1.5 h-1.5 bg-amber-500 rounded-full"></span>}
                    </button>
                    <button
                      onClick={() => downloadAllArtwork(order)}
                      disabled={downloadingOrderId === order.id}
                      className="flex items-center space-x-1 px-2.5 py-1.5 bg-teal-600 text-white rounded hover:bg-teal-700 transition-colors text-xs disabled:opacity-50"
                      title="Download all artwork as ZIP"
                    >
                      {downloadingOrderId === order.id ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <Archive className="h-3 w-3" />
                      )}
                      <span>All Files</span>
                    </button>
                    <button
                      onClick={async () => await generateInvoicePDF(order)}
                      className="flex items-center space-x-1 px-2.5 py-1.5 bg-blue-600 text-white rounded hover:bg-blue-700 transition-colors text-xs"
                    >
                      <Download className="h-3 w-3" />
                      <span>Invoice</span>
                    </button>
                    <button
                      onClick={async () => {
                        try {
                          await generatePackingSheetPDF(order);
                        } catch (error) {
                          console.error('Error generating packing sheet:', error);
                          setError('Failed to generate packing sheet: ' + (error as Error).message);
                        }
                      }}
                      className="flex items-center space-x-1 px-2.5 py-1.5 bg-green-600 text-white rounded hover:bg-green-700 transition-colors text-xs"
                    >
                      <FileText className="h-3 w-3" />
                      <span>Packing</span>
                    </button>
                  </div>
                </div>

                {expandedNotesOrderId === order.id && (
                  <div className="mt-3 pt-3 border-t border-gray-200">
                    <div className="flex items-center justify-between mb-1">
                      <label className="block text-xs font-medium text-gray-700">
                        Admin Notes (internal only)
                      </label>
                      {notesSavingStates[order.id] ? (
                        <span className="text-[10px] text-gray-500 flex items-center space-x-1">
                          <Loader2 className="h-3 w-3 animate-spin" />
                          <span>Saving...</span>
                        </span>
                      ) : notesSaveTimestamps[order.id] ? (
                        <span className="text-[10px] text-green-600 flex items-center space-x-1">
                          <CheckCircle className="h-3 w-3" />
                          <span>Saved {notesSaveTimestamps[order.id].toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}</span>
                        </span>
                      ) : null}
                    </div>
                    <textarea
                      value={order.admin_notes || ''}
                      onChange={(e) => updateAdminNotesDebounced(order.id, e.target.value)}
                      placeholder="Add internal notes about this order..."
                      rows={3}
                      className="w-full text-sm border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 resize-none"
                    />
                  </div>
                )}
              </div>
            </div>
            ))}

            {filteredAndSortedOrders.length === 0 && (
              <div className="bg-white shadow-lg rounded-lg p-12">
                <div className="text-center">
                  <Package className="mx-auto h-12 w-12 text-gray-400 mb-4" />
                  <h3 className="text-lg font-medium text-gray-900 mb-2">No Orders Found</h3>
                  <p className="text-gray-600">No orders match your current filters.</p>
                </div>
              </div>
            )}

            {totalPages > 1 && (
              <div className="bg-white shadow-lg rounded-lg px-6 py-4">
                <div className="flex items-center justify-between">
                  <div className="text-sm text-gray-600">
                    Page {currentPage} of {totalPages}
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setCurrentPage(1)}
                      disabled={currentPage === 1}
                      className="p-2 rounded-lg border border-gray-300 hover:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                      title="First page"
                    >
                      <ChevronsLeft className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                      disabled={currentPage === 1}
                      className="p-2 rounded-lg border border-gray-300 hover:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                      title="Previous page"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </button>

                    <div className="flex items-center gap-1">
                      {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                        let pageNum: number;
                        if (totalPages <= 5) {
                          pageNum = i + 1;
                        } else if (currentPage <= 3) {
                          pageNum = i + 1;
                        } else if (currentPage >= totalPages - 2) {
                          pageNum = totalPages - 4 + i;
                        } else {
                          pageNum = currentPage - 2 + i;
                        }
                        return (
                          <button
                            key={pageNum}
                            onClick={() => setCurrentPage(pageNum)}
                            className={`px-3 py-1 rounded-lg text-sm font-medium transition-colors ${
                              currentPage === pageNum
                                ? 'bg-gray-600 text-white'
                                : 'border border-gray-300 hover:bg-gray-100'
                            }`}
                          >
                            {pageNum}
                          </button>
                        );
                      })}
                    </div>

                    <button
                      onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                      disabled={currentPage === totalPages}
                      className="p-2 rounded-lg border border-gray-300 hover:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                      title="Next page"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => setCurrentPage(totalPages)}
                      disabled={currentPage === totalPages}
                      className="p-2 rounded-lg border border-gray-300 hover:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                      title="Last page"
                    >
                      <ChevronsRight className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {previewFile && (
        <FilePreviewModal
          fileUrl={previewFile.url}
          fileName={previewFile.name}
          onClose={() => setPreviewFile(null)}
        />
      )}
    </>
  );
};

export default AdminDashboard;