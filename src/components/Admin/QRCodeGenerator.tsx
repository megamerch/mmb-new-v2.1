import { useState, useRef, useEffect, useCallback } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import { useQRCodeAutoSave, QRCodeDraftData } from '../../hooks/useQRCodeAutoSave';
import QRCodeDraftRecoveryModal from './QRCodeDraftRecoveryModal';
import QRCodeAutoSaveIndicator from './QRCodeAutoSaveIndicator';
import { Download, Copy, CheckCircle, QrCode, Settings, RefreshCw, Save, List, Trash2, CreditCard as Edit3, ExternalLink, BarChart3, Eye, EyeOff, Calendar, Smartphone, Monitor, Tablet, Globe, TrendingUp, Clock, Tag, X, Plus, Link2, ChevronDown, ChevronUp, Search, Filter } from 'lucide-react';

interface QRCodeSettings {
  size: number;
  bgColor: string;
  fgColor: string;
  level: 'L' | 'M' | 'Q' | 'H';
  includeMargin: boolean;
}

interface SavedQRCode {
  id: string;
  name: string;
  short_code: string;
  target_url: string;
  qr_content: string;
  qr_type: string;
  description: string | null;
  fg_color: string;
  bg_color: string;
  size: number;
  error_correction: string;
  include_margin: boolean;
  is_active: boolean;
  scan_count: number;
  last_scanned_at: string | null;
  tags: string[];
  created_at: string;
  updated_at: string;
}

interface ScanData {
  id: string;
  scanned_at: string;
  device_type: string;
  browser: string;
  os: string;
  country: string | null;
  city: string | null;
}

type ViewMode = 'create' | 'list' | 'analytics';

const QRCodeGenerator = () => {
  const { user } = useAuth();
  const [qrValue, setQrValue] = useState('');
  const [qrName, setQrName] = useState('');
  const [qrDescription, setQrDescription] = useState('');
  const [qrTags, setQrTags] = useState<string[]>([]);
  const [newTag, setNewTag] = useState('');
  const [enableTracking, setEnableTracking] = useState(true);
  const [settings, setSettings] = useState<QRCodeSettings>({
    size: 256,
    bgColor: '#FFFFFF',
    fgColor: '#000000',
    level: 'M',
    includeMargin: true
  });
  const [copied, setCopied] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [viewMode, setViewMode] = useState<ViewMode>('create');
  const [savedQRCodes, setSavedQRCodes] = useState<SavedQRCode[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [selectedQRCode, setSelectedQRCode] = useState<SavedQRCode | null>(null);
  const [scanData, setScanData] = useState<ScanData[]>([]);
  const [analyticsLoading, setAnalyticsLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterActive, setFilterActive] = useState<'all' | 'active' | 'inactive'>('all');
  const [expandedRows, setExpandedRows] = useState<Set<string>>(new Set());
  const [showDraftModal, setShowDraftModal] = useState(false);
  const [draftTimestamp, setDraftTimestamp] = useState<Date | null>(null);
  const [pendingDraft, setPendingDraft] = useState<QRCodeDraftData | null>(null);
  const [draftChecked, setDraftChecked] = useState(false);
  const qrRef = useRef<HTMLDivElement>(null);

  const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;

  const getQRType = useCallback((content: string): string => {
    if (content.startsWith('http://') || content.startsWith('https://')) return 'url';
    if (content.startsWith('mailto:')) return 'email';
    if (content.startsWith('tel:')) return 'phone';
    if (content.startsWith('sms:')) return 'sms';
    if (content.startsWith('WIFI:')) return 'wifi';
    if (content.startsWith('geo:')) return 'location';
    if (content.startsWith('BEGIN:VCARD')) return 'vcard';
    return 'text';
  }, []);

  const autoSaveData: QRCodeDraftData = {
    name: qrName,
    targetUrl: qrValue,
    qrType: getQRType(qrValue),
    description: qrDescription,
    fgColor: settings.fgColor,
    bgColor: settings.bgColor,
    size: settings.size,
    errorCorrection: settings.level,
    includeMargin: settings.includeMargin,
    tags: qrTags,
    enableTracking,
  };

  const {
    isSaving: isAutoSaving,
    lastSaved: lastAutoSaved,
    loadDraft,
    clearDraft,
  } = useQRCodeAutoSave(autoSaveData, {
    userId: user?.id,
    enabled: viewMode === 'create' && !editingId,
    debounceMs: 2000,
  });

  const showMessage = useCallback((type: 'success' | 'error', text: string) => {
    setMessage({ type, text });
    setTimeout(() => setMessage(null), 3000);
  }, []);

  useEffect(() => {
    const checkForDraft = async () => {
      if (!user?.id || draftChecked || editingId) return;

      try {
        const draft = await loadDraft();
        if (draft && draft.targetUrl) {
          setPendingDraft(draft);
          setDraftTimestamp(draft.lastAutoSavedAt ? new Date(draft.lastAutoSavedAt) : new Date());
          setShowDraftModal(true);
        }
      } catch (error) {
        console.error('Error checking for draft:', error);
      } finally {
        setDraftChecked(true);
      }
    };

    checkForDraft();
  }, [user?.id, draftChecked, editingId, loadDraft]);

  const handleRestoreDraft = useCallback(() => {
    if (!pendingDraft) return;

    setQrName(pendingDraft.name || '');
    setQrValue(pendingDraft.targetUrl || '');
    setQrDescription(pendingDraft.description || '');
    setQrTags(pendingDraft.tags || []);
    setEnableTracking(pendingDraft.enableTracking ?? true);
    setSettings({
      size: pendingDraft.size || 256,
      bgColor: pendingDraft.bgColor || '#FFFFFF',
      fgColor: pendingDraft.fgColor || '#000000',
      level: (pendingDraft.errorCorrection as 'L' | 'M' | 'Q' | 'H') || 'M',
      includeMargin: pendingDraft.includeMargin ?? true,
    });

    setShowDraftModal(false);
    setPendingDraft(null);
    showMessage('success', 'Draft restored successfully');
  }, [pendingDraft, showMessage]);

  const handleDiscardDraft = useCallback(async () => {
    await clearDraft();
    setShowDraftModal(false);
    setPendingDraft(null);
    showMessage('success', 'Draft discarded');
  }, [clearDraft, showMessage]);

  const handleCloseDraftModal = useCallback(() => {
    setShowDraftModal(false);
    setPendingDraft(null);
  }, []);

  useEffect(() => {
    if (viewMode === 'list' || viewMode === 'analytics') {
      loadSavedQRCodes();
    }
  }, [viewMode]);

  const loadSavedQRCodes = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('qr_codes')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;
      setSavedQRCodes(data || []);
    } catch (error: any) {
      showMessage('error', error.message);
    } finally {
      setLoading(false);
    }
  };

  const loadScanData = async (qrCodeId: string) => {
    setAnalyticsLoading(true);
    try {
      const { data, error } = await supabase
        .from('qr_code_scans')
        .select('*')
        .eq('qr_code_id', qrCodeId)
        .order('scanned_at', { ascending: false })
        .limit(100);

      if (error) throw error;
      setScanData(data || []);
    } catch (error: any) {
      showMessage('error', error.message);
    } finally {
      setAnalyticsLoading(false);
    }
  };

  const generateShortCode = () => {
    const chars = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let result = '';
    for (let i = 0; i < 8; i++) {
      result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return result;
  };

  const getTrackingUrl = (shortCode: string) => {
    return `${supabaseUrl}/functions/v1/qr-redirect/${shortCode}`;
  };

  const handleSaveQRCode = async () => {
    if (!qrValue.trim()) {
      showMessage('error', 'Please enter QR code content');
      return;
    }
    if (!qrName.trim()) {
      showMessage('error', 'Please enter a name for this QR code');
      return;
    }

    setSaving(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      console.log('QR Save: User authenticated', { userId: user.id });

      const { data: adminCheck, error: adminError } = await supabase.rpc('is_admin_user');
      console.log('QR Save: Admin check result', { isAdmin: adminCheck, error: adminError?.message });

      if (adminError) {
        console.error('QR Save: Admin check failed', adminError);
      }

      if (!adminCheck) {
        throw new Error('You do not have admin permissions to save QR codes. Please contact support if you believe this is an error.');
      }

      const shortCode = generateShortCode();
      const trackingUrl = enableTracking ? getTrackingUrl(shortCode) : qrValue;

      const qrData = {
        user_id: user.id,
        name: qrName.trim(),
        short_code: shortCode,
        target_url: qrValue.trim(),
        qr_content: trackingUrl,
        qr_type: detectQRType(qrValue),
        description: qrDescription.trim() || null,
        fg_color: settings.fgColor,
        bg_color: settings.bgColor,
        size: settings.size,
        error_correction: settings.level,
        include_margin: settings.includeMargin,
        tags: qrTags,
      };

      console.log('QR Save: Attempting to save', { name: qrData.name, shortCode: qrData.short_code });

      if (editingId) {
        const { data, error } = await supabase
          .from('qr_codes')
          .update({
            name: qrData.name,
            target_url: qrData.target_url,
            qr_type: qrData.qr_type,
            description: qrData.description,
            fg_color: qrData.fg_color,
            bg_color: qrData.bg_color,
            size: qrData.size,
            error_correction: qrData.error_correction,
            include_margin: qrData.include_margin,
            tags: qrData.tags,
            updated_at: new Date().toISOString(),
          })
          .eq('id', editingId)
          .select()
          .maybeSingle();

        if (error) {
          console.error('QR Save: Update failed', error);
          throw error;
        }

        if (!data) {
          console.error('QR Save: Update returned no data - RLS may have blocked the operation');
          throw new Error('Failed to update QR code. This may be a permissions issue.');
        }

        console.log('QR Save: Update successful', { id: data.id });
        showMessage('success', 'QR code updated successfully');
        setEditingId(null);
      } else {
        const { data, error } = await supabase
          .from('qr_codes')
          .insert(qrData)
          .select()
          .maybeSingle();

        if (error) {
          console.error('QR Save: Insert failed', error);
          throw error;
        }

        if (!data) {
          console.error('QR Save: Insert returned no data - RLS may have blocked the operation');
          throw new Error('Failed to save QR code. This may be a permissions issue.');
        }

        console.log('QR Save: Insert successful', { id: data.id, shortCode: data.short_code });
        showMessage('success', 'QR code saved successfully');
      }

      resetForm();
      loadSavedQRCodes();
    } catch (error: any) {
      console.error('QR Save: Error', error);
      showMessage('error', error.message);
    } finally {
      setSaving(false);
    }
  };

  const handleEditQRCode = (qr: SavedQRCode) => {
    setEditingId(qr.id);
    setQrName(qr.name);
    setQrValue(qr.target_url);
    setQrDescription(qr.description || '');
    setQrTags(qr.tags || []);
    setSettings({
      size: qr.size,
      bgColor: qr.bg_color,
      fgColor: qr.fg_color,
      level: qr.error_correction as 'L' | 'M' | 'Q' | 'H',
      includeMargin: qr.include_margin,
    });
    setViewMode('create');
  };

  const handleDeleteQRCode = async (id: string) => {
    if (!confirm('Are you sure you want to delete this QR code? All scan data will be lost.')) return;

    try {
      const { error } = await supabase.from('qr_codes').delete().eq('id', id);
      if (error) throw error;
      showMessage('success', 'QR code deleted');
      loadSavedQRCodes();
    } catch (error: any) {
      showMessage('error', error.message);
    }
  };

  const handleToggleActive = async (qr: SavedQRCode) => {
    try {
      const { error } = await supabase
        .from('qr_codes')
        .update({ is_active: !qr.is_active, updated_at: new Date().toISOString() })
        .eq('id', qr.id);

      if (error) throw error;
      showMessage('success', `QR code ${!qr.is_active ? 'activated' : 'deactivated'}`);
      loadSavedQRCodes();
    } catch (error: any) {
      showMessage('error', error.message);
    }
  };

  const detectQRType = (content: string): string => {
    if (content.startsWith('http://') || content.startsWith('https://')) return 'url';
    if (content.startsWith('mailto:')) return 'email';
    if (content.startsWith('tel:')) return 'phone';
    if (content.startsWith('sms:')) return 'sms';
    if (content.startsWith('WIFI:')) return 'wifi';
    if (content.startsWith('geo:')) return 'location';
    if (content.startsWith('BEGIN:VCARD')) return 'vcard';
    return 'text';
  };

  const resetForm = async (shouldClearDraft = true) => {
    setQrValue('');
    setQrName('');
    setQrDescription('');
    setQrTags([]);
    setEditingId(null);
    setEnableTracking(true);
    setSettings({
      size: 256,
      bgColor: '#FFFFFF',
      fgColor: '#000000',
      level: 'M',
      includeMargin: true,
    });
    if (shouldClearDraft) {
      await clearDraft();
    }
  };

  const handleDownloadPNG = () => {
    const svg = qrRef.current?.querySelector('svg');
    if (!svg) return;

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const svgData = new XMLSerializer().serializeToString(svg);
    const img = new Image();

    img.onload = () => {
      canvas.width = settings.size;
      canvas.height = settings.size;
      ctx.drawImage(img, 0, 0);

      canvas.toBlob((blob) => {
        if (blob) {
          const url = URL.createObjectURL(blob);
          const link = document.createElement('a');
          link.href = url;
          link.download = `qrcode-${qrName || Date.now()}.png`;
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
          URL.revokeObjectURL(url);
        }
      });
    };

    img.src = 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(svgData)));
  };

  const handleDownloadSVG = () => {
    const svg = qrRef.current?.querySelector('svg');
    if (!svg) return;

    const svgData = new XMLSerializer().serializeToString(svg);
    const blob = new Blob([svgData], { type: 'image/svg+xml' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `qrcode-${qrName || Date.now()}.svg`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleCopyToClipboard = async (text: string, label = 'Content') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      showMessage('success', `${label} copied to clipboard`);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      showMessage('error', 'Failed to copy');
    }
  };

  const addTag = () => {
    if (newTag.trim() && !qrTags.includes(newTag.trim())) {
      setQrTags([...qrTags, newTag.trim()]);
      setNewTag('');
    }
  };

  const removeTag = (tag: string) => {
    setQrTags(qrTags.filter(t => t !== tag));
  };

  const toggleRowExpanded = (id: string) => {
    const newExpanded = new Set(expandedRows);
    if (newExpanded.has(id)) {
      newExpanded.delete(id);
    } else {
      newExpanded.add(id);
    }
    setExpandedRows(newExpanded);
  };

  const filteredQRCodes = savedQRCodes.filter(qr => {
    const matchesSearch = qr.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         qr.target_url.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         qr.tags?.some(t => t.toLowerCase().includes(searchTerm.toLowerCase()));
    const matchesFilter = filterActive === 'all' ||
                         (filterActive === 'active' && qr.is_active) ||
                         (filterActive === 'inactive' && !qr.is_active);
    return matchesSearch && matchesFilter;
  });

  const totalScans = savedQRCodes.reduce((sum, qr) => sum + qr.scan_count, 0);
  const activeQRCodes = savedQRCodes.filter(qr => qr.is_active).length;

  const getDeviceIcon = (deviceType: string) => {
    switch (deviceType) {
      case 'mobile': return <Smartphone className="w-4 h-4" />;
      case 'tablet': return <Tablet className="w-4 h-4" />;
      default: return <Monitor className="w-4 h-4" />;
    }
  };

  const presetTemplates = [
    { name: 'Website', value: 'https://www.example.com' },
    { name: 'Email', value: 'mailto:info@example.com' },
    { name: 'Phone', value: 'tel:+441234567890' },
    { name: 'WiFi', value: 'WIFI:T:WPA;S:NetworkName;P:Password;;' },
    { name: 'SMS', value: 'sms:+441234567890?body=Hello' },
    { name: 'Location', value: 'geo:51.5074,-0.1278' }
  ];

  const getQRContentForDisplay = () => {
    if (enableTracking && qrValue) {
      return getTrackingUrl(generateShortCode());
    }
    return qrValue;
  };

  return (
    <div className="space-y-6">
      <QRCodeDraftRecoveryModal
        isOpen={showDraftModal}
        draftTimestamp={draftTimestamp}
        draftName={pendingDraft?.name}
        onRestore={handleRestoreDraft}
        onDiscard={handleDiscardDraft}
        onClose={handleCloseDraftModal}
      />

      <div className="flex items-center justify-between flex-wrap gap-4">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-gradient-to-br from-blue-500 to-blue-600 rounded-lg">
            <QrCode className="w-6 h-6 text-white" />
          </div>
          <div>
            <h2 className="text-2xl font-bold text-gray-900">QR Code Manager</h2>
            <div className="flex items-center gap-4">
              <p className="text-sm text-gray-600">Create, track, and manage QR codes</p>
              {viewMode === 'create' && !editingId && (
                <QRCodeAutoSaveIndicator
                  isSaving={isAutoSaving}
                  lastSaved={lastAutoSaved}
                  enabled={!!user?.id}
                />
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => { setViewMode('create'); resetForm(); }}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg transition-colors ${
              viewMode === 'create'
                ? 'bg-blue-600 text-white'
                : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            }`}
          >
            <Plus className="w-4 h-4" />
            Create
          </button>
          <button
            onClick={() => setViewMode('list')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg transition-colors ${
              viewMode === 'list'
                ? 'bg-blue-600 text-white'
                : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            }`}
          >
            <List className="w-4 h-4" />
            Library ({savedQRCodes.length})
          </button>
          <button
            onClick={() => setViewMode('analytics')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg transition-colors ${
              viewMode === 'analytics'
                ? 'bg-blue-600 text-white'
                : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            }`}
          >
            <BarChart3 className="w-4 h-4" />
            Analytics
          </button>
        </div>
      </div>

      {message && (
        <div className={`p-4 rounded-lg ${message.type === 'success' ? 'bg-green-50 text-green-800' : 'bg-red-50 text-red-800'}`}>
          {message.text}
        </div>
      )}

      {viewMode === 'create' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="space-y-6">
            <div className="bg-white rounded-lg shadow-md p-6 border border-gray-200">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold text-gray-900">
                  {editingId ? 'Edit QR Code' : 'Create QR Code'}
                </h3>
                {editingId && (
                  <button
                    onClick={resetForm}
                    className="text-sm text-gray-500 hover:text-gray-700"
                  >
                    Cancel Edit
                  </button>
                )}
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    QR Code Name *
                  </label>
                  <input
                    type="text"
                    value={qrName}
                    onChange={(e) => setQrName(e.target.value)}
                    placeholder="e.g., Product Catalog Link"
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Content / URL *
                  </label>
                  <textarea
                    value={qrValue}
                    onChange={(e) => setQrValue(e.target.value)}
                    placeholder="Enter text, URL, or any data to encode..."
                    rows={3}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
                  />
                  <div className="mt-2 flex items-center justify-between">
                    <span className="text-xs text-gray-500">
                      {qrValue.length} characters | Type: {detectQRType(qrValue)}
                    </span>
                    {qrValue && (
                      <button
                        onClick={() => setQrValue('')}
                        className="flex items-center gap-1 text-xs text-red-600 hover:text-red-700"
                      >
                        <RefreshCw className="w-3 h-3" />
                        Clear
                      </button>
                    )}
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Description (optional)
                  </label>
                  <input
                    type="text"
                    value={qrDescription}
                    onChange={(e) => setQrDescription(e.target.value)}
                    placeholder="Brief description or notes..."
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Tags
                  </label>
                  <div className="flex gap-2 mb-2 flex-wrap">
                    {qrTags.map(tag => (
                      <span
                        key={tag}
                        className="inline-flex items-center gap-1 px-2 py-1 bg-blue-100 text-blue-800 text-xs rounded-full"
                      >
                        <Tag className="w-3 h-3" />
                        {tag}
                        <button onClick={() => removeTag(tag)} className="hover:text-blue-900">
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newTag}
                      onChange={(e) => setNewTag(e.target.value)}
                      onKeyPress={(e) => e.key === 'Enter' && (e.preventDefault(), addTag())}
                      placeholder="Add tag..."
                      className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-sm"
                    />
                    <button
                      type="button"
                      onClick={addTag}
                      className="px-3 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200"
                    >
                      Add
                    </button>
                  </div>
                </div>

                {!editingId && (
                  <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg">
                    <label className="flex items-center gap-3 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={enableTracking}
                        onChange={(e) => setEnableTracking(e.target.checked)}
                        className="w-5 h-5 text-blue-600 rounded focus:ring-2 focus:ring-blue-500"
                      />
                      <div>
                        <span className="font-medium text-blue-900">Enable Scan Tracking</span>
                        <p className="text-xs text-blue-700 mt-0.5">
                          Track how many times this QR code is scanned and get device analytics
                        </p>
                      </div>
                    </label>
                  </div>
                )}

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Quick Templates
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {presetTemplates.map((template) => (
                      <button
                        key={template.name}
                        type="button"
                        onClick={() => setQrValue(template.value)}
                        className="px-3 py-2 text-sm bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg transition-colors"
                      >
                        {template.name}
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  onClick={() => setShowSettings(!showSettings)}
                  className={`w-full flex items-center justify-center gap-2 px-4 py-2 rounded-lg transition-colors ${
                    showSettings
                      ? 'bg-blue-100 text-blue-700'
                      : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                  }`}
                >
                  <Settings className="w-4 h-4" />
                  Customization Settings
                  {showSettings ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                </button>

                {showSettings && (
                  <div className="space-y-4 p-4 bg-gray-50 rounded-lg">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Size: {settings.size}px
                      </label>
                      <input
                        type="range"
                        min="128"
                        max="512"
                        step="32"
                        value={settings.size}
                        onChange={(e) => setSettings({ ...settings, size: Number(e.target.value) })}
                        className="w-full"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Foreground
                        </label>
                        <div className="flex items-center gap-2">
                          <input
                            type="color"
                            value={settings.fgColor}
                            onChange={(e) => setSettings({ ...settings, fgColor: e.target.value })}
                            className="w-10 h-8 rounded cursor-pointer"
                          />
                          <input
                            type="text"
                            value={settings.fgColor}
                            onChange={(e) => setSettings({ ...settings, fgColor: e.target.value })}
                            className="flex-1 px-2 py-1 border border-gray-300 rounded text-sm"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Background
                        </label>
                        <div className="flex items-center gap-2">
                          <input
                            type="color"
                            value={settings.bgColor}
                            onChange={(e) => setSettings({ ...settings, bgColor: e.target.value })}
                            className="w-10 h-8 rounded cursor-pointer"
                          />
                          <input
                            type="text"
                            value={settings.bgColor}
                            onChange={(e) => setSettings({ ...settings, bgColor: e.target.value })}
                            className="flex-1 px-2 py-1 border border-gray-300 rounded text-sm"
                          />
                        </div>
                      </div>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Error Correction
                      </label>
                      <select
                        value={settings.level}
                        onChange={(e) => setSettings({ ...settings, level: e.target.value as 'L' | 'M' | 'Q' | 'H' })}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                      >
                        <option value="L">Low (7%)</option>
                        <option value="M">Medium (15%)</option>
                        <option value="Q">Quartile (25%)</option>
                        <option value="H">High (30%)</option>
                      </select>
                    </div>

                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={settings.includeMargin}
                        onChange={(e) => setSettings({ ...settings, includeMargin: e.target.checked })}
                        className="w-4 h-4 text-blue-600 rounded"
                      />
                      <span className="text-sm text-gray-700">Include margin</span>
                    </label>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="space-y-6">
            <div className="bg-white rounded-lg shadow-md p-6 border border-gray-200">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Preview</h3>

              {qrValue ? (
                <div className="space-y-4">
                  <div
                    ref={qrRef}
                    className="flex items-center justify-center p-8 bg-gray-50 rounded-lg border-2 border-dashed border-gray-300"
                  >
                    <QRCodeSVG
                      value={qrValue}
                      size={Math.min(settings.size, 300)}
                      bgColor={settings.bgColor}
                      fgColor={settings.fgColor}
                      level={settings.level}
                      includeMargin={settings.includeMargin}
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <button
                      onClick={handleDownloadPNG}
                      className="flex items-center justify-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm font-medium"
                    >
                      <Download className="w-4 h-4" />
                      PNG
                    </button>
                    <button
                      onClick={handleDownloadSVG}
                      className="flex items-center justify-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors text-sm font-medium"
                    >
                      <Download className="w-4 h-4" />
                      SVG
                    </button>
                  </div>

                  <button
                    onClick={handleSaveQRCode}
                    disabled={saving || !qrName.trim()}
                    className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-gradient-to-r from-blue-600 to-blue-700 text-white rounded-lg hover:from-blue-700 hover:to-blue-800 transition-all font-medium disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <Save className="w-4 h-4" />
                    {saving ? 'Saving...' : editingId ? 'Update QR Code' : 'Save QR Code'}
                  </button>

                  <button
                    onClick={() => handleCopyToClipboard(qrValue)}
                    className="w-full flex items-center justify-center gap-2 px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors text-sm"
                  >
                    {copied ? (
                      <>
                        <CheckCircle className="w-4 h-4 text-green-600" />
                        Copied!
                      </>
                    ) : (
                      <>
                        <Copy className="w-4 h-4" />
                        Copy Content
                      </>
                    )}
                  </button>
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center p-12 bg-gray-50 rounded-lg border-2 border-dashed border-gray-300">
                  <QrCode className="w-16 h-16 text-gray-400 mb-4" />
                  <p className="text-gray-600 text-center">
                    Enter content to generate a QR code
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {viewMode === 'list' && (
        <div className="space-y-4">
          <div className="bg-white rounded-lg shadow-md p-4 border border-gray-200">
            <div className="flex flex-col md:flex-row gap-4">
              <div className="flex-1 relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search QR codes..."
                  className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg"
                />
              </div>
              <div className="flex items-center gap-2">
                <Filter className="text-gray-400 w-5 h-5" />
                <select
                  value={filterActive}
                  onChange={(e) => setFilterActive(e.target.value as 'all' | 'active' | 'inactive')}
                  className="px-4 py-2 border border-gray-300 rounded-lg"
                >
                  <option value="all">All Status</option>
                  <option value="active">Active Only</option>
                  <option value="inactive">Inactive Only</option>
                </select>
              </div>
            </div>
          </div>

          {loading ? (
            <div className="text-center py-12">Loading QR codes...</div>
          ) : filteredQRCodes.length === 0 ? (
            <div className="bg-white rounded-lg shadow-md p-12 text-center border border-gray-200">
              <QrCode className="w-16 h-16 text-gray-400 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">No QR Codes Found</h3>
              <p className="text-gray-600 mb-4">
                {searchTerm || filterActive !== 'all'
                  ? 'No QR codes match your filters'
                  : 'Create your first QR code to get started'}
              </p>
              <button
                onClick={() => setViewMode('create')}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
              >
                Create QR Code
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredQRCodes.map((qr) => (
                <div
                  key={qr.id}
                  className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden"
                >
                  <div className="p-4">
                    <div className="flex items-start gap-4">
                      <div
                        className="flex-shrink-0 p-2 bg-gray-50 rounded-lg cursor-pointer"
                        onClick={() => toggleRowExpanded(qr.id)}
                      >
                        <QRCodeSVG
                          value={qr.qr_content}
                          size={80}
                          bgColor={qr.bg_color}
                          fgColor={qr.fg_color}
                          level={qr.error_correction as 'L' | 'M' | 'Q' | 'H'}
                        />
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <h4 className="font-semibold text-gray-900 truncate">{qr.name}</h4>
                          {qr.is_active ? (
                            <span className="px-2 py-0.5 bg-green-100 text-green-800 text-xs rounded-full">Active</span>
                          ) : (
                            <span className="px-2 py-0.5 bg-gray-100 text-gray-600 text-xs rounded-full">Inactive</span>
                          )}
                        </div>

                        <a
                          href={qr.target_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-sm text-blue-600 hover:underline truncate block max-w-md"
                        >
                          {qr.target_url}
                        </a>

                        {qr.description && (
                          <p className="text-sm text-gray-600 mt-1">{qr.description}</p>
                        )}

                        <div className="flex flex-wrap items-center gap-4 mt-2 text-xs text-gray-500">
                          <span className="flex items-center gap-1">
                            <TrendingUp className="w-3 h-3" />
                            {qr.scan_count} scans
                          </span>
                          <span className="flex items-center gap-1">
                            <Calendar className="w-3 h-3" />
                            {new Date(qr.created_at).toLocaleDateString()}
                          </span>
                          {qr.last_scanned_at && (
                            <span className="flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              Last: {new Date(qr.last_scanned_at).toLocaleDateString()}
                            </span>
                          )}
                        </div>

                        {qr.tags && qr.tags.length > 0 && (
                          <div className="flex flex-wrap gap-1 mt-2">
                            {qr.tags.map(tag => (
                              <span
                                key={tag}
                                className="px-2 py-0.5 bg-gray-100 text-gray-600 text-xs rounded-full"
                              >
                                {tag}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-2 flex-shrink-0">
                        <button
                          onClick={() => handleCopyToClipboard(qr.qr_content, 'Tracking URL')}
                          className="p-2 text-gray-600 hover:bg-gray-100 rounded-lg"
                          title="Copy tracking URL"
                        >
                          <Link2 className="w-4 h-4" />
                        </button>
                        <a
                          href={qr.target_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="p-2 text-gray-600 hover:bg-gray-100 rounded-lg"
                          title="Open target URL"
                        >
                          <ExternalLink className="w-4 h-4" />
                        </a>
                        <button
                          onClick={() => handleToggleActive(qr)}
                          className={`p-2 rounded-lg ${qr.is_active ? 'text-green-600 hover:bg-green-50' : 'text-gray-400 hover:bg-gray-100'}`}
                          title={qr.is_active ? 'Deactivate' : 'Activate'}
                        >
                          {qr.is_active ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                        </button>
                        <button
                          onClick={() => handleEditQRCode(qr)}
                          className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg"
                          title="Edit"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDeleteQRCode(qr.id)}
                          className="p-2 text-red-600 hover:bg-red-50 rounded-lg"
                          title="Delete"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => toggleRowExpanded(qr.id)}
                          className="p-2 text-gray-600 hover:bg-gray-100 rounded-lg"
                        >
                          {expandedRows.has(qr.id) ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>
                  </div>

                  {expandedRows.has(qr.id) && (
                    <div className="border-t border-gray-200 bg-gray-50 p-4">
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                        <div>
                          <span className="text-gray-500">Short Code:</span>
                          <p className="font-mono text-gray-900">{qr.short_code}</p>
                        </div>
                        <div>
                          <span className="text-gray-500">Size:</span>
                          <p className="text-gray-900">{qr.size}px</p>
                        </div>
                        <div>
                          <span className="text-gray-500">Error Correction:</span>
                          <p className="text-gray-900">{qr.error_correction}</p>
                        </div>
                        <div>
                          <span className="text-gray-500">Type:</span>
                          <p className="text-gray-900 capitalize">{qr.qr_type}</p>
                        </div>
                      </div>
                      <div className="mt-4 flex gap-2">
                        <button
                          onClick={() => handleCopyToClipboard(qr.qr_content, 'Tracking URL')}
                          className="flex items-center gap-2 px-3 py-1.5 bg-blue-100 text-blue-700 rounded text-sm hover:bg-blue-200"
                        >
                          <Copy className="w-3 h-3" />
                          Copy Tracking URL
                        </button>
                        <button
                          onClick={() => {
                            setSelectedQRCode(qr);
                            loadScanData(qr.id);
                            setViewMode('analytics');
                          }}
                          className="flex items-center gap-2 px-3 py-1.5 bg-green-100 text-green-700 rounded text-sm hover:bg-green-200"
                        >
                          <BarChart3 className="w-3 h-3" />
                          View Analytics
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {viewMode === 'analytics' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="bg-white rounded-lg shadow-md p-6 border border-gray-200">
              <div className="flex items-center gap-3">
                <div className="p-3 bg-blue-100 rounded-lg">
                  <QrCode className="w-6 h-6 text-blue-600" />
                </div>
                <div>
                  <p className="text-sm text-gray-600">Total QR Codes</p>
                  <p className="text-2xl font-bold text-gray-900">{savedQRCodes.length}</p>
                </div>
              </div>
            </div>
            <div className="bg-white rounded-lg shadow-md p-6 border border-gray-200">
              <div className="flex items-center gap-3">
                <div className="p-3 bg-green-100 rounded-lg">
                  <Eye className="w-6 h-6 text-green-600" />
                </div>
                <div>
                  <p className="text-sm text-gray-600">Active</p>
                  <p className="text-2xl font-bold text-gray-900">{activeQRCodes}</p>
                </div>
              </div>
            </div>
            <div className="bg-white rounded-lg shadow-md p-6 border border-gray-200">
              <div className="flex items-center gap-3">
                <div className="p-3 bg-amber-100 rounded-lg">
                  <TrendingUp className="w-6 h-6 text-amber-600" />
                </div>
                <div>
                  <p className="text-sm text-gray-600">Total Scans</p>
                  <p className="text-2xl font-bold text-gray-900">{totalScans.toLocaleString()}</p>
                </div>
              </div>
            </div>
            <div className="bg-white rounded-lg shadow-md p-6 border border-gray-200">
              <div className="flex items-center gap-3">
                <div className="p-3 bg-teal-100 rounded-lg">
                  <Globe className="w-6 h-6 text-teal-600" />
                </div>
                <div>
                  <p className="text-sm text-gray-600">Avg. Scans/Code</p>
                  <p className="text-2xl font-bold text-gray-900">
                    {savedQRCodes.length > 0 ? Math.round(totalScans / savedQRCodes.length) : 0}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {selectedQRCode ? (
            <div className="bg-white rounded-lg shadow-md border border-gray-200">
              <div className="p-4 border-b border-gray-200 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <QRCodeSVG
                    value={selectedQRCode.qr_content}
                    size={48}
                    bgColor={selectedQRCode.bg_color}
                    fgColor={selectedQRCode.fg_color}
                  />
                  <div>
                    <h3 className="font-semibold text-gray-900">{selectedQRCode.name}</h3>
                    <p className="text-sm text-gray-600">{selectedQRCode.scan_count} total scans</p>
                  </div>
                </div>
                <button
                  onClick={() => setSelectedQRCode(null)}
                  className="text-gray-500 hover:text-gray-700"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-4">
                {analyticsLoading ? (
                  <div className="text-center py-8">Loading scan data...</div>
                ) : scanData.length === 0 ? (
                  <div className="text-center py-12 text-gray-500">
                    <BarChart3 className="w-12 h-12 mx-auto mb-4 text-gray-400" />
                    <p>No scan data yet</p>
                    <p className="text-sm mt-1">Scans will appear here once this QR code is used</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <h4 className="font-medium text-gray-900">Recent Scans</h4>
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="text-left text-gray-600 border-b">
                            <th className="pb-2 font-medium">Time</th>
                            <th className="pb-2 font-medium">Device</th>
                            <th className="pb-2 font-medium">Browser</th>
                            <th className="pb-2 font-medium">OS</th>
                          </tr>
                        </thead>
                        <tbody>
                          {scanData.map((scan) => (
                            <tr key={scan.id} className="border-b border-gray-100">
                              <td className="py-2 text-gray-900">
                                {new Date(scan.scanned_at).toLocaleString()}
                              </td>
                              <td className="py-2">
                                <span className="flex items-center gap-1 text-gray-700">
                                  {getDeviceIcon(scan.device_type)}
                                  {scan.device_type}
                                </span>
                              </td>
                              <td className="py-2 text-gray-700">{scan.browser}</td>
                              <td className="py-2 text-gray-700">{scan.os}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="bg-white rounded-lg shadow-md p-6 border border-gray-200">
              <h3 className="font-semibold text-gray-900 mb-4">Top Performing QR Codes</h3>
              {savedQRCodes.length === 0 ? (
                <p className="text-gray-500 text-center py-8">No QR codes created yet</p>
              ) : (
                <div className="space-y-3">
                  {savedQRCodes
                    .sort((a, b) => b.scan_count - a.scan_count)
                    .slice(0, 10)
                    .map((qr, index) => (
                      <div
                        key={qr.id}
                        className="flex items-center gap-4 p-3 rounded-lg hover:bg-gray-50 cursor-pointer"
                        onClick={() => {
                          setSelectedQRCode(qr);
                          loadScanData(qr.id);
                        }}
                      >
                        <span className="w-6 h-6 flex items-center justify-center bg-gray-100 rounded-full text-sm font-medium text-gray-600">
                          {index + 1}
                        </span>
                        <QRCodeSVG
                          value={qr.qr_content}
                          size={40}
                          bgColor={qr.bg_color}
                          fgColor={qr.fg_color}
                        />
                        <div className="flex-1 min-w-0">
                          <p className="font-medium text-gray-900 truncate">{qr.name}</p>
                          <p className="text-xs text-gray-500 truncate">{qr.target_url}</p>
                        </div>
                        <div className="text-right">
                          <p className="font-semibold text-gray-900">{qr.scan_count.toLocaleString()}</p>
                          <p className="text-xs text-gray-500">scans</p>
                        </div>
                      </div>
                    ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default QRCodeGenerator;
