import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate, useSearchParams, useLocation } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import { products } from '../../stripe-config';
import { useOrderFormAutoSave } from '../../hooks/useOrderFormAutoSave';
import { useShippingOptions } from '../../hooks/useShippingOptions';
import { AutoSaveIndicator } from './AutoSaveIndicator';
import DraftRestoreModal from './DraftRestoreModal';
import FolderSelectionModal from '../FileManager/FolderSelectionModal';
import EnhancedFileManager, { SavedFile, UserFolder } from '../FileManager/EnhancedFileManager';
import FilePreview from '../FileManager/FilePreview';
import Footer from '../Footer';
import {
  Upload, Package, MapPin, CreditCard, Plus, Trash2,
  FileText, Building, User, Mail, Phone, Eye, Download, X,
  AlertTriangle, CheckCircle, Calculator, Folder, Star, StarOff, ArrowLeft
} from 'lucide-react';

interface OrderItem {
  id: string;
  artworkName: string;
  artworkUrl: string;
  fileType: string;
  fileSize: number;
  numberOfSheets: number;
  pricePerSheet: number;
  totalPrice: number;
  productId: string;
  productName: string;
  productDescription: string;
  imageLoadError?: boolean;
  printerAssigned?: string | null;
  choke?: number | null;
  eclosionMode?: string | null;
  eclosionType?: string | null;
  productionFileId?: string | null;
  calculationId?: string | null;
  sheetName?: string;
  originalArtworkUrl?: string;
  demoPreviewUrl?: string;
  sourceFileUrl?: string;
  sourceFileName?: string;
  sourceFileType?: string;
}

interface Address {
  name: string;
  company: string;
  address_line_1: string;
  address_line_2: string;
  city: string;
  postal_code: string;
  country: string;
}

interface SavedAddress extends Address {
  id: string;
  address_name: string;
  is_default: boolean;
  created_at: string;
}

const OrderForm: React.FC = () => {
  const { profile, user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const editOrderId = searchParams.get('edit');
  const isReorder = searchParams.get('reorder') === 'true';
  const fromBasket = searchParams.get('fromBasket') === 'true';
  const customerId = searchParams.get('customerId');

  const calculationData = location.state?.calculationData;
  const calculationId = location.state?.calculationId;
  const productionFileId = location.state?.productionFileId;
  const sourceFileFromCalculator = location.state?.sourceFile;
  const gangSheetData = location.state?.gangSheetData;

  // Auto-save hook
  const {
    autoSaveState,
    performAutoSave,
    markAsChanged,
    clearAutoSave,
    forceSave,
    showDraftModal,
    draftData,
    restoreDraft,
    discardDraft,
    cancelDraftRestore,
    loadOrderData,
  } = useOrderFormAutoSave({ enabled: !editOrderId, userId: user?.id });

  // Form state
  const [orderItems, setOrderItems] = useState<OrderItem[]>([]);
  const [deliveryAddress, setDeliveryAddress] = useState<Address>({
    name: '',
    company: '',
    address_line_1: '',
    address_line_2: '',
    city: '',
    postal_code: '',
    country: 'UK'
  });
  const [billingAddress, setBillingAddress] = useState<Address>({
    name: '',
    company: '',
    address_line_1: '',
    address_line_2: '',
    city: '',
    postal_code: '',
    country: 'UK'
  });
  const [deliveryOption, setDeliveryOption] = useState('dpd-next-day');
  const [companyName, setCompanyName] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [notes, setNotes] = useState('');
  const [useBillingAsDelivery, setUseBillingAsDelivery] = useState(true);

  // UI state
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [previewSavedFile, setPreviewSavedFile] = useState<SavedFile | null>(null);
  const [selectedFiles, setSelectedFiles] = useState<SavedFile[]>([]);
  const [showFileManager, setShowFileManager] = useState(false);

  // Folder selection state
  const [showFolderSelectionModal, setShowFolderSelectionModal] = useState(false);
  const [filesToAssignFolder, setFilesToAssignFolder] = useState<SavedFile[]>([]);
  const [isAssigningFolder, setIsAssigningFolder] = useState(false);
  const [folders, setFolders] = useState<UserFolder[]>([]);

  // Saved addresses state
  const [savedAddresses, setSavedAddresses] = useState<SavedAddress[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState<string>('');
  const [showAddressForm, setShowAddressForm] = useState(false);
  const [addressName, setAddressName] = useState('');
  const [savingAddress, setSavingAddress] = useState(false);
  const [addressSaveSuccess, setAddressSaveSuccess] = useState(false);

  // Ref to track if gang sheet has been added (prevents duplicate additions in StrictMode)
  const gangSheetAddedRef = useRef(false);

  // Fetch saved addresses
  const fetchSavedAddresses = async () => {
    try {
      console.log('📋 Fetching saved addresses for user:', user?.id);

      const { data, error } = await supabase
        .from('saved_addresses')
        .select('*')
        .eq('user_id', user?.id)
        .order('is_default', { ascending: false })
        .order('created_at', { ascending: false });

      if (error) throw error;

      console.log('✅ Fetched addresses:', data?.length || 0, 'addresses');
      setSavedAddresses(data || []);

      // Auto-load default address if no address is currently set
      const defaultAddress = data?.find(addr => addr.is_default);
      if (defaultAddress && !deliveryAddress.name) {
        console.log('🏠 Loading default address:', defaultAddress.address_name);
        loadSavedAddress(defaultAddress.id);
      }
    } catch (err: any) {
      console.error('❌ Failed to fetch saved addresses:', err);
    }
  };

  // Load a saved address
  const loadSavedAddress = (addressId: string) => {
    const address = savedAddresses.find(addr => addr.id === addressId);
    if (address) {
      setSelectedAddressId(addressId);
      setDeliveryAddress({
        name: address.name,
        company: address.company || '',
        address_line_1: address.address_line_1,
        address_line_2: address.address_line_2 || '',
        city: address.city,
        postal_code: address.postal_code,
        country: address.country
      });
      markAsChanged();
    }
  };

  // Save current address
  const saveCurrentAddress = async () => {
    if (!addressName.trim()) {
      setError('Please enter a name for this address');
      return;
    }

    if (!user?.id) {
      setError('User not authenticated. Please sign in again.');
      return;
    }

    setSavingAddress(true);
    setAddressSaveSuccess(false);
    setError('');

    try {
      console.log('💾 Saving address with user_id:', user?.id);

      // Verify user profile exists before saving address
      const { data: profileCheck, error: profileError } = await supabase
        .from('profiles')
        .select('id')
        .eq('id', user.id)
        .maybeSingle();

      if (profileError) {
        console.error('Profile check error:', profileError);
        throw new Error('Unable to verify your account. Please try again.');
      }

      if (!profileCheck) {
        console.error('Profile not found for user:', user.id);
        throw new Error('Your account profile is being set up. Please wait a moment and try again.');
      }

      const { data, error } = await supabase
        .from('saved_addresses')
        .insert({
          user_id: user?.id,
          address_name: addressName,
          name: deliveryAddress.name,
          company: deliveryAddress.company || null,
          address_line_1: deliveryAddress.address_line_1,
          address_line_2: deliveryAddress.address_line_2 || null,
          city: deliveryAddress.city,
          postal_code: deliveryAddress.postal_code,
          country: deliveryAddress.country,
          is_default: savedAddresses.length === 0
        })
        .select()
        .single();

      if (error) {
        console.error('❌ Save address error:', error);
        // Better error handling for foreign key constraint
        if (error.code === '23503' && error.message?.includes('saved_addresses_user_id_fkey')) {
          throw new Error('Your account profile is not ready yet. Please refresh the page and try again.');
        }
        throw error;
      }

      console.log('✅ Address saved successfully:', data);

      setAddressName('');
      setShowAddressForm(false);
      setAddressSaveSuccess(true);

      await fetchSavedAddresses();

      setTimeout(() => setAddressSaveSuccess(false), 3000);
    } catch (err: any) {
      console.error('❌ Failed to save address:', err);
      const errorMessage = err.message || 'Unknown error occurred';
      setError('Failed to save address: ' + errorMessage);
    } finally {
      setSavingAddress(false);
    }
  };

  // Set address as default
  const setAsDefaultAddress = async (addressId: string) => {
    try {
      // Remove default from all addresses
      await supabase
        .from('saved_addresses')
        .update({ is_default: false })
        .eq('user_id', user?.id);

      // Set new default
      const { error } = await supabase
        .from('saved_addresses')
        .update({ is_default: true })
        .eq('id', addressId);

      if (error) throw error;
      await fetchSavedAddresses();
    } catch (err: any) {
      setError('Failed to set default address: ' + err.message);
    }
  };

  // Delete address
  const deleteAddress = async (addressId: string) => {
    if (!window.confirm('Are you sure you want to delete this address?')) {
      return;
    }

    try {
      const { error } = await supabase
        .from('saved_addresses')
        .delete()
        .eq('id', addressId);

      if (error) throw error;
      await fetchSavedAddresses();
    } catch (err: any) {
      setError('Failed to delete address: ' + err.message);
    }
  };

  // Load shipping options from database
  const { shippingOptions, getShippingCost } = useShippingOptions();

  // Load profile data
  useEffect(() => {
    if (profile) {
      setCompanyName(profile.company_name || '');
      setCustomerName(profile.customer_name || '');
    }
  }, [profile]);

  // Handle customer reorders
  useEffect(() => {
    if (isReorder) {
      // Check for admin-initiated reorder first
      if (customerId) {
        console.log('🔄 Loading admin-initiated reorder for customer:', customerId);
        const savedData = localStorage.getItem(`orderForm_draft_${customerId}`);
        if (savedData) {
          try {
            const reorderData = JSON.parse(savedData);
            console.log('📦 Restoring reorder data:', reorderData);

            setOrderItems(reorderData.orderItems || []);
            setDeliveryAddress(reorderData.deliveryAddress || deliveryAddress);
            setBillingAddress(reorderData.billingAddress || billingAddress);
            setDeliveryOption(reorderData.deliveryOption || 'dpd-next-day');
            setCompanyName(reorderData.companyName || companyName);
            setCustomerName(reorderData.customerName || customerName);
            setNotes(reorderData.notes || '');

            localStorage.removeItem(`orderForm_draft_${customerId}`);

            const newSearchParams = new URLSearchParams(searchParams);
            newSearchParams.delete('reorder');
            newSearchParams.delete('customerId');
            navigate(`/?${newSearchParams.toString()}`, { replace: true });

            console.log('✅ Reorder data loaded successfully');
          } catch (err) {
            console.error('❌ Failed to parse reorder data:', err);
          }
        }
      } else {
        // Handle regular customer reorder from sessionStorage
        console.log('🔄 Loading customer reorder...');
        const savedData = sessionStorage.getItem('reorderData');
        if (savedData) {
          try {
            const reorderData = JSON.parse(savedData);
            console.log('📦 Restoring reorder data:', reorderData);

            // Map the reorder data to order items with eclosion settings
            const items: OrderItem[] = reorderData.orderItems.map((item: any) => ({
              id: item.id,
              artworkName: item.artworkName,
              artworkUrl: item.artworkUrl,
              fileType: item.fileType || 'image/png',
              fileSize: item.fileSize || 0,
              numberOfSheets: item.numberOfSheets,
              pricePerSheet: item.pricePerSheet || 6.55,
              totalPrice: (item.numberOfSheets || 1) * (item.pricePerSheet || 6.55),
              productId: item.productId || '',
              productName: item.productName || '',
              productDescription: item.productDescription || '',
              printerAssigned: item.printerAssigned || null,
              choke: item.choke || null,
              eclosionMode: item.eclosionMode || null,
              eclosionType: item.eclosionType || null
            }));

            setOrderItems(items);
            if (reorderData.deliveryAddress) {
              setDeliveryAddress(reorderData.deliveryAddress);
            }

            // Clear sessionStorage after loading
            sessionStorage.removeItem('reorderData');

            const newSearchParams = new URLSearchParams(searchParams);
            newSearchParams.delete('reorder');
            navigate(`/orders/new${newSearchParams.toString() ? `?${newSearchParams.toString()}` : ''}`, { replace: true });

            console.log('✅ Reorder data loaded successfully');
          } catch (err) {
            console.error('❌ Failed to parse reorder data:', err);
          }
        }
      }
    }
  }, [isReorder, customerId, searchParams, navigate]);

  // Handle restoration from basket navigation
  useEffect(() => {
    if (fromBasket && user?.id && draftData) {
      console.log('🔙 Restoring order from basket navigation...');

      // Automatically restore the draft data since user is coming back from basket
      setOrderItems(draftData.orderItems || []);
      setDeliveryAddress(draftData.deliveryAddress || {
        street: '',
        city: '',
        postcode: '',
        country: 'United Kingdom'
      });
      setBillingAddress(draftData.billingAddress || {
        street: '',
        city: '',
        postcode: '',
        country: 'United Kingdom'
      });
      setDeliveryOption(draftData.deliveryOption || 'dpd-next-day');
      setCompanyName(draftData.companyName || '');
      setCustomerName(draftData.customerName || '');
      setNotes(draftData.notes || '');

      console.log('✅ Order data auto-restored from basket');

      // Close the draft modal since we're auto-restoring
      cancelDraftRestore();

      // Clear the fromBasket flag from URL without changing the path
      const newSearchParams = new URLSearchParams(searchParams);
      newSearchParams.delete('fromBasket');
      const queryString = newSearchParams.toString();
      navigate(`/orders/new${queryString ? `?${queryString}` : ''}`, { replace: true });
    }
  }, [fromBasket, user?.id, draftData, cancelDraftRestore, searchParams, navigate]);

  // Auto-add calculator data to order when navigating from calculator
  useEffect(() => {
    if (calculationData && orderItems.length === 0) {
      console.log('🧮 Auto-adding calculator data to order...');
      addCalculatorDataToOrder();
    }
  }, [calculationData]);

  // Auto-add gang sheet data to order when navigating from gang sheet builder
  useEffect(() => {
    if (gangSheetData && !gangSheetAddedRef.current) {
      console.log('📦 Auto-adding gang sheet data to order...');
      gangSheetAddedRef.current = true;
      addGangSheetDataToOrder();
    }
  }, [gangSheetData]);

  // Load folders
  useEffect(() => {
    if (user?.id) {
      fetchFolders();
      fetchSavedAddresses();
    }
  }, [user?.id]);

  const fetchFolders = async () => {
    try {
      const { data, error } = await supabase
        .from('user_folders')
        .select('*')
        .eq('user_id', user?.id)
        .order('name');

      if (error) throw error;

      // Build hierarchical structure
      const folderMap = new Map();
      const rootFolders: UserFolder[] = [];

      data?.forEach(folder => {
        folderMap.set(folder.id, { ...folder, children: [] });
      });

      data?.forEach(folder => {
        if (folder.parent_id) {
          const parent = folderMap.get(folder.parent_id);
          if (parent) {
            parent.children.push(folderMap.get(folder.id));
          }
        } else {
          rootFolders.push(folderMap.get(folder.id));
        }
      });

      setFolders(rootFolders);
    } catch (err: any) {
      console.error('Failed to load folders:', err);
    }
  };

  // Handle new files uploaded that need folder assignment
  const handleNewFilesUploaded = useCallback((newlyUploadedFiles: SavedFile[]) => {
    setFilesToAssignFolder(newlyUploadedFiles);
    setShowFolderSelectionModal(true);
  }, []);

  // Handle folder assignment
  const handleFolderAssigned = async (selectedFolder: UserFolder | null) => {
    setIsAssigningFolder(true);
    try {
      // Update each file with the selected folder
      for (const file of filesToAssignFolder) {
        const { error } = await supabase
          .from('saved_files')
          .update({
            folder_id: selectedFolder?.id || null,
            folder_path: selectedFolder?.path || '',
            updated_at: new Date().toISOString()
          })
          .eq('id', file.id);

        if (error) throw error;
      }

      // Add files to order items
      // Default product: DTF Sheet {1m} 560*1000mm
      const defaultProduct = products.find(p => p.id === 'prod_Sj3ZpYdoiVwPsz');

      const newOrderItems: OrderItem[] = filesToAssignFolder.map((file, index) => {
        return {
          id: (orderItems.length + index + 1).toString(),
          artworkName: file.name,
          artworkUrl: file.file_url,
          fileType: file.file_type,
          fileSize: file.file_size,
          numberOfSheets: 1,
          pricePerSheet: defaultProduct?.price || 6.55,
          totalPrice: defaultProduct?.price || 6.55,
          productId: defaultProduct?.id || '',
          productName: defaultProduct?.name || '',
          productDescription: defaultProduct?.description || '',
        };
      });

      setOrderItems(prev => [...prev, ...newOrderItems]);
      markAsChanged();

      // Clear folder selection state
      setFilesToAssignFolder([]);
      setShowFolderSelectionModal(false);
    } catch (err: any) {
      setError('Failed to assign folder: ' + err.message);
    } finally {
      setIsAssigningFolder(false);
    }
  };

  // Handle draft restoration
  const handleRestoreDraft = useCallback(() => {
    const restored = restoreDraft();
    if (restored) {
      setOrderItems(restored.orderItems || []);
      setDeliveryAddress(restored.deliveryAddress || deliveryAddress);
      setBillingAddress(restored.billingAddress || billingAddress);
      setDeliveryOption(restored.deliveryOption || 'dpd-next-day');
      setCompanyName(restored.companyName || companyName);
      setCustomerName(restored.customerName || customerName);
      setNotes(restored.notes || '');
    }
  }, [restoreDraft, deliveryAddress, billingAddress, companyName, customerName]);

  // Auto-save when form data changes
  useEffect(() => {
    if (!showDraftModal && orderItems.length > 0) {
      const formData = {
        orderItems,
        deliveryAddress,
        billingAddress,
        deliveryOption,
        companyName,
        customerName,
        notes,
      };
      performAutoSave(formData);
    }
  }, [orderItems, deliveryAddress, billingAddress, deliveryOption, companyName, customerName, notes, performAutoSave, showDraftModal]);


  // Handle file selection from file manager
  const handleFileSelect = (file: SavedFile) => {
    if (selectedFiles.find(f => f.id === file.id)) {
      setSelectedFiles(prev => prev.filter(f => f.id !== file.id));
    } else {
      setSelectedFiles(prev => [...prev, file]);
    }
  };

  // Add selected files to order
  const addSelectedFilesToOrder = () => {
    const newOrderItems: OrderItem[] = selectedFiles.map((file, index) => {
      const defaultProduct = products[4]; // Default to 1m sheet
      return {
        id: (orderItems.length + index + 1).toString(),
        artworkName: file.name,
        artworkUrl: file.file_url,
        fileType: file.file_type,
        fileSize: file.file_size,
        numberOfSheets: 1,
        pricePerSheet: defaultProduct.price || 6.55,
        totalPrice: defaultProduct.price || 6.55,
        productId: defaultProduct.id,
        productName: defaultProduct.name,
        productDescription: defaultProduct.description,
      };
    });

    setOrderItems(prev => [...prev, ...newOrderItems]);
    setSelectedFiles([]);
    setShowFileManager(false);
    markAsChanged();
  };

  // Calculate totals
  const subtotal = orderItems.reduce((sum, item) => sum + item.totalPrice, 0);
  const shippingCost = getShippingCost(deliveryOption);
  const vatAmount = (subtotal + shippingCost) * 0.2;
  const totalAmount = subtotal + vatAmount + shippingCost;

  // Update item
  const updateOrderItem = (id: string, updates: Partial<OrderItem>) => {
    setOrderItems(prev => prev.map(item => {
      if (item.id === id) {
        const updated = { ...item, ...updates };
        if ('numberOfSheets' in updates || 'pricePerSheet' in updates) {
          updated.totalPrice = updated.numberOfSheets * updated.pricePerSheet;
        }
        return updated;
      }
      return item;
    }));
    markAsChanged();
  };

  // Remove item
  const removeOrderItem = (id: string) => {
    setOrderItems(prev => prev.filter(item => item.id !== id));
    markAsChanged();
  };

  const uploadBlobOrDataUrl = async (url: string, prefix: string): Promise<string | null> => {
    if (!user?.id || !url) return null;
    if (!url.startsWith('blob:') && !url.startsWith('data:')) {
      if (url.startsWith('http')) return url;
      return null;
    }

    try {
      console.log(`📤 Uploading ${prefix} to permanent storage...`);
      const response = await fetch(url);
      const blob = await response.blob();

      const timestamp = Date.now();
      const extension = blob.type.includes('png') ? 'png' : blob.type.includes('jpeg') || blob.type.includes('jpg') ? 'jpg' : 'png';
      const fileName = `${timestamp}_${prefix}.${extension}`;
      const storagePath = `artwork/${user.id}/${fileName}`;

      const { error: uploadError } = await supabase.storage
        .from('artwork-files')
        .upload(storagePath, blob, {
          contentType: blob.type || 'image/png',
          cacheControl: '3600',
          upsert: false
        });

      if (uploadError) {
        console.error(`❌ ${prefix} upload failed:`, uploadError);
        return null;
      }

      const { data: urlData } = supabase.storage
        .from('artwork-files')
        .getPublicUrl(storagePath);

      console.log(`✅ ${prefix} uploaded:`, urlData.publicUrl);
      return urlData.publicUrl;
    } catch (err) {
      console.error(`❌ Error uploading ${prefix}:`, err);
      return null;
    }
  };

  const addCalculatorDataToOrder = async () => {
    if (!calculationData) {
      console.warn('⚠️ No calculation data available');
      return;
    }

    const sheetDisplayName = calculationData.sheetName
      ? calculationData.sheetName
      : `Custom Sheet - ${calculationData.artworkFilename || 'Calculator'}`;

    const totalSheets = calculationData.totalSheets || 1;
    const totalCost = calculationData.totalCost || 0;
    const pricePerSheet = totalCost / totalSheets;

    const verifyTotalCost = (calculationData.costPerTransfer || 0) * (calculationData.quantity || 0);
    const costMatch = Math.abs(verifyTotalCost - totalCost) < 0.01;

    console.log('📊 [CUSTOM SHEET] Adding custom sheet to order:', {
      totalSheets,
      totalCost,
      costPerTransfer: calculationData.costPerTransfer,
      quantity: calculationData.quantity,
      materialUsedMm: calculationData.materialUsedMm,
      calculatedPricePerSheet: pricePerSheet,
      sheetName: sheetDisplayName,
      priceBreakdown: `${totalCost.toFixed(2)} total / ${totalSheets} sheets = ${pricePerSheet.toFixed(2)} per sheet`,
      verification: `${calculationData.costPerTransfer?.toFixed(4)} per logo × ${calculationData.quantity} logos = £${verifyTotalCost.toFixed(2)}`,
      costMatches: costMatch ? '✅' : `❌ Expected £${verifyTotalCost.toFixed(2)} but got £${totalCost.toFixed(2)}`
    });

    if (pricePerSheet <= 0) {
      console.error('❌ [CUSTOM SHEET] Invalid price per sheet:', pricePerSheet);
      alert('Error: Unable to calculate price for custom sheet. Please check the calculator results.');
      return;
    }

    setLoading(true);
    setError('');

    try {
      let sourceFileUrl = undefined;
      let sourceFileName = calculationData.sourceFileName;
      let sourceFileType = calculationData.sourceFileType;

      if (sourceFileFromCalculator && user?.id) {
        console.log('📤 Uploading source file from calculator...');
        const timestamp = Date.now();
        const fileName = `${timestamp}-${sourceFileFromCalculator.name}`;
        const storagePath = `${user.id}/order-source-files/${fileName}`;

        const { error: uploadError } = await supabase.storage
          .from('user-files')
          .upload(storagePath, sourceFileFromCalculator, {
            cacheControl: '3600',
            upsert: false
          });

        if (!uploadError) {
          const { data: urlData } = supabase.storage
            .from('user-files')
            .getPublicUrl(storagePath);
          sourceFileUrl = urlData.publicUrl;
          console.log('✅ Source file uploaded:', sourceFileUrl);
        }
      }

      const artworkUrl = await uploadBlobOrDataUrl(
        calculationData.artworkPreview || calculationData.thumbnailUrl || '',
        'sheet_layout'
      );

      let demoPreviewUrl = calculationData.thumbnailUrl;
      if (calculationData.thumbnailUrl && calculationData.thumbnailUrl !== calculationData.artworkPreview) {
        const uploadedPreview = await uploadBlobOrDataUrl(calculationData.thumbnailUrl, 'preview');
        if (uploadedPreview) demoPreviewUrl = uploadedPreview;
      }

      let originalArtworkUrl = calculationData.artworkPreview;
      if (calculationData.artworkPreview && calculationData.artworkPreview !== calculationData.thumbnailUrl) {
        const uploadedOriginal = await uploadBlobOrDataUrl(calculationData.artworkPreview, 'original');
        if (uploadedOriginal) originalArtworkUrl = uploadedOriginal;
      }

      const customSheetItem: OrderItem = {
        id: Date.now().toString(),
        artworkName: sheetDisplayName,
        artworkUrl: artworkUrl || calculationData.artworkPreview || calculationData.thumbnailUrl || '',
        fileType: 'custom-sheet',
        fileSize: 0,
        numberOfSheets: totalSheets,
        pricePerSheet: pricePerSheet,
        totalPrice: totalCost,
        productId: 'custom-sheet',
        productName: 'Custom Sheets',
        productDescription: `${calculationData.width}mm × ${calculationData.height}mm | ${calculationData.quantity} logos | ${Math.round(calculationData.materialUsedMm || 0)}mm material`,
        productionFileId: productionFileId || undefined,
        calculationId: calculationId || undefined,
        sheetName: calculationData.sheetName || undefined,
        originalArtworkUrl: originalArtworkUrl || undefined,
        demoPreviewUrl: demoPreviewUrl || undefined,
        sourceFileUrl,
        sourceFileName,
        sourceFileType,
      };

      setOrderItems(prev => [...prev, customSheetItem]);
      markAsChanged();
    } catch (err: any) {
      console.error('❌ Error adding calculator data:', err);
      setError('Failed to upload artwork files. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const addGangSheetDataToOrder = async () => {
    if (!gangSheetData) {
      console.warn('⚠️ No gang sheet data available');
      return;
    }

    if (!gangSheetData.name || !gangSheetData.layout || !gangSheetData.files || gangSheetData.files.length === 0) {
      console.error('❌ Invalid gang sheet data structure:', gangSheetData);
      setError('Invalid gang sheet data. Please try again.');
      return;
    }

    const { name, layout, files, sheetWidth, sheetHeight } = gangSheetData;

    // Check if this gang sheet already exists in the order
    const existingGangSheet = orderItems.find(
      item => item.fileType === 'gang-sheet' && item.sheetName === name
    );
    if (existingGangSheet) {
      console.log('⚠️ Gang sheet already exists in order, skipping duplicate addition');
      return;
    }

    if (sheetWidth !== 560 || sheetHeight !== 1000) {
      console.warn('⚠️ Unexpected gang sheet dimensions:', { sheetWidth, sheetHeight });
    }

    const totalItems = layout.placedItems?.length || 0;
    const efficiency = layout.efficiency || 0;
    const usedArea = layout.usedArea || 0;

    const FIXED_PRICE_PER_SHEET = 6.55;
    const numberOfSheets = 1;
    const totalPrice = numberOfSheets * FIXED_PRICE_PER_SHEET;

    console.log('📊 [GANG SHEET] Adding gang sheet to order:', {
      name,
      sheetWidth,
      sheetHeight,
      totalItems,
      efficiency: `${efficiency.toFixed(1)}%`,
      usedArea: `${usedArea.toFixed(0)}mm²`,
      numberOfSheets,
      pricePerSheet: FIXED_PRICE_PER_SHEET,
      totalPrice,
      filesCount: files.length,
    });

    setLoading(true);
    setError('');

    try {
      let thumbnailUrl = null;

      const thumbnailDataUrl = await generateGangSheetThumbnail();
      if (thumbnailDataUrl) {
        thumbnailUrl = await uploadBlobOrDataUrl(thumbnailDataUrl, 'gangsheet_preview');
        console.log('✅ Gang sheet thumbnail uploaded:', thumbnailUrl);
      } else if (files[0]?.artworkFileUrl) {
        thumbnailUrl = files[0].artworkFileUrl;
        console.log('⚠️ Using first file as thumbnail:', thumbnailUrl);
      }

      const totalFileSize = files.reduce((sum, file) => sum + (file.fileSize || 0), 0);

      const productDescription = `${sheetWidth}mm × ${sheetHeight}mm | ${totalItems} items | ${efficiency.toFixed(1)}% efficiency`;

      const gangSheetFilesData = files.map(file => ({
        id: file.id,
        artworkFileName: file.artworkFile?.name || file.artworkFileName,
        artworkStoragePath: file.artworkStoragePath,
        artworkFileUrl: file.artworkFileUrl,
        sourceFileName: file.sourceFileName,
        sourceStoragePath: file.sourceStoragePath,
        quantity: file.quantity,
        artworkWidth: file.artworkWidth,
        artworkHeight: file.artworkHeight,
        rotation: file.rotation,
        spacingTop: file.spacingTop,
        spacingRight: file.spacingRight,
        spacingBottom: file.spacingBottom,
        spacingLeft: file.spacingLeft,
      }));

      const gangSheetItem: OrderItem = {
        id: Date.now().toString(),
        artworkName: name,
        artworkUrl: thumbnailUrl || '',
        fileType: 'gang-sheet',
        fileSize: totalFileSize,
        numberOfSheets,
        pricePerSheet: FIXED_PRICE_PER_SHEET,
        totalPrice,
        productId: 'gang-sheet',
        productName: 'Gang Sheet',
        productDescription,
        sheetName: name,
        originalArtworkUrl: thumbnailUrl || undefined,
      };

      (gangSheetItem as any).gangSheetLayout = JSON.stringify(layout);
      (gangSheetItem as any).gangSheetFilesData = JSON.stringify(gangSheetFilesData);

      setOrderItems(prev => [...prev, gangSheetItem]);
      markAsChanged();
      console.log('✅ Gang sheet added to order successfully');
    } catch (err: any) {
      console.error('❌ Error adding gang sheet data:', err);
      setError('Failed to process gang sheet. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const generateGangSheetThumbnail = async (): Promise<string | null> => {
    if (!gangSheetData?.layout || !gangSheetData?.files) {
      return null;
    }

    try {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      if (!ctx) return null;

      const maxWidth = 1200;
      const maxHeight = 900;
      const sheetWidth = gangSheetData.sheetWidth || 560;
      const sheetHeight = gangSheetData.sheetHeight || 1000;
      const aspectRatio = sheetWidth / sheetHeight;

      let thumbnailWidth = maxWidth;
      let thumbnailHeight = maxWidth / aspectRatio;

      if (thumbnailHeight > maxHeight) {
        thumbnailHeight = maxHeight;
        thumbnailWidth = maxHeight * aspectRatio;
      }

      canvas.width = thumbnailWidth;
      canvas.height = thumbnailHeight;

      // Keep transparent background - do not fill with white
      ctx.clearRect(0, 0, thumbnailWidth, thumbnailHeight);

      const scale = thumbnailWidth / sheetWidth;

      const imagePromises = gangSheetData.files.map(file => {
        return new Promise<{ img: HTMLImageElement, file: any }>((resolve, reject) => {
          const img = new Image();
          img.crossOrigin = 'anonymous';
          img.onload = () => {
            console.log('✅ Image loaded:', file.artworkFileName);
            resolve({ img, file });
          };
          img.onerror = (err) => {
            console.warn('❌ Failed to load image:', file.artworkFileUrl || file.artworkFileName, err);
            resolve({ img: new Image(), file });
          };
          const imageUrl = file.artworkFileUrl || file.artworkPreview;
          console.log('📷 Loading image:', file.artworkFileName, imageUrl);
          img.src = imageUrl;
        });
      });

      console.log('⏳ Waiting for all images to load...');
      const loadedImages = await Promise.all(imagePromises);
      console.log('✅ All images loaded:', loadedImages.length);

      await new Promise(resolve => setTimeout(resolve, 500));

      const fileIdMap = new Map();
      gangSheetData.files.forEach((file, index) => {
        fileIdMap.set(file.id, loadedImages[index]);
      });

      gangSheetData.layout.placedItems?.forEach((item, index) => {
        const originalIndex = item.originalIndex ?? 0;
        const loaded = loadedImages[originalIndex];

        if (!loaded || !loaded.img.complete || loaded.img.width === 0) {
          console.warn(`⚠️ Skipping item ${index}: image not ready`);
          return;
        }

        try {
          ctx.save();
          const x = item.x * scale;
          const y = item.y * scale;
          const width = item.width * scale;
          const height = item.height * scale;

          ctx.translate(x + width / 2, y + height / 2);

          if (item.rotation) {
            ctx.rotate((item.rotation * Math.PI) / 180);
          }

          ctx.drawImage(loaded.img, -width / 2, -height / 2, width, height);
          ctx.restore();
        } catch (drawErr) {
          console.error('Error drawing item:', drawErr);
          ctx.restore();
        }
      });

      console.log('✅ Gang sheet thumbnail generated successfully');
      return canvas.toDataURL('image/png');
    } catch (err) {
      console.error('Error generating gang sheet thumbnail:', err);
      return null;
    }
  };

  // Fetch last printer and choke settings used for a specific artwork file
  const fetchLastPrinterUsed = async (artworkFileName: string): Promise<{ printer: string | null; choke: number | null }> => {
    try {
      console.log('🔍 Fetching last printer/choke used for:', artworkFileName);

      const { data, error } = await supabase
        .from('order_items')
        .select('printer_assigned, choke')
        .eq('artwork_file_name', artworkFileName)
        .not('printer_assigned', 'is', null)
        .order('created_at', { ascending: false })
        .limit(1)
        .single();

      if (error && error.code !== 'PGRST116') {
        console.warn('⚠️ Error fetching printer history:', error);
        return { printer: null, choke: null };
      }

      const lastPrinter = data?.printer_assigned || null;
      const lastChoke = data?.choke || null;
      console.log('🖨️ Last settings used:', { printer: lastPrinter, choke: lastChoke });
      return { printer: lastPrinter, choke: lastChoke };
    } catch (err) {
      console.warn('⚠️ Failed to fetch printer history:', err);
      return { printer: null, choke: null };
    }
  };

  // Submit order
  const handleSubmit = async () => {
    if (orderItems.length === 0) {
      setError('Please add at least one item to your order');
      return;
    }

    if (!deliveryAddress.name || !deliveryAddress.address_line_1 || !deliveryAddress.city || !deliveryAddress.postal_code) {
      setError('Please complete the delivery address');
      return;
    }

    if (!useBillingAsDelivery) {
      if (!billingAddress.name || !billingAddress.address_line_1 || !billingAddress.city || !billingAddress.postal_code) {
        setError('Please complete the billing address');
        return;
      }
    }

    setLoading(true);
    setError('');

    try {
      const { data: order, error: orderError } = await supabase
        .from('orders')
        .insert({
          user_id: user?.id,
          order_number: null,
          company_name: companyName,
          customer_name: customerName,
          total_amount: totalAmount,
          vat_amount: vatAmount,
          shipping_amount: shippingCost,
          status: 'pending',
          delivery_address: JSON.stringify(deliveryAddress),
          billing_address: JSON.stringify(useBillingAsDelivery ? deliveryAddress : billingAddress),
          delivery_option: deliveryOption,
          order_date: new Date().toISOString()
        })
        .select()
        .single();

      if (orderError) throw orderError;

      // Add order items (admin fields like printer_assigned, choke, eclosion are NOT set here)
      for (const item of orderItems) {
        const { error: itemError } = await supabase
          .from('order_items')
          .insert({
            order_id: order.id,
            artwork_file_name: item.artworkName,
            artwork_file_url: item.artworkUrl,
            number_of_sheets: item.numberOfSheets,
            price_per_sheet: item.pricePerSheet,
            total_price: item.totalPrice,
            product_id: item.productId,
            product_name: item.productName,
            product_description: item.productDescription,
            sheet_name: item.sheetName || null,
            original_artwork_url: item.originalArtworkUrl || null,
            demo_preview_url: item.demoPreviewUrl || null,
            source_file_url: item.sourceFileUrl || null,
            source_file_name: item.sourceFileName || null,
            source_file_type: item.sourceFileType || null
          });

        if (itemError) throw itemError;
      }

      clearAutoSave();
      navigate(`/basket?orderId=${order.id}`);
    } catch (err: any) {
      setError('Failed to create order: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  // Generate unique order number with MMB-P- prefix
  const formatPrice = (amount: number, currency: string = 'GBP') => {
    return new Intl.NumberFormat('en-GB', {
      style: 'currency',
      currency: currency,
    }).format(amount);
  };

  return (
    <>
      <div className="space-y-8">
        {/* Header */}
        <div className="bg-white shadow-lg rounded-lg overflow-hidden">
          <div className="px-8 py-3 text-white" style={{ backgroundColor: '#000000' }}>
            <div className="flex items-center justify-between">
              <div>
                <h1 className="text-3xl font-bold">Create New Order</h1>
                <p className="text-gray-100 mt-1">Upload artwork and configure your DTF transfer order</p>
              </div>
              <AutoSaveIndicator autoSaveState={autoSaveState} />
            </div>
          </div>
        </div>

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-600 px-6 py-4 rounded-lg">
            <div className="flex items-center space-x-2">
              <AlertTriangle className="h-5 w-5" />
              <span>{error}</span>
            </div>
          </div>
        )}

        {/* File Upload Section */}
        <div className="bg-white shadow-lg rounded-lg overflow-hidden">
          <div className="px-8 py-3 bg-green-600 text-white">
            <h2 className="text-xl font-bold flex items-center">
              <Upload className="h-6 w-6 mr-3" />
              Upload Artwork Files
            </h2>
          </div>
          <div className="p-8">
            {/* DTF Transfer Advice */}
            <div className="mb-6 p-4 bg-blue-50 border border-blue-200 rounded-lg">
              <div className="flex items-start space-x-3">
                <div className="w-2 h-2 bg-blue-600 rounded-full flex-shrink-0 mt-2"></div>
                <div className="text-sm text-blue-800">
                  <p className="font-medium mb-1">DTF Transfer Best Practice:</p>
                  <p>
                    For the best DTF transfer results, it's good practice to make files only with one type of artwork, 
                    so the printer white under base can be set perfectly for that design specifically.
                  </p>
                </div>
              </div>
            </div>

            <div className="space-y-6">
              {/* Upload Methods */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Direct Upload */}
                <div className="border-2 border-dashed border-gray-300 rounded-lg p-6 hover:border-green-400 transition-colors">
                  <div className="text-center">
                    <Upload className="mx-auto h-12 w-12 text-gray-400 mb-4" />
                    <h3 className="text-lg font-medium text-gray-900 mb-2">Upload Files to Website Order</h3>
                    <p className="text-sm text-gray-600 mb-4">
                      Use the File Manager to upload and organize your artwork files
                    </p>
                    <button
                      onClick={() => setShowFileManager(true)}
                      className="inline-flex items-center px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 transition-colors"
                    >
                      <Plus className="h-4 w-4 mr-2" />
                      Upload & Select Files
                    </button>
                  </div>
                </div>

                {/* File Manager */}
                <div className="border-2 border-gray-300 rounded-lg p-6">
                  <div className="text-center">
                    <Folder className="mx-auto h-12 w-12 text-gray-400 mb-4" />
                    <h3 className="text-lg font-medium text-gray-900 mb-2">Use Saved Files</h3>
                    <p className="text-sm text-gray-600 mb-4">
                      Select from your previously uploaded artwork files
                    </p>
                    <button
                      onClick={() => setShowFileManager(true)}
                      className="inline-flex items-center px-4 py-2 bg-gray-600 text-white rounded-md hover:bg-gray-700 transition-colors"
                    >
                      <Folder className="h-4 w-4 mr-2" />
                      Browse Files
                    </button>
                  </div>
                </div>
              </div>

              {/* Selected Files Count */}
              {selectedFiles.length > 0 && (
                <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-2">
                      <CheckCircle className="h-5 w-5 text-green-600" />
                      <span className="font-medium text-green-900">
                        {selectedFiles.length} file{selectedFiles.length !== 1 ? 's' : ''} selected
                      </span>
                    </div>
                    <button
                      onClick={addSelectedFilesToOrder}
                      className="px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 transition-colors"
                    >
                      Add to Order
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Calculator Data Section */}
        {calculationData && (
          <div className="bg-white shadow-lg rounded-lg overflow-hidden border-2 border-blue-500">
            <div className="px-8 py-3 bg-blue-600 text-white">
              <h2 className="text-xl font-bold flex items-center">
                <Calculator className="h-6 w-6 mr-3" />
                Calculator Data Imported
              </h2>
            </div>
            <div className="p-8">
              <div className="flex gap-6">
                {/* Artwork Thumbnail */}
                <div className="flex-shrink-0">
                  <div className="w-32 h-32 bg-gradient-to-br from-blue-50 to-blue-100 border-2 border-blue-300 rounded-lg overflow-hidden flex items-center justify-center">
                    {calculationData.artworkPreview ? (
                      <img
                        src={calculationData.artworkPreview}
                        alt={calculationData.artworkFilename || 'Artwork'}
                        className="w-full h-full object-contain"
                      />
                    ) : (
                      <Calculator className="w-12 h-12 text-blue-600" />
                    )}
                  </div>
                </div>

                {/* Calculation Details */}
                <div className="flex-1">
                  {calculationData.sheetName && (
                    <h3 className="text-xl font-bold text-gray-900 mb-4">
                      {calculationData.sheetName}
                    </h3>
                  )}

                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
                    <div>
                      <p className="text-sm text-gray-600 mb-1">Dimensions</p>
                      <p className="font-semibold text-gray-900">
                        {calculationData.width} × {calculationData.height} mm
                      </p>
                    </div>
                    <div>
                      <p className="text-sm text-gray-600 mb-1">Quantity</p>
                      <p className="font-semibold text-gray-900">
                        {calculationData.quantity} logos
                      </p>
                    </div>
                    <div>
                      <p className="text-sm text-gray-600 mb-1">Per Sheet</p>
                      <p className="font-semibold text-gray-900">
                        {calculationData.transfersPerSheet} transfers
                      </p>
                    </div>
                    <div>
                      <p className="text-sm text-gray-600 mb-1">Total Sheets</p>
                      <p className="font-semibold text-gray-900">
                        {calculationData.totalSheets}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <p className="text-sm text-gray-600 mb-1">Estimated Cost</p>
                      <p className="text-2xl font-bold text-green-600">
                        £{calculationData.totalCost?.toFixed(2)}
                      </p>
                      <p className="text-xs text-gray-500 mt-1">
                        £{calculationData.costPerTransfer?.toFixed(4)} per logo × {calculationData.quantity} logos
                      </p>
                    </div>
                    <div className="flex gap-3">
                      <button
                        onClick={() => navigate('/calculator', {
                          state: {
                            returnData: calculationData
                          }
                        })}
                        className="flex items-center gap-2 px-4 py-3 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors font-medium border border-gray-300"
                      >
                        <ArrowLeft className="w-5 h-5" />
                        Return to Calculator
                      </button>
                      <button
                        onClick={addCalculatorDataToOrder}
                        className="flex items-center gap-2 px-6 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors font-semibold"
                      >
                        <Package className="w-5 h-5" />
                        Add to Order
                      </button>
                    </div>
                  </div>

                  {calculationData.artworkFilename && (
                    <p className="text-sm text-gray-600">
                      <FileText className="w-4 h-4 inline mr-1" />
                      Original File: {calculationData.artworkFilename}
                    </p>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Order Items */}
        {orderItems.length > 0 && (
          <div className="bg-white shadow-lg rounded-lg overflow-hidden">
            <div className="px-8 py-3 text-white" style={{ backgroundColor: '#000000' }}>
              <h2 className="text-xl font-bold flex items-center">
                <Package className="h-6 w-6 mr-3" />
                Order Items ({orderItems.length})
              </h2>
            </div>
            <div className="p-8">
              <div className="space-y-6">
                {orderItems.map((item, index) => (
                  <div key={item.id} className="border border-gray-200 rounded-lg p-6">
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                      {/* Item Number */}
                      <div className="lg:col-span-1">
                        <div className="text-center font-bold text-gray-500">
                          #{index + 1}
                        </div>
                      </div>

                      {/* File Preview */}
                      <div className="lg:col-span-2">
                        {item.fileType === 'custom-sheet' ? (
                          <div className="flex gap-3">
                            {/* Sheet Layout Preview - Primary Display for custom sheets */}
                            {(item.demoPreviewUrl || item.artworkUrl) && (
                              <div className="w-24 h-36 bg-gradient-to-br from-green-50 to-green-100 border-2 border-green-400 rounded-lg overflow-hidden flex items-center justify-center relative shadow-sm">
                                <img
                                  src={item.demoPreviewUrl || item.artworkUrl}
                                  alt="Sheet Layout"
                                  className="w-full h-full object-contain p-1"
                                  onError={(e) => {
                                    const target = e.target as HTMLImageElement;
                                    target.style.display = 'none';
                                    const parent = target.parentElement;
                                    if (parent) {
                                      const placeholder = document.createElement('div');
                                      placeholder.className = 'flex flex-col items-center justify-center text-green-600';
                                      placeholder.innerHTML = '<svg class="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 5a1 1 0 011-1h14a1 1 0 011 1v2a1 1 0 01-1 1H5a1 1 0 01-1-1V5zM4 13a1 1 0 011-1h6a1 1 0 011 1v6a1 1 0 01-1 1H5a1 1 0 01-1-1v-6zM16 13a1 1 0 011-1h2a1 1 0 011 1v6a1 1 0 01-1 1h-2a1 1 0 01-1-1v-6z"></path></svg><span class="text-[8px] mt-1">Layout</span>';
                                      parent.appendChild(placeholder);
                                    }
                                  }}
                                />
                                <div className="absolute top-0 left-0 bg-green-600 text-white text-[9px] px-1.5 py-0.5 rounded-br font-semibold">Sheet Layout</div>
                              </div>
                            )}
                            {/* Original Artwork - Secondary Display */}
                            {item.originalArtworkUrl && item.originalArtworkUrl !== item.demoPreviewUrl && (
                              <div className="w-20 h-28 bg-gradient-to-br from-blue-50 to-blue-100 border border-blue-300 rounded-lg overflow-hidden flex items-center justify-center relative">
                                <img
                                  src={item.originalArtworkUrl}
                                  alt="Original"
                                  className="w-full h-full object-contain p-1"
                                  onError={(e) => {
                                    const target = e.target as HTMLImageElement;
                                    target.style.display = 'none';
                                  }}
                                />
                                <div className="absolute top-0 left-0 bg-blue-600 text-white text-[8px] px-1 py-0.5 rounded-br">Original</div>
                              </div>
                            )}
                          </div>
                        ) : (
                          <div className="w-24 h-36 bg-gray-100 border-2 border-gray-200 rounded-lg overflow-hidden flex items-center justify-center relative">
                            {item.artworkUrl && (item.artworkUrl.startsWith('data:image/') || item.artworkUrl.startsWith('blob:') || item.artworkUrl.startsWith('http') || item.artworkName.toLowerCase().match(/\.(jpg|jpeg|png|gif|webp)$/i)) && !item.imageLoadError ? (
                              <img
                                src={item.artworkUrl}
                                alt={item.artworkName}
                                className="w-full h-full object-contain"
                                key={item.artworkUrl}
                                onLoad={() => {
                                  console.log('✅ Image loaded successfully:', item.artworkName);
                                  updateOrderItem(item.id, { imageLoadError: false });
                                }}
                                onError={(e) => {
                                  console.error('❌ Image failed to load:', item.artworkName, 'URL:', item.artworkUrl);
                                  updateOrderItem(item.id, { imageLoadError: true });
                                }}
                              />
                            ) : (
                              <FileText className="h-8 w-8 text-gray-400" />
                            )}
                          </div>
                        )}
                      </div>

                      {/* File Info */}
                      <div className="lg:col-span-3">
                        <div className="space-y-2">
                          <div className="font-medium text-gray-900">{item.artworkName}</div>
                          <div className="text-sm text-gray-600">DTF Transfer File</div>
                          <div className="flex space-x-2">
                            <button
                              onClick={() => {
                                console.log('🔍 Preview button clicked for:', item.artworkName);
                                console.log('📊 Item data:', item);

                                // For preview purposes, always use image/png MIME type for gang sheets and regular images
                                const previewFileType = (item.fileType === 'gang-sheet' || !item.fileType) ? 'image/png' : item.fileType;

                                const savedFileForPreview: SavedFile = {
                                  id: item.id,
                                  name: item.artworkName,
                                  original_name: item.artworkName,
                                  file_path: '',
                                  file_url: item.artworkUrl,
                                  file_size: item.fileSize || 0,
                                  file_type: previewFileType,
                                  folder_id: null,
                                  folder_path: '',
                                  thumbnail_url: null,
                                  created_at: new Date().toISOString(),
                                  updated_at: new Date().toISOString()
                                };

                                console.log('🏗️ Constructed SavedFile object:', savedFileForPreview);
                                setPreviewSavedFile(savedFileForPreview);
                              }}
                              className="text-xs bg-blue-100 text-blue-700 px-2 py-1 rounded hover:bg-blue-200"
                            >
                              <Eye className="h-3 w-3 inline mr-1" />
                              Preview
                            </button>
                          </div>
                        </div>
                      </div>

                      {/* Product Selection */}
                      <div className="lg:col-span-4">
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Product Type
                        </label>
                        {item.productId === 'custom-sheet' ? (
                          <div className="w-full px-3 py-2 border border-gray-200 rounded-md bg-blue-50 text-gray-700 flex items-center justify-between">
                            <span className="font-medium">Custom Sheets</span>
                            <span className="text-xs bg-blue-600 text-white px-2 py-1 rounded">From Calculator</span>
                          </div>
                        ) : (
                          <select
                            value={item.productId}
                            onChange={(e) => {
                              const product = products.find(p => p.id === e.target.value);
                              if (product) {
                                updateOrderItem(item.id, {
                                  productId: product.id,
                                  productName: product.name,
                                  productDescription: product.description,
                                  pricePerSheet: product.price || 6.55
                                });
                              }
                            }}
                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-green-500"
                          >
                            <option value="" disabled>Select Product</option>
                            {products.map(product => (
                              <option key={product.id} value={product.id}>
                                {product.name} - {formatPrice(product.price || 0)}
                              </option>
                            ))}
                          </select>
                        )}
                      </div>

                      {/* Quantity */}
                      <div className="lg:col-span-1">
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Sheets
                        </label>
                        <input
                          type="number"
                          min="1"
                          max="999"
                          value={item.numberOfSheets}
                          onChange={(e) => {
                            updateOrderItem(item.id, { numberOfSheets: parseInt(e.target.value) || 1 });
                            markAsChanged();
                          }}
                          className="w-full px-2 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-green-500 text-center"
                        />
                      </div>
                    </div>

                    {/* Eclosion Section - Only show if item has saved eclosion settings */}
                    {(item.eclosionMode || item.eclosionType) && (
                      <div className="mt-4 grid grid-cols-1 lg:grid-cols-12 gap-4 bg-gray-50 p-4 rounded-lg">
                        <div className="lg:col-span-3">
                          <label className="block text-sm font-medium text-gray-700 mb-2">
                            Eclosion Mode
                          </label>
                          <select
                            value={item.eclosionMode || ''}
                            onChange={(e) => {
                              updateOrderItem(item.id, { eclosionMode: e.target.value || null });
                              markAsChanged();
                            }}
                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-green-500 text-sm"
                          >
                            <option value="">Select Mode</option>
                            <option value="Normal">Normal</option>
                            <option value="Off">Off</option>
                            <option value="Light">Light</option>
                            <option value="Depth">Depth</option>
                            <option value="Super">Super</option>
                          </select>
                        </div>

                        <div className="lg:col-span-3">
                          <label className="block text-sm font-medium text-gray-700 mb-2">
                            Eclosion Type
                          </label>
                          <select
                            value={item.eclosionType || ''}
                            onChange={(e) => {
                              updateOrderItem(item.id, { eclosionType: e.target.value || null });
                              markAsChanged();
                            }}
                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-green-500 text-sm"
                          >
                            <option value="">Select Type</option>
                            <option value="Fog Type">Fog Type</option>
                            <option value="Strong A">Strong A</option>
                            <option value="Strong B">Strong B</option>
                            <option value="Fix Type">Fix Type</option>
                            <option value="Rand Type">Rand Type</option>
                            <option value="Asymmetry">Asymmetry</option>
                          </select>
                        </div>

                        <div className="lg:col-span-6 flex items-end">
                          <div className="text-xs text-gray-500">
                            Previously saved eclosion settings for this artwork
                          </div>
                        </div>
                      </div>
                    )}

                    <div className="mt-2 grid grid-cols-1 lg:grid-cols-12 gap-4">
                      {/* Actions */}
                      <div className="lg:col-span-1">
                        <div className="text-center">
                          <div className="text-lg font-bold text-gray-900 mb-2">
                            {formatPrice(item.totalPrice)}
                          </div>
                          {item.lastPrinterUsed && (
                            <div className="mb-2 px-2 py-1 bg-blue-100 text-blue-800 rounded text-xs font-medium">
                              Last: {item.lastPrinterUsed}
                            </div>
                          )}
                          <button
                            onClick={() => removeOrderItem(item.id)}
                            className="text-red-600 hover:text-red-800 p-1"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Customer Information */}
        <div className="bg-white shadow-lg rounded-lg overflow-hidden">
          <div className="px-8 py-3 text-white" style={{ backgroundColor: '#000000' }}>
            <h2 className="text-xl font-bold flex items-center">
              <User className="h-6 w-6 mr-3" />
              Customer Information
            </h2>
          </div>
          <div className="p-8">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  <Building className="h-4 w-4 inline mr-2" />
                  Company Name
                </label>
                <input
                  type="text"
                  value={companyName}
                  onChange={(e) => {
                    setCompanyName(e.target.value);
                    markAsChanged();
                  }}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-green-500"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  <User className="h-4 w-4 inline mr-2" />
                  Customer Name
                </label>
                <input
                  type="text"
                  value={customerName}
                  onChange={(e) => {
                    setCustomerName(e.target.value);
                    markAsChanged();
                  }}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-green-500"
                  required
                />
              </div>
            </div>
          </div>
        </div>

        {/* Shipping Options */}
        <div className="bg-white shadow-lg rounded-lg overflow-hidden">
          <div className="px-8 py-3 bg-green-600 text-white">
            <h2 className="text-xl font-bold flex items-center">
              <Package className="h-6 w-6 mr-3" />
              Delivery Options
            </h2>
          </div>
          <div className="p-8">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {shippingOptions.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => {
                    setDeliveryOption(option.code);
                    markAsChanged();
                  }}
                  className={`relative p-4 border-2 rounded-lg transition-all ${
                    deliveryOption === option.code
                      ? 'border-green-600 bg-green-50'
                      : 'border-gray-200 hover:border-green-300 bg-white'
                  }`}
                >
                  <div className="flex items-start justify-between">
                    <div className="flex-1 text-left">
                      <h3 className="font-semibold text-gray-900 mb-1">{option.name}</h3>
                      {option.description && (
                        <p className="text-sm text-gray-600 mb-2">{option.description}</p>
                      )}
                      <p className="text-lg font-bold text-green-600">
                        {option.price > 0 ? `£${option.price.toFixed(2)}` : 'FREE'}
                      </p>
                    </div>
                    {deliveryOption === option.code && (
                      <div className="ml-2">
                        <CheckCircle className="h-6 w-6 text-green-600" />
                      </div>
                    )}
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Delivery Address */}
        <div className="bg-white shadow-lg rounded-lg overflow-hidden">
          <div className="px-8 py-3 text-white" style={{ backgroundColor: '#000000' }}>
            <h2 className="text-xl font-bold flex items-center">
              <MapPin className="h-6 w-6 mr-3" />
              Delivery Address
            </h2>
          </div>
          <div className="p-8">
            {/* Success Message */}
            {addressSaveSuccess && (
              <div className="mb-4 p-4 bg-green-50 border border-green-200 rounded-lg">
                <div className="flex items-center space-x-2">
                  <CheckCircle className="h-5 w-5 text-green-600" />
                  <span className="text-green-800 font-medium">Address saved successfully!</span>
                </div>
              </div>
            )}

            {/* Saved Addresses Section */}
            {savedAddresses.length > 0 && (
              <div className="mb-6">
                <h3 className="text-lg font-medium text-gray-900 mb-4">Saved Addresses</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                  {savedAddresses.map((address) => (
                    <div
                      key={address.id}
                      className={`border-2 rounded-lg p-4 cursor-pointer transition-colors ${
                        selectedAddressId === address.id
                          ? 'border-green-500 bg-green-50'
                          : 'border-gray-200 hover:border-gray-300'
                      }`}
                      onClick={() => loadSavedAddress(address.id)}
                    >
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <div className="flex items-center space-x-2 mb-2">
                            <h4 className="font-medium text-gray-900">{address.address_name}</h4>
                            {address.is_default && (
                              <Star className="h-4 w-4 text-yellow-500 fill-current" />
                            )}
                          </div>
                          <div className="text-sm text-gray-600 space-y-1">
                            <p>{address.name}</p>
                            {address.company && <p>{address.company}</p>}
                            <p>{address.address_line_1}</p>
                            {address.address_line_2 && <p>{address.address_line_2}</p>}
                            <p>{address.city}, {address.postal_code}</p>
                          </div>
                        </div>
                        <div className="flex flex-col space-y-1">
                          {!address.is_default && (
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                setAsDefaultAddress(address.id);
                              }}
                              className="text-xs text-gray-500 hover:text-yellow-600"
                              title="Set as default"
                            >
                              <StarOff className="h-3 w-3" />
                            </button>
                          )}
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              deleteAddress(address.id);
                            }}
                            className="text-xs text-red-500 hover:text-red-700"
                            title="Delete address"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
                
                <div className="flex items-center justify-between mb-4">
                  <span className="text-sm text-gray-600">
                    {selectedAddressId ? 'Using saved address' : 'Enter new address below'}
                  </span>
                  {selectedAddressId && (
                    <button
                      onClick={() => {
                        setSelectedAddressId('');
                        setDeliveryAddress({
                          name: '',
                          company: '',
                          address_line_1: '',
                          address_line_2: '',
                          city: '',
                          postal_code: '',
                          country: 'UK'
                        });
                      }}
                      className="text-sm text-blue-600 hover:text-blue-800"
                    >
                      Enter new address
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Address Form */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Name</label>
                <input
                  type="text"
                  value={deliveryAddress.name}
                  onChange={(e) => {
                    setDeliveryAddress(prev => ({ ...prev, name: e.target.value }));
                    setSelectedAddressId(''); // Clear selection when manually editing
                    markAsChanged();
                  }}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-green-500"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Company (Optional)</label>
                <input
                  type="text"
                  value={deliveryAddress.company}
                  onChange={(e) => {
                    setDeliveryAddress(prev => ({ ...prev, company: e.target.value }));
                    setSelectedAddressId(''); // Clear selection when manually editing
                    markAsChanged();
                  }}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-green-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Address Line 1</label>
                <input
                  type="text"
                  value={deliveryAddress.address_line_1}
                  onChange={(e) => {
                    setDeliveryAddress(prev => ({ ...prev, address_line_1: e.target.value }));
                    setSelectedAddressId(''); // Clear selection when manually editing
                    markAsChanged();
                  }}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-green-500"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Address Line 2 (Optional)</label>
                <input
                  type="text"
                  value={deliveryAddress.address_line_2}
                  onChange={(e) => {
                    setDeliveryAddress(prev => ({ ...prev, address_line_2: e.target.value }));
                    setSelectedAddressId(''); // Clear selection when manually editing
                    markAsChanged();
                  }}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-green-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">City</label>
                <input
                  type="text"
                  value={deliveryAddress.city}
                  onChange={(e) => {
                    setDeliveryAddress(prev => ({ ...prev, city: e.target.value }));
                    setSelectedAddressId(''); // Clear selection when manually editing
                    markAsChanged();
                  }}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-green-500"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Postal Code</label>
                <input
                  type="text"
                  value={deliveryAddress.postal_code}
                  onChange={(e) => {
                    setDeliveryAddress(prev => ({ ...prev, postal_code: e.target.value }));
                    setSelectedAddressId(''); // Clear selection when manually editing
                    markAsChanged();
                  }}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-green-500"
                  required
                />
              </div>
            </div>

            {/* Save Address Section */}
            {!selectedAddressId && deliveryAddress.name && deliveryAddress.address_line_1 && deliveryAddress.city && deliveryAddress.postal_code && (
              <div className="mt-6 p-4 bg-blue-50 border border-blue-200 rounded-lg">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="font-medium text-blue-900">Save this address for future orders?</h4>
                    <p className="text-sm text-blue-700">You can quickly select it next time</p>
                  </div>
                  <button
                    onClick={() => setShowAddressForm(true)}
                    className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors"
                  >
                    Save Address
                  </button>
                </div>

                {showAddressForm && (
                  <div className="mt-4 p-4 bg-white rounded-lg border">
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Address Name (e.g., "Home", "Office", "Warehouse")
                    </label>
                    <div className="flex space-x-3">
                      <input
                        type="text"
                        value={addressName}
                        onChange={(e) => setAddressName(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && addressName.trim()) {
                            saveCurrentAddress();
                          }
                        }}
                        placeholder="Enter a name for this address"
                        className="flex-1 px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                        autoFocus
                      />
                      <button
                        onClick={saveCurrentAddress}
                        disabled={savingAddress || !addressName.trim()}
                        className="px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                      >
                        {savingAddress ? 'Saving...' : 'Save'}
                      </button>
                      <button
                        onClick={() => {
                          setShowAddressForm(false);
                          setAddressName('');
                          setError('');
                        }}
                        className="px-4 py-2 bg-gray-300 text-gray-700 rounded-md hover:bg-gray-400 transition-colors"
                        disabled={savingAddress}
                      >
                        Cancel
                      </button>
                    </div>
                    {!addressName.trim() && (
                      <p className="mt-2 text-sm text-gray-500">
                        Enter a descriptive name to help you identify this address later
                      </p>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Billing Address */}
        <div className="bg-white shadow-lg rounded-lg overflow-hidden">
          <div className="px-8 py-3 bg-orange-600 text-white">
            <h2 className="text-xl font-bold flex items-center">
              <FileText className="h-6 w-6 mr-3" />
              Billing Address
            </h2>
          </div>
          <div className="p-8">
            {/* Same as Delivery Address Checkbox */}
            <div className="mb-6">
              <label className="flex items-center space-x-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={useBillingAsDelivery}
                  onChange={(e) => setUseBillingAsDelivery(e.target.checked)}
                  className="w-5 h-5 text-orange-600 border-gray-300 rounded focus:ring-orange-500"
                />
                <span className="text-lg font-medium text-gray-700">
                  Billing address is the same as delivery address
                </span>
              </label>
            </div>

            {/* Billing Address Form (only shown when different from delivery) */}
            {!useBillingAsDelivery && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Contact Name *
                    </label>
                    <input
                      type="text"
                      value={billingAddress.name}
                      onChange={(e) => setBillingAddress({ ...billingAddress, name: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-orange-500"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Company (Optional)
                    </label>
                    <input
                      type="text"
                      value={billingAddress.company}
                      onChange={(e) => setBillingAddress({ ...billingAddress, company: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-orange-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Address Line 1 *
                  </label>
                  <input
                    type="text"
                    value={billingAddress.address_line_1}
                    onChange={(e) => setBillingAddress({ ...billingAddress, address_line_1: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-orange-500"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Address Line 2 (Optional)
                  </label>
                  <input
                    type="text"
                    value={billingAddress.address_line_2}
                    onChange={(e) => setBillingAddress({ ...billingAddress, address_line_2: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-orange-500"
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      City *
                    </label>
                    <input
                      type="text"
                      value={billingAddress.city}
                      onChange={(e) => setBillingAddress({ ...billingAddress, city: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-orange-500"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Postal Code *
                    </label>
                    <input
                      type="text"
                      value={billingAddress.postal_code}
                      onChange={(e) => setBillingAddress({ ...billingAddress, postal_code: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-orange-500"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Country *
                    </label>
                    <input
                      type="text"
                      value={billingAddress.country}
                      onChange={(e) => setBillingAddress({ ...billingAddress, country: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-orange-500"
                      required
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Display when same as delivery */}
            {useBillingAsDelivery && deliveryAddress.name && (
              <div className="p-4 bg-orange-50 border border-orange-200 rounded-lg">
                <p className="text-sm text-orange-800">
                  <strong>Billing address will be the same as delivery address:</strong>
                </p>
                <div className="mt-2 text-sm text-gray-700">
                  <p>{deliveryAddress.name}</p>
                  {deliveryAddress.company && <p>{deliveryAddress.company}</p>}
                  <p>{deliveryAddress.address_line_1}</p>
                  {deliveryAddress.address_line_2 && <p>{deliveryAddress.address_line_2}</p>}
                  <p>{deliveryAddress.city}, {deliveryAddress.postal_code}</p>
                  <p>{deliveryAddress.country}</p>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Order Summary */}
        <div className="bg-white shadow-lg rounded-lg overflow-hidden">
          <div className="px-8 py-3 bg-green-600 text-white">
            <h2 className="text-xl font-bold flex items-center">
              <Calculator className="h-6 w-6 mr-3" />
              Order Summary
            </h2>
          </div>
          <div className="p-8">
            <div className="space-y-4">
              <div className="flex justify-between">
                <span>Subtotal (excl. VAT):</span>
                <span className="font-medium">{formatPrice(subtotal)}</span>
              </div>
              <div className="flex justify-between">
                <span>Shipping & Handling:</span>
                <span className="font-medium">{formatPrice(shippingCost)}</span>
              </div>
              <div className="flex justify-between">
                <span>VAT (20%):</span>
                <span className="font-medium">{formatPrice(vatAmount)}</span>
              </div>
              <div className="border-t pt-4">
                <div className="flex justify-between text-xl font-bold">
                  <span>Total (incl. VAT):</span>
                  <span className="text-green-600">{formatPrice(totalAmount)}</span>
                </div>
              </div>
            </div>

            <button
              onClick={handleSubmit}
              disabled={loading || orderItems.length === 0}
              className="w-full mt-8 flex items-center justify-center space-x-2 px-8 py-4 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors font-bold text-lg"
            >
              {loading ? (
                <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-white"></div>
              ) : (
                <CreditCard className="h-6 w-6" />
              )}
              <span>{loading ? 'Creating Order...' : 'Continue to Payment'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* File Manager Modal */}
      {showFileManager && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-2">
          <div className="bg-white rounded-lg w-[98vw] h-[95vh] overflow-hidden shadow-xl">
            <div className="flex items-center justify-between px-4 py-2 border-b">
              <h3 className="text-base font-semibold">Select Files from Library</h3>
              <button
                onClick={() => setShowFileManager(false)}
                className="p-1.5 text-gray-400 hover:text-gray-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="h-[calc(100%-56px)]">
              <EnhancedFileManager
                onFileSelect={handleFileSelect}
                selectedFiles={selectedFiles}
                multiSelect={true}
                showUploader={true}
                onNewFilesUploaded={handleNewFilesUploaded}
                className="h-full border-0 shadow-none rounded-none"
              />
              {selectedFiles.length > 0 && (
                <div className="absolute bottom-2 left-2 right-2 bg-white border border-gray-200 rounded-lg p-2 shadow-lg">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-2">
                      <CheckCircle className="h-4 w-4 text-green-600" />
                      <span className="text-sm font-medium text-gray-900">
                        {selectedFiles.length} file{selectedFiles.length !== 1 ? 's' : ''} selected
                      </span>
                    </div>
                    <button
                      onClick={addSelectedFilesToOrder}
                      className="px-3 py-1.5 text-sm bg-green-600 text-white rounded-md hover:bg-green-700 transition-colors font-medium"
                    >
                      Add to Order
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Folder Selection Modal */}
      <FolderSelectionModal
        isOpen={showFolderSelectionModal}
        onClose={() => setShowFolderSelectionModal(false)}
        onSelectFolder={handleFolderAssigned}
        files={filesToAssignFolder}
        folders={folders}
        loading={isAssigningFolder}
      />

      {/* Draft Restore Modal */}
      <DraftRestoreModal
        isOpen={showDraftModal}
        onRestore={handleRestoreDraft}
        onDiscard={discardDraft}
        onCancel={cancelDraftRestore}
        lastSaved={draftData?.lastSaved ? new Date(draftData.lastSaved) : null}
        itemCount={draftData?.orderItems?.length || 0}
      />

      {/* File Preview Modal */}
      {previewSavedFile && (
        <FilePreview
          file={previewSavedFile}
          onClose={() => setPreviewSavedFile(null)}
        />
      )}

      <Footer />
    </>
  );
};

export default OrderForm;