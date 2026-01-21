import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Layers, Save, ShoppingCart, Info, X, CheckCircle, FolderOpen, AlertCircle } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import FileUploadManager, { UploadedGangSheetFile } from './FileUploadManager';
import FileConfigPanel from './FileConfigPanel';
import GangSheetPreview from './GangSheetPreview';
import InfoPanel from './InfoPanel';
import { optimizeGangSheetLayout, type SheetLayout, type GangSheetItem } from '../../utils/gangSheetOptimizer';
import { useGangSheetAutoSave } from '../../hooks/useGangSheetAutoSave';

const GangSheetBuilder: React.FC = () => {
  const { user, profile } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [files, setFiles] = useState<UploadedGangSheetFile[]>([]);
  const [layout, setLayout] = useState<SheetLayout | null>(null);
  const [sheetName, setSheetName] = useState('');
  const [backgroundColor, setBackgroundColor] = useState<'transparent' | 'white' | 'black' | 'lightblue' | 'grey'>('transparent');
  const [showColorOverlays, setShowColorOverlays] = useState(false);
  const [isInfoPanelOpen, setIsInfoPanelOpen] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [success, setSuccess] = useState('');
  const [error, setError] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [previewCanvas, setPreviewCanvas] = useState<HTMLCanvasElement | null>(null);
  const [showSaveDialog, setShowSaveDialog] = useState(false);
  const [saveName, setSaveName] = useState('');
  const [saveCompanyName, setSaveCompanyName] = useState('');
  const [saveTags, setSaveTags] = useState<string[]>([]);
  const [recentCompanies, setRecentCompanies] = useState<string[]>([]);
  const [recentTags, setRecentTags] = useState<string[]>([]);
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [saveStatus, setSaveStatus] = useState<string>('');

  const SHEET_WIDTH = 560;
  const SHEET_HEIGHT = 1000;

  const totalItems = files.reduce((sum, file) => sum + file.quantity, 0);
  const placedItems = layout?.placedItems.length || 0;
  const unplacedItems = totalItems - placedItems;

  const autoSaveData = {
    name: sheetName,
    sheetWidth: SHEET_WIDTH,
    sheetHeight: SHEET_HEIGHT,
    items: files.map((file, index) => ({
      id: file.id,
      artworkFileName: file.artworkFile.name,
      artworkFileUrl: file.artworkPreview,
      artworkStoragePath: '',
      sourceFileName: file.sourceFileName,
      sourceFileUrl: '',
      sourceStoragePath: '',
      fileSize: file.artworkFile.size,
      sourceFileSize: file.sourceFile?.size || 0,
      artworkWidth: file.artworkWidth || 0,
      artworkHeight: file.artworkHeight || 0,
      quantity: file.quantity,
      spacingTop: file.spacingTop,
      spacingRight: file.spacingRight,
      spacingBottom: file.spacingBottom,
      spacingLeft: file.spacingLeft,
      rotation: file.rotation || 0,
      locked: file.locked || false,
      alignment: file.alignment || 'left',
      sortOrder: index,
    })),
    layout,
  };

  const autoSave = useGangSheetAutoSave(autoSaveData, {
    userId: user?.id,
    enabled: files.length > 0 && !!layout,
    debounceMs: 3000,
  });

  useEffect(() => {
    if (files.length > 0) {
      generateLayout();
    } else {
      setLayout(null);
    }
  }, [files]);

  useEffect(() => {
    const handleToggle = () => setIsInfoPanelOpen(prev => !prev);
    window.addEventListener('toggleInfoPanel', handleToggle);
    return () => window.removeEventListener('toggleInfoPanel', handleToggle);
  }, []);

  useEffect(() => {
    const loadSavedGangSheet = async () => {
      const loadedGangSheet = location.state?.loadedGangSheet;
      if (loadedGangSheet && loadedGangSheet.items) {
        console.log('🔄 Loading saved gang sheet:', loadedGangSheet);

        setSheetName(loadedGangSheet.name);

        const loadedFiles: UploadedGangSheetFile[] = await Promise.all(
          loadedGangSheet.items.map(async (item: any) => {
            const response = await fetch(item.artwork_file_url);
            const blob = await response.blob();
            const file = new File([blob], item.artwork_file_name, { type: 'image/png' });

            return {
              id: item.id,
              artworkFile: file,
              artworkPreview: item.artwork_file_url,
              artworkWidth: item.artwork_width,
              artworkHeight: item.artwork_height,
              sourceFile: item.source_file_name ? new File([], item.source_file_name) : undefined,
              sourceFileName: item.source_file_name,
              quantity: item.quantity,
              spacingTop: item.spacing_top,
              spacingRight: item.spacing_right,
              spacingBottom: item.spacing_bottom,
              spacingLeft: item.spacing_left,
              rotation: item.rotation || 0,
              locked: item.locked || false,
              alignment: item.alignment || 'left',
            };
          })
        );

        setFiles(loadedFiles);
        setLayout(loadedGangSheet.layout_data);
        setSuccess('Gang sheet loaded successfully');
        setTimeout(() => setSuccess(''), 3000);

        navigate(location.pathname, { replace: true, state: {} });
      }
    };

    loadSavedGangSheet();
  }, [location.state]);

  useEffect(() => {
    if (user) {
      fetchRecentCompanies();
      fetchRecentTags();
    }
  }, [user]);

  useEffect(() => {
    if (profile?.company_name && !saveCompanyName) {
      setSaveCompanyName(profile.company_name);
    }
  }, [profile, saveCompanyName]);

  const fetchRecentCompanies = async () => {
    if (!user) return;

    try {
      const { data, error } = await supabase
        .from('saved_calculations')
        .select('company_name')
        .eq('user_id', user.id)
        .eq('calculation_type', 'gang_sheet')
        .not('company_name', 'is', null)
        .order('created_at', { ascending: false })
        .limit(50);

      if (error) throw error;

      const companies = Array.from(
        new Set(
          (data || [])
            .map((item) => item.company_name)
            .filter((name): name is string => !!name)
        )
      );

      setRecentCompanies(companies);
    } catch (err) {
      console.error('Error fetching recent companies:', err);
    }
  };

  const fetchRecentTags = async () => {
    if (!user) return;

    try {
      const { data, error } = await supabase
        .from('saved_calculations')
        .select('tags')
        .eq('user_id', user.id)
        .eq('calculation_type', 'gang_sheet')
        .not('tags', 'is', null)
        .order('created_at', { ascending: false })
        .limit(50);

      if (error) throw error;

      const allTags = (data || [])
        .flatMap((item) => item.tags || [])
        .filter((tag): tag is string => !!tag);

      const uniqueTags = Array.from(new Set(allTags));
      setRecentTags(uniqueTags);
    } catch (err) {
      console.error('Error fetching recent tags:', err);
    }
  };

  const generateLayout = () => {
    if (files.length === 0) {
      setLayout(null);
      return;
    }

    setIsGenerating(true);

    setTimeout(() => {
      const items: GangSheetItem[] = files.map((file) => {
        const width = file.rotation === 90 || file.rotation === 270 ? (file.artworkHeight || 0) : (file.artworkWidth || 0);
        const height = file.rotation === 90 || file.rotation === 270 ? (file.artworkWidth || 0) : (file.artworkHeight || 0);

        return {
          id: file.id,
          width,
          height,
          quantity: file.quantity,
          spacingTop: file.spacingTop,
          spacingRight: file.spacingRight,
          spacingBottom: file.spacingBottom,
          spacingLeft: file.spacingLeft,
          artworkUrl: file.artworkPreview,
          fileName: file.artworkFile.name,
          locked: file.locked || false,
          rotation: file.rotation || 0,
          alignment: file.alignment || 'left',
        };
      });

      const newLayout = optimizeGangSheetLayout(items, SHEET_WIDTH, SHEET_HEIGHT, layout?.placedItems);
      setLayout(newLayout);
      setIsGenerating(false);
    }, 100);
  };


  const handleFileUpdate = (fileId: string, updates: Partial<UploadedGangSheetFile>) => {
    setFiles(prev => prev.map(f => f.id === fileId ? { ...f, ...updates } : f));
  };

  const handleFileRemove = (fileId: string) => {
    setFiles(prev => prev.filter(f => f.id !== fileId));
  };

  const generateThumbnail = async (): Promise<string | null> => {
    if (!previewCanvas || !layout) {
      console.warn('Cannot generate thumbnail: missing canvas or layout');
      return null;
    }

    try {
      await new Promise(resolve => setTimeout(resolve, 200));

      if (!previewCanvas || previewCanvas.width === 0 || previewCanvas.height === 0) {
        console.warn('Canvas not ready for thumbnail generation');
        return null;
      }

      const thumbnailCanvas = document.createElement('canvas');
      const ctx = thumbnailCanvas.getContext('2d');
      if (!ctx) return null;

      const maxWidth = 1200;
      const maxHeight = 900;

      const sourceWidth = previewCanvas.width;
      const sourceHeight = previewCanvas.height;
      const aspectRatio = sourceWidth / sourceHeight;

      let thumbnailWidth = maxWidth;
      let thumbnailHeight = maxWidth / aspectRatio;

      if (thumbnailHeight > maxHeight) {
        thumbnailHeight = maxHeight;
        thumbnailWidth = maxHeight * aspectRatio;
      }

      thumbnailCanvas.width = thumbnailWidth;
      thumbnailCanvas.height = thumbnailHeight;

      // Keep transparent background - do not fill with white
      ctx.clearRect(0, 0, thumbnailWidth, thumbnailHeight);

      ctx.drawImage(previewCanvas, 0, 0, sourceWidth, sourceHeight, 0, 0, thumbnailWidth, thumbnailHeight);

      console.log('✅ Thumbnail generated successfully', { thumbnailWidth, thumbnailHeight });
      return thumbnailCanvas.toDataURL('image/png');
    } catch (err) {
      console.error('Error generating thumbnail:', err);
      return null;
    }
  };

  const handleSaveClick = () => {
    if (!user || !layout || files.length === 0) {
      setError('Unable to save. Please ensure you have files and a layout generated.');
      return;
    }

    setShowSaveDialog(true);
  };

  const saveGangSheetWithName = async () => {
    setError('');

    if (!user) {
      setError('You must be logged in to save gang sheets');
      return;
    }

    if (!layout || files.length === 0) {
      setError('Please generate a layout first before saving');
      return;
    }

    if (!saveName.trim()) {
      setError('Gang sheet name is required');
      return;
    }

    if (saveName.trim().length < 3) {
      setError('Gang sheet name must be at least 3 characters');
      return;
    }

    setIsSaving(true);
    setError('');
    setUploadProgress(0);
    setSaveStatus('Preparing to save...');

    try {
      const { data: existingDraft, error: checkError } = await supabase
        .from('saved_calculations')
        .select('id')
        .eq('user_id', user.id)
        .eq('calculation_type', 'gang_sheet')
        .eq('is_draft', true)
        .eq('session_id', autoSave.sessionId)
        .maybeSingle();

      if (checkError) {
        console.error('Error checking for draft:', checkError);
      }

      let thumbnailUrl: string | null = null;
      setSaveStatus('Generating preview thumbnail...');
      setUploadProgress(10);
      const thumbnailDataUrl = await generateThumbnail();

      if (thumbnailDataUrl) {
        setSaveStatus('Uploading thumbnail...');
        setUploadProgress(20);
        const base64Data = thumbnailDataUrl.split(',')[1];
        const byteCharacters = atob(base64Data);
        const byteNumbers = new Array(byteCharacters.length);
        for (let i = 0; i < byteCharacters.length; i++) {
          byteNumbers[i] = byteCharacters.charCodeAt(i);
        }
        const byteArray = new Uint8Array(byteNumbers);
        const blob = new Blob([byteArray], { type: 'image/jpeg' });

        const thumbnailPath = `${user.id}/gang-sheets/thumbnails/${Date.now()}-${saveName.trim().replace(/[^a-zA-Z0-9]/g, '_')}.jpg`;

        const { error: uploadError } = await supabase.storage
          .from('user-files')
          .upload(thumbnailPath, blob, {
            upsert: true,
            contentType: 'image/jpeg',
          });

        if (uploadError) {
          console.error('Failed to upload thumbnail:', uploadError);
        } else {
          const { data: urlData } = supabase.storage
            .from('user-files')
            .getPublicUrl(thumbnailPath);
          thumbnailUrl = urlData.publicUrl;
        }
      }

      setUploadProgress(30);
      setSaveStatus('Saving gang sheet to database...');
      const saveData = {
        user_id: user.id,
        name: saveName.trim(),
        company_name: saveCompanyName.trim() || null,
        tags: saveTags.length > 0 ? saveTags : null,
        calculation_type: 'gang_sheet',
        artwork_url: thumbnailUrl,
        thumbnail_url: thumbnailUrl,
        final_width: SHEET_WIDTH,
        final_height: SHEET_HEIGHT,
        number_of_logos: files.reduce((sum, file) => sum + file.quantity, 0),
        spacing_horizontal: 8,
        spacing_vertical: 8,
        rotation: 0,
        calculation_result: layout,
        gang_sheet_layout_data: layout,
        gang_sheet_width: SHEET_WIDTH,
        gang_sheet_height: SHEET_HEIGHT,
        gang_sheet_total_items: files.reduce((sum, file) => sum + file.quantity, 0),
        gang_sheet_efficiency: layout.efficiency,
        is_draft: false,
        is_archived: false,
      };

      let calculationId: string;

      if (existingDraft?.id) {
        const { error: updateError } = await supabase
          .from('saved_calculations')
          .update({ ...saveData, is_draft: false })
          .eq('id', existingDraft.id);

        if (updateError) {
          throw updateError;
        }
        calculationId = existingDraft.id;
      } else {
        const { data: insertedData, error: insertError } = await supabase
          .from('saved_calculations')
          .insert(saveData)
          .select('id')
          .single();

        if (insertError) {
          throw insertError;
        }
        calculationId = insertedData.id;
      }

      await supabase
        .from('gang_sheet_items')
        .delete()
        .eq('calculation_id', calculationId);

      setUploadProgress(40);
      setSaveStatus(`Uploading files (0/${files.length})...`);

      const itemsToInsert = await Promise.all(
        files.map(async (file, index) => {
          const progress = 40 + Math.round((index / files.length) * 50);
          setUploadProgress(progress);
          setSaveStatus(`Uploading files (${index + 1}/${files.length})...`);
          let artworkFileUrl = file.artworkPreview;
          let artworkStoragePath = '';
          let sourceFileUrl = null;
          let sourceStoragePath = null;

          const fileExt = file.artworkFile.name.split('.').pop();
          const fileName = `${Date.now()}-${index}-${file.artworkFile.name.replace(/[^a-zA-Z0-9.-]/g, '_')}`;
          const filePath = `${user.id}/gang-sheets/${calculationId}/${fileName}`;

          const { error: uploadError } = await supabase.storage
            .from('user-files')
            .upload(filePath, file.artworkFile, {
              upsert: true,
              contentType: file.artworkFile.type,
            });

          if (!uploadError) {
            const { data: urlData } = supabase.storage
              .from('user-files')
              .getPublicUrl(filePath);
            artworkFileUrl = urlData.publicUrl;
            artworkStoragePath = filePath;
          } else {
            console.error('Failed to upload artwork file:', uploadError);
          }

          if (file.sourceFile) {
            const sourceExt = file.sourceFile.name.split('.').pop();
            const sourceFileName = `${Date.now()}-${index}-source-${file.sourceFile.name.replace(/[^a-zA-Z0-9.-]/g, '_')}`;
            const sourceFilePath = `${user.id}/gang-sheets/${calculationId}/sources/${sourceFileName}`;

            const { error: sourceUploadError } = await supabase.storage
              .from('user-files')
              .upload(sourceFilePath, file.sourceFile, {
                upsert: true,
              });

            if (!sourceUploadError) {
              const { data: sourceUrlData } = supabase.storage
                .from('user-files')
                .getPublicUrl(sourceFilePath);
              sourceFileUrl = sourceUrlData.publicUrl;
              sourceStoragePath = sourceFilePath;
            }
          }

          return {
            calculation_id: calculationId,
            user_id: user.id,
            artwork_file_name: file.artworkFile.name,
            artwork_file_url: artworkFileUrl,
            artwork_storage_path: artworkStoragePath,
            source_file_name: file.sourceFileName || null,
            source_file_url: sourceFileUrl,
            source_storage_path: sourceStoragePath,
            file_size: file.artworkFile.size,
            source_file_size: file.sourceFile?.size || 0,
            artwork_width: file.artworkWidth || 0,
            artwork_height: file.artworkHeight || 0,
            quantity: file.quantity,
            spacing_top: file.spacingTop,
            spacing_right: file.spacingRight,
            spacing_bottom: file.spacingBottom,
            spacing_left: file.spacingLeft,
            rotation: file.rotation || 0,
            locked: file.locked || false,
            alignment: file.alignment || 'left',
            position_data: layout.placedItems.filter(p => p.originalIndex === index) || [],
            sort_order: index,
          };
        })
      );

      if (itemsToInsert.length > 0) {
        setSaveStatus('Finalizing save...');
        setUploadProgress(95);
        const { error: itemsError } = await supabase
          .from('gang_sheet_items')
          .insert(itemsToInsert);

        if (itemsError) {
          throw itemsError;
        }
      }

      setUploadProgress(100);
      setSaveStatus('Save complete!');
      setSuccess('Gang sheet saved successfully!');
      setShowSaveDialog(false);
      setSaveName('');
      setSaveCompanyName(profile?.company_name || '');
      setSaveTags([]);
      setSaveStatus('');
      setUploadProgress(0);

      await fetchRecentCompanies();
      await fetchRecentTags();

      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      console.error('Error saving gang sheet:', err);
      const errorMessage = err instanceof Error ? err.message : 'Failed to save gang sheet. Please try again.';
      setError(errorMessage);
    } finally {
      setIsSaving(false);
    }
  };

  const handleAddToOrder = async () => {
    if (!layout || files.length === 0) {
      setError('Please generate a layout before adding to order');
      return;
    }

    if (!sheetName.trim()) {
      setError('Please enter a name for this gang sheet');
      return;
    }

    setError('');
    setSuccess('Adding to order...');

    try {
      const uploadedFiles = await Promise.all(
        files.map(async (file) => {
          const fileExt = file.artworkFile.name.split('.').pop();
          const fileName = `gangsheet-${Date.now()}-${file.id}.${fileExt}`;
          const filePath = `${user?.id}/gang-sheets/${fileName}`;

          const { error: uploadError } = await supabase.storage
            .from('user-files')
            .upload(filePath, file.artworkFile, {
              upsert: true,
              contentType: file.artworkFile.type,
            });

          if (uploadError) {
            console.error('Failed to upload file:', uploadError);
            return null;
          }

          const { data: urlData } = supabase.storage
            .from('user-files')
            .getPublicUrl(filePath);

          let sourceFilePath = '';
          if (file.sourceFile) {
            const sourceExt = file.sourceFile.name.split('.').pop();
            const sourceFileName = `gangsheet-source-${Date.now()}-${file.id}.${sourceExt}`;
            sourceFilePath = `${user?.id}/gang-sheets/sources/${sourceFileName}`;

            await supabase.storage
              .from('user-files')
              .upload(sourceFilePath, file.sourceFile, {
                upsert: true,
              });
          }

          return {
            ...file,
            artworkFileUrl: urlData.publicUrl,
            artworkStoragePath: filePath,
            sourceStoragePath: sourceFilePath,
          };
        })
      );

      const validFiles = uploadedFiles.filter(f => f !== null);

      navigate('/orders/new', {
        state: {
          gangSheetData: {
            name: sheetName,
            layout,
            files: validFiles,
            sheetWidth: SHEET_WIDTH,
            sheetHeight: SHEET_HEIGHT,
          },
        },
      });

      setSuccess('Gang sheet added to order!');
    } catch (err) {
      console.error('Error adding to order:', err);
      setError('Failed to add gang sheet to order');
    }
  };

  return (
    <div className="h-screen flex flex-col bg-gray-50">
      <header className="bg-white border-b border-gray-200 px-4 py-3 flex-shrink-0">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center space-x-3">
            <Layers className="h-5 w-5 text-blue-600" />
            <div>
              <h1 className="text-xl font-bold text-gray-900">Gang Sheet Builder</h1>
            </div>
          </div>

          <div className="flex items-center flex-1 max-w-md">
            <input
              type="text"
              value={sheetName}
              onChange={(e) => setSheetName(e.target.value)}
              placeholder="Enter gang sheet name"
              className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>

          <div className="flex items-center space-x-2">
            {autoSave.isSaving && (
              <span className="text-xs text-gray-500 flex items-center">
                <span className="inline-block animate-spin mr-1">⟳</span>
                Saving...
              </span>
            )}

            {layout && (
              <>
                <button
                  onClick={handleSaveClick}
                  disabled={isSaving}
                  className="px-3 py-1.5 text-sm bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50 flex items-center"
                  title="Save Gang Sheet"
                >
                  <Save className="h-3.5 w-3.5 mr-1.5" />
                  Save
                </button>

                <button
                  onClick={() => setIsInfoPanelOpen(!isInfoPanelOpen)}
                  className="px-3 py-1.5 text-sm bg-gray-600 text-white rounded-md hover:bg-gray-700 flex items-center"
                >
                  <Info className="h-3.5 w-3.5 mr-1.5" />
                  Info
                </button>

                <button
                  onClick={handleAddToOrder}
                  className="px-3 py-1.5 text-sm bg-green-600 text-white rounded-md hover:bg-green-700 flex items-center"
                >
                  <ShoppingCart className="h-3.5 w-3.5 mr-1.5" />
                  Add to Order
                </button>
              </>
            )}
          </div>
        </div>

        {(error || success) && (
          <div className="mt-2">
            {error && (
              <div className="bg-red-50 border border-red-200 text-red-700 px-3 py-2 text-sm rounded-md flex items-center justify-between">
                <span>{error}</span>
                <button onClick={() => setError('')}>
                  <X className="h-3 w-3" />
                </button>
              </div>
            )}
            {success && (
              <div className="bg-green-50 border border-green-200 text-green-700 px-3 py-2 text-sm rounded-md flex items-center justify-between">
                <div className="flex items-center">
                  <CheckCircle className="h-3 w-3 mr-2" />
                  <span>{success}</span>
                </div>
                <button onClick={() => setSuccess('')}>
                  <X className="h-3 w-3" />
                </button>
              </div>
            )}
          </div>
        )}
      </header>

      <div className="flex-1 grid grid-cols-[2fr_1fr] overflow-hidden">
        <main className="bg-white border-r border-gray-200 overflow-y-auto">
          <div className="p-4 space-y-4">
            <div className="bg-blue-50 border border-blue-200 rounded-md p-2 flex items-center justify-center">
              <span className="text-sm font-medium text-blue-900">
                Standard Sheet Size: 560mm × 1000mm
              </span>
            </div>

            <div>
              <FileUploadManager
                files={files}
                onFilesChange={setFiles}
                onFileRemove={handleFileRemove}
              />
            </div>

            {files.length > 0 && (
              <div className="space-y-2">
                <h3 className="text-xs font-medium text-gray-700 uppercase tracking-wide">File Configuration</h3>
                <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-2">
                  {files.map((file) => (
                    <FileConfigPanel
                      key={file.id}
                      file={file}
                      onUpdate={handleFileUpdate}
                      onRemove={handleFileRemove}
                    />
                  ))}
                </div>
              </div>
            )}
          </div>
        </main>

        <aside className="p-4 overflow-hidden bg-gray-50">
          <GangSheetPreview
            layout={layout}
            files={files}
            backgroundColor={backgroundColor}
            onBackgroundColorChange={setBackgroundColor}
            showColorOverlays={showColorOverlays}
            onToggleColorOverlays={() => setShowColorOverlays(!showColorOverlays)}
            onCanvasReady={setPreviewCanvas}
          />
        </aside>
      </div>

      {/* Save Dialog */}
      {showSaveDialog && (
        <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg p-6 max-w-md w-full">
            <h3 className="text-lg font-bold mb-4">Save Gang Sheet</h3>

            {error && (
              <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg">
                <div className="flex items-start gap-2">
                  <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
                  <p className="text-sm text-red-800">{error}</p>
                </div>
              </div>
            )}

            <div className="space-y-4 mb-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Calculation Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={saveName}
                  onChange={(e) => {
                    setSaveName(e.target.value);
                    if (error) setError('');
                  }}
                  placeholder="e.g., Logo Sheet A, Front Design..."
                  className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 ${
                    error && !saveName.trim() ? 'border-red-300 bg-red-50' : 'border-gray-300'
                  }`}
                  onKeyPress={(e) => e.key === 'Enter' && !e.shiftKey && saveGangSheetWithName()}
                  autoFocus
                />
                {!saveName.trim() && (
                  <p className="mt-1 text-xs text-gray-500">Required - minimum 3 characters</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Company Name (Optional)
                </label>
                <input
                  type="text"
                  value={saveCompanyName}
                  onChange={(e) => setSaveCompanyName(e.target.value)}
                  placeholder="Tag with company name..."
                  list="recent-companies"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                />
                {recentCompanies.length > 0 && (
                  <datalist id="recent-companies">
                    {recentCompanies.map((company) => (
                      <option key={company} value={company} />
                    ))}
                  </datalist>
                )}
                <p className="mt-1 text-xs text-gray-500">
                  Helps organize calculations by client or company
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Tags (Optional)
                </label>
                <div className="space-y-2">
                  <input
                    type="text"
                    placeholder="Type and press Enter, Comma, or Tab to add tags..."
                    list="recent-tags"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    onKeyDown={(e) => {
                      const input = e.currentTarget;
                      const value = input.value.trim();

                      if ((e.key === 'Enter' || e.key === ',' || e.key === 'Tab') && value) {
                        e.preventDefault();
                        if (!saveTags.includes(value)) {
                          setSaveTags([...saveTags, value]);
                        }
                        input.value = '';
                      } else if (e.key === 'Backspace' && !input.value && saveTags.length > 0) {
                        setSaveTags(saveTags.slice(0, -1));
                      }
                    }}
                  />
                  {recentTags.length > 0 && (
                    <datalist id="recent-tags">
                      {recentTags.map((tag) => (
                        <option key={tag} value={tag} />
                      ))}
                    </datalist>
                  )}

                  {saveTags.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {saveTags.map((tag, index) => (
                        <span
                          key={index}
                          className="inline-flex items-center gap-1 px-2 py-1 bg-blue-100 text-blue-700 rounded text-sm"
                        >
                          {tag}
                          <button
                            type="button"
                            onClick={() => setSaveTags(saveTags.filter((_, i) => i !== index))}
                            className="hover:text-blue-900"
                          >
                            ×
                          </button>
                        </span>
                      ))}
                    </div>
                  )}

                  <p className="text-xs text-gray-500">
                    Add tags to categorize and filter your calculations
                  </p>
                </div>
              </div>
            </div>

            {isSaving && (
              <div className="mb-4 space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-gray-700 font-medium">{saveStatus}</span>
                  <span className="text-gray-500">{uploadProgress}%</span>
                </div>
                <div className="w-full bg-gray-200 rounded-full h-2">
                  <div
                    className="bg-blue-600 h-2 rounded-full transition-all duration-300"
                    style={{ width: `${uploadProgress}%` }}
                  />
                </div>
              </div>
            )}

            <div className="flex gap-2">
              <button
                onClick={saveGangSheetWithName}
                disabled={!saveName.trim() || isSaving}
                className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors"
              >
                {isSaving ? (
                  <span className="flex items-center justify-center gap-2">
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    Saving...
                  </span>
                ) : (
                  'Save'
                )}
              </button>
              <button
                onClick={() => {
                  setShowSaveDialog(false);
                  setSaveName('');
                  setSaveCompanyName(profile?.company_name || '');
                  setSaveTags([]);
                  setSaveStatus('');
                  setUploadProgress(0);
                  setError('');
                }}
                disabled={isSaving}
                className="flex-1 px-4 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 disabled:bg-gray-100 disabled:cursor-not-allowed transition-colors"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      <InfoPanel
        isOpen={isInfoPanelOpen}
        onClose={() => setIsInfoPanelOpen(false)}
        layout={layout}
        totalItems={totalItems}
      />
    </div>
  );
};

export default GangSheetBuilder;
