import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Calculator, Upload, Info, CheckCircle, AlertCircle, HelpCircle, X, Ruler, Grid3x3, Copy, Layers, Save, FolderOpen, Trash2, ShoppingCart, Image as ImageIcon, FileText } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import {
  calculateTransferLayout,
  formatCurrency,
  formatDimensions,
  validateDimensions,
  getOptimalOrientation,
  type CalculationResult,
} from '../../utils/transferCalculator';
import SheetLayoutPreview from './SheetLayoutPreview';
import { useCalculatorAutoSave } from '../../hooks/useCalculatorAutoSave';
import AutoSaveIndicator from './AutoSaveIndicator';
import DraftRecoveryModal from './DraftRecoveryModal';
import LoadFromMyFilesModal from './LoadFromMyFilesModal';

interface UploadedFile {
  file: File;
  preview: string;
  width?: number;
  height?: number;
}

const TransferCalculator: React.FC = () => {
  const { user, profile } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [uploadedFile, setUploadedFile] = useState<UploadedFile | null>(null);
  const [finalWidth, setFinalWidth] = useState<string>('80');
  const [finalHeight, setFinalHeight] = useState<string>('100');
  const [numberOfLogos, setNumberOfLogos] = useState<string>('1');
  const [numberOfSheets, setNumberOfSheets] = useState<string>('1');
  const [calculation, setCalculation] = useState<CalculationResult | null>(null);
  const [error, setError] = useState<string>('');
  const [success, setSuccess] = useState<string>('');
  const [saving, setSaving] = useState(false);
  const [rotation, setRotation] = useState<0 | 90>(0);
  const [spacingHorizontal, setSpacingHorizontal] = useState<string>('5');
  const [spacingVertical, setSpacingVertical] = useState<string>('5');
  const [showHelpSidebar, setShowHelpSidebar] = useState<boolean>(false);
  const [savedCalculations, setSavedCalculations] = useState<any[]>([]);
  const [showSaveDialog, setShowSaveDialog] = useState(false);
  const [saveName, setSaveName] = useState('');
  const [saveCompanyName, setSaveCompanyName] = useState('');
  const [saveTags, setSaveTags] = useState<string[]>([]);
  const [recentCompanies, setRecentCompanies] = useState<string[]>([]);
  const [recentTags, setRecentTags] = useState<string[]>([]);
  const [currentTags, setCurrentTags] = useState<string[]>([]);
  const [showLoadDialog, setShowLoadDialog] = useState(false);
  const [sheetName, setSheetName] = useState<string>('');
  const [fillSheet, setFillSheet] = useState<boolean>(false);
  const [showDraftRecovery, setShowDraftRecovery] = useState(false);
  const [draftData, setDraftData] = useState<any>(null);
  const [autoSaveEnabled, setAutoSaveEnabled] = useState(true);
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [saveStatus, setSaveStatus] = useState<string>('');
  const [sourceFile, setSourceFile] = useState<File | null>(null);
  const [sourceFileError, setSourceFileError] = useState<string>('');
  const [showLoadFromMyFiles, setShowLoadFromMyFiles] = useState(false);

  const autoSave = useCalculatorAutoSave(
    {
      finalWidth,
      finalHeight,
      numberOfLogos,
      spacingHorizontal,
      spacingVertical,
      rotation,
      calculation,
      sheetName,
      fillSheet,
    },
    {
      userId: user?.id,
      enabled: autoSaveEnabled && !!calculation && !!uploadedFile,
      debounceMs: 3000,
    }
  );

  useEffect(() => {
    return () => {
      if (uploadedFile?.preview) {
        URL.revokeObjectURL(uploadedFile.preview);
      }
    };
  }, [uploadedFile]);

  useEffect(() => {
    const restoreFromOrderForm = async () => {
      const returnData = location.state?.returnData;
      if (returnData) {
        console.log('🔄 Restoring calculator data from order form:', returnData);

        setFinalWidth(returnData.width?.toString() || '80');
        setFinalHeight(returnData.height?.toString() || '100');
        setNumberOfLogos(returnData.quantity?.toString() || '50');
        setSheetName(returnData.sheetName || '');

        if (returnData.artworkPreview) {
          try {
            console.log('🖼️ Restoring artwork from data URL...');
            const response = await fetch(returnData.artworkPreview);
            const blob = await response.blob();

            const fileName = returnData.artworkFilename || 'restored-artwork.png';
            const file = new File([blob], fileName, { type: blob.type });

            const img = new Image();
            img.onload = () => {
              setUploadedFile({
                file,
                preview: returnData.artworkPreview,
                width: img.width,
                height: img.height,
              });
              console.log('✅ Artwork restored successfully');
              setSuccess('Calculator data restored from order form');
              setTimeout(() => setSuccess(''), 3000);
            };
            img.onerror = () => {
              console.error('❌ Failed to load restored image');
              setError('Failed to restore artwork');
            };
            img.src = returnData.artworkPreview;
          } catch (err) {
            console.error('❌ Error restoring artwork:', err);
            setError('Failed to restore artwork from order form');
          }
        }

        navigate(location.pathname, { replace: true, state: {} });
      }
    };

    restoreFromOrderForm();
  }, [location.state]);

  useEffect(() => {
    const loadSavedCalculation = async () => {
      const loadedCalc = location.state?.loadedCalculation;
      if (loadedCalc) {
        console.log('🔄 Loading saved calculation:', loadedCalc);

        setFinalWidth(loadedCalc.finalWidth);
        setFinalHeight(loadedCalc.finalHeight);
        setNumberOfLogos(loadedCalc.numberOfLogos);
        setSpacingHorizontal(loadedCalc.spacingHorizontal);
        setSpacingVertical(loadedCalc.spacingVertical);
        setRotation(loadedCalc.rotation);
        setCalculation(loadedCalc.calculation);
        setSheetName(loadedCalc.sheetName || '');
        setSaveCompanyName(loadedCalc.companyName || '');

        if (loadedCalc.artworkUrl) {
          try {
            console.log('🖼️ Restoring artwork from URL:', loadedCalc.artworkUrl);
            const response = await fetch(loadedCalc.artworkUrl);
            const blob = await response.blob();

            const fileName = loadedCalc.artworkStoragePath?.split('/').pop() || 'restored-artwork.png';
            const file = new File([blob], fileName, {
              type: loadedCalc.fileType || blob.type
            });

            const img = new Image();
            img.onload = () => {
              setUploadedFile({
                file,
                preview: loadedCalc.artworkUrl,
                width: img.width,
                height: img.height,
              });
              console.log('✅ Artwork restored successfully');
              setSuccess('Calculation loaded successfully!');
              setTimeout(() => setSuccess(''), 3000);
            };
            img.onerror = () => {
              console.error('❌ Failed to load artwork image');
              setError('Failed to load artwork image');
              setTimeout(() => setError(''), 3000);
            };
            img.src = loadedCalc.artworkUrl;
          } catch (err) {
            console.error('❌ Failed to restore artwork:', err);
            setError('Failed to restore artwork');
            setTimeout(() => setError(''), 3000);
          }
        } else {
          setSuccess('Calculation loaded successfully!');
          setTimeout(() => setSuccess(''), 3000);
        }

        navigate(location.pathname, { replace: true, state: {} });
      }
    };

    loadSavedCalculation();
  }, [location.state?.loadedCalculation]);

  useEffect(() => {
    const checkForDraft = async () => {
      if (user && !location.state?.returnData && !location.state?.loadedCalculation) {
        try {
          const draft = await autoSave.loadDraft();
          if (draft) {
            console.log('✅ Draft loaded successfully:', {
              width: draft.finalWidth,
              height: draft.finalHeight,
              logos: draft.numberOfLogos,
              sheetName: draft.sheetName,
            });
            setDraftData(draft);
            setShowDraftRecovery(true);
          } else {
            console.log('No draft available to restore');
          }
        } catch (err) {
          console.error('❌ Failed to check for draft:', err);
          setError('Unable to load auto-saved draft. Starting fresh.');
          setTimeout(() => setError(''), 5000);
        }
      }
    };
    checkForDraft();
  }, [user]);

  useEffect(() => {
    if (finalWidth && finalHeight && parseFloat(finalWidth) > 0 && parseFloat(finalHeight) > 0) {
      performCalculation();
    } else {
      setCalculation(null);
    }
  }, [finalWidth, finalHeight, numberOfLogos, rotation, spacingHorizontal, spacingVertical, fillSheet]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setError('Please upload a valid image file (PNG, JPG, etc.)');
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      setError('File size must be less than 10MB');
      return;
    }

    const preview = URL.createObjectURL(file);

    const img = new Image();
    img.onload = () => {
      setUploadedFile({
        file,
        preview,
        width: img.width,
        height: img.height,
      });
      setError('');
    };
    img.onerror = () => {
      setError('Failed to load image');
      URL.revokeObjectURL(preview);
    };
    img.src = preview;
  };

  const handleSourceFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setSourceFileError('');

    const allowedTypes = ['application/pdf', 'application/postscript', 'application/illustrator'];
    const allowedExtensions = ['.pdf', '.eps', '.ai'];
    const fileExtension = file.name.toLowerCase().substring(file.name.lastIndexOf('.'));

    if (!allowedTypes.includes(file.type) && !allowedExtensions.includes(fileExtension)) {
      setSourceFileError('Please upload a valid vector file (PDF, EPS, or AI)');
      e.target.value = '';
      return;
    }

    if (file.size > 50 * 1024 * 1024) {
      setSourceFileError('Source file size must be less than 50MB');
      e.target.value = '';
      return;
    }

    setSourceFile(file);
    setSourceFileError('');
  };

  const removeSourceFile = () => {
    setSourceFile(null);
    setSourceFileError('');
    const input = document.getElementById('source-file-upload') as HTMLInputElement;
    if (input) input.value = '';
  };

  const handleLoadFromMyFiles = (file: File, preview: string, fileName: string) => {
    const img = new Image();
    img.onload = () => {
      setUploadedFile({
        file,
        preview,
        width: img.width,
        height: img.height,
      });
      setError('');
      setSuccess(`Loaded "${fileName}" from My Files`);
      setTimeout(() => setSuccess(''), 3000);
    };
    img.onerror = () => {
      setError('Failed to load image');
      URL.revokeObjectURL(preview);
    };
    img.src = preview;
  };

  const performCalculation = () => {
    let width = parseFloat(finalWidth);
    let height = parseFloat(finalHeight);
    const logos = Math.max(1, parseInt(numberOfLogos) || 1);
    const spacingH = parseFloat(spacingHorizontal) || 0;
    const spacingV = parseFloat(spacingVertical) || 0;

    if (rotation === 90) {
      [width, height] = [height, width];
    }

    const validation = validateDimensions(width, height);
    if (!validation.valid) {
      setError(validation.error || 'Invalid dimensions');
      setCalculation(null);
      return;
    }

    try {
      const result = calculateTransferLayout(
        { width, height },
        logos,
        { spacingHorizontal: spacingH, spacingVertical: spacingV },
        fillSheet
      );

      console.log('🧮 Calculation result:', {
        totalCost: result.totalCost,
        costPerTransfer: result.costPerTransfer,
        quantity: logos,
        materialUsedMm: result.materialUsedMm,
        costPerMm: result.costPerMm,
        verification: `${result.costPerTransfer.toFixed(4)} × ${logos} = £${(result.costPerTransfer * logos).toFixed(2)}`
      });

      setCalculation(result);
      setError('');
      setNumberOfSheets(result.totalSheets.toString());

      // Only update numberOfLogos if fillSheet is enabled AND the value actually differs
      // This prevents infinite loops while keeping the UI in sync
      if (fillSheet) {
        const calculatedLogos = result.transfersPerSheet.toString();
        if (calculatedLogos !== numberOfLogos) {
          // Use setTimeout to batch the state update and prevent immediate re-render loop
          setTimeout(() => {
            setNumberOfLogos(calculatedLogos);
          }, 0);
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Calculation failed');
      setCalculation(null);
    }
  };


  const generateProductionFile = async (): Promise<Blob | null> => {
    if (!calculation || !uploadedFile?.preview) return null;

    return new Promise((resolve, reject) => {
      const SHEET_WIDTH = calculation.usableWidth;
      const SHEET_HEIGHT = calculation.actualSheetHeight;

      const DPI = 300;
      const MM_TO_INCH = 0.0393701;
      const pixelsPerMM = DPI * MM_TO_INCH;

      const canvasWidth = Math.round(SHEET_WIDTH * pixelsPerMM);
      const canvasHeight = Math.round(SHEET_HEIGHT * pixelsPerMM);

      console.log('📐 Production canvas size:', {
        width: canvasWidth,
        height: canvasHeight,
        totalPixels: (canvasWidth * canvasHeight).toLocaleString(),
        estimatedMB: ((canvasWidth * canvasHeight * 4) / 1024 / 1024).toFixed(2)
      });

      const MAX_PIXELS = 25000000;
      if (canvasWidth * canvasHeight > MAX_PIXELS) {
        console.warn('⚠️ Canvas too large, reducing DPI from 300 to 150');
        const reducedDPI = 150;
        const reducedPixelsPerMM = reducedDPI * MM_TO_INCH;
        const reducedWidth = Math.round(SHEET_WIDTH * reducedPixelsPerMM);
        const reducedHeight = Math.round(SHEET_HEIGHT * reducedPixelsPerMM);

        return generateProductionFileWithDPI(reducedDPI, reducedWidth, reducedHeight, reducedPixelsPerMM)
          .then(resolve)
          .catch(reject);
      }

      const productionCanvas = document.createElement('canvas');
      try {
        productionCanvas.width = canvasWidth;
        productionCanvas.height = canvasHeight;
      } catch (err) {
        console.error('❌ Failed to create canvas:', err);
        resolve(null);
        return;
      }

      const ctx = productionCanvas.getContext('2d');

      if (!ctx) {
        console.error('❌ Failed to get canvas context');
        resolve(null);
        return;
      }

      // Keep transparent background - do not fill with white
      ctx.clearRect(0, 0, canvasWidth, canvasHeight);

      const timeout = setTimeout(() => {
        console.error('⏱️ Production file generation timed out after 12 seconds');
        resolve(null);
      }, 12000);

      const img = new Image();
      img.onload = () => {
        try {
          console.log('🎨 Drawing', calculation.layoutGrid.length, 'rows to canvas...');
          for (const row of calculation.layoutGrid) {
            for (const cell of row) {
              const x = cell.x * pixelsPerMM;
              const y = cell.y * pixelsPerMM;
              const width = cell.width * pixelsPerMM;
              const height = cell.height * pixelsPerMM;

              ctx.drawImage(img, x, y, width, height);
            }
          }

          console.log('✅ Drawing complete, converting to blob...');
          productionCanvas.toBlob((blob) => {
            clearTimeout(timeout);
            if (blob) {
              console.log('✅ Blob created:', (blob.size / 1024 / 1024).toFixed(2), 'MB');
            }
            resolve(blob);
          }, 'image/png');
        } catch (err) {
          clearTimeout(timeout);
          console.error('❌ Error drawing to canvas:', err);
          resolve(null);
        }
      };

      img.onerror = (err) => {
        clearTimeout(timeout);
        console.error('❌ Failed to load image for production file:', err);
        resolve(null);
      };

      img.crossOrigin = 'anonymous';
      img.src = uploadedFile.preview;
    });
  };

  const generateProductionFileWithDPI = (dpi: number, width: number, height: number, pixelsPerMM: number): Promise<Blob | null> => {
    return new Promise((resolve) => {
      if (!calculation || !uploadedFile?.preview) {
        resolve(null);
        return;
      }

      const productionCanvas = document.createElement('canvas');
      try {
        productionCanvas.width = width;
        productionCanvas.height = height;
      } catch (err) {
        console.error('❌ Failed to create reduced canvas:', err);
        resolve(null);
        return;
      }

      const ctx = productionCanvas.getContext('2d');
      if (!ctx) {
        resolve(null);
        return;
      }

      // Keep transparent background - do not fill with white
      ctx.clearRect(0, 0, width, height);

      const img = new Image();
      img.onload = () => {
        try {
          for (const row of calculation.layoutGrid) {
            for (const cell of row) {
              const x = cell.x * pixelsPerMM;
              const y = cell.y * pixelsPerMM;
              const cellWidth = cell.width * pixelsPerMM;
              const cellHeight = cell.height * pixelsPerMM;

              ctx.drawImage(img, x, y, cellWidth, cellHeight);
            }
          }

          productionCanvas.toBlob((blob) => {
            resolve(blob);
          }, 'image/png');
        } catch (err) {
          console.error('❌ Error in reduced DPI generation:', err);
          resolve(null);
        }
      };

      img.onerror = (err) => {
        console.error('❌ Failed to load image for reduced DPI production file:', err);
        resolve(null);
      };

      img.crossOrigin = 'anonymous';
      img.src = uploadedFile.preview;
    });
  };

  const generateThumbnail = async (maxWidth: number = 400): Promise<string | null> => {
    if (!calculation || !uploadedFile?.preview) return null;

    return new Promise((resolve) => {
      const SHEET_WIDTH = calculation.usableWidth;
      const SHEET_HEIGHT = calculation.actualSheetHeight;

      const scale = maxWidth / SHEET_WIDTH;
      const thumbWidth = maxWidth;
      const thumbHeight = Math.round(SHEET_HEIGHT * scale);

      console.log('🖼️ Thumbnail size:', { width: thumbWidth, height: thumbHeight });

      const canvas = document.createElement('canvas');
      canvas.width = thumbWidth;
      canvas.height = thumbHeight;
      const ctx = canvas.getContext('2d');

      if (!ctx) {
        console.error('❌ Failed to get thumbnail canvas context');
        resolve(null);
        return;
      }

      // Keep transparent background - do not fill with white
      ctx.clearRect(0, 0, thumbWidth, thumbHeight);

      const timeout = setTimeout(() => {
        console.error('⏱️ Thumbnail generation timed out after 10 seconds');
        resolve(null);
      }, 10000);

      const img = new Image();
      img.onload = () => {
        try {
          for (const row of calculation.layoutGrid) {
            for (const cell of row) {
              const x = cell.x * scale;
              const y = cell.y * scale;
              const width = cell.width * scale;
              const height = cell.height * scale;

              ctx.drawImage(img, x, y, width, height);
            }
          }

          clearTimeout(timeout);
          const dataUrl = canvas.toDataURL('image/png');
          console.log('✅ Thumbnail created');
          resolve(dataUrl);
        } catch (err) {
          clearTimeout(timeout);
          console.error('❌ Error creating thumbnail:', err);
          resolve(null);
        }
      };

      img.onerror = () => {
        clearTimeout(timeout);
        console.error('❌ Failed to load image for thumbnail');
        resolve(null);
      };
      img.src = uploadedFile.preview;
    });
  };

  const handleAssignToOrder = async () => {
    if (!user || !calculation) {
      console.warn('⚠️ Missing user or calculation');
      return;
    }

    if (!sheetName.trim()) {
      setError('Sheet Name is required. Please enter a name for this sheet.');
      return;
    }

    setError('');
    setSaving(true);

    try {
      console.log('🚀 Starting handleAssignToOrder...', {
        hasUser: !!user,
        hasCalculation: !!calculation,
        hasUploadedFile: !!uploadedFile,
        sheetName: sheetName.trim()
      });

      let productionFileId = null;
      let thumbnailPreview = null;

      if (uploadedFile?.preview) {
        console.log('📸 Step 1/3: Generating thumbnail preview...');
        try {
          thumbnailPreview = await Promise.race([
            generateThumbnail(),
            new Promise<null>((resolve) => setTimeout(() => resolve(null), 15000))
          ]);
          console.log('✅ Thumbnail generated:', thumbnailPreview ? 'Success' : 'Failed/Timeout');
        } catch (thumbErr) {
          console.error('❌ Thumbnail generation error:', thumbErr);
          thumbnailPreview = null;
        }

        console.log('🏭 Step 2/3: Generating production file...');
        let productionBlob: Blob | null = null;
        try {
          console.log('🎨 Generating production file (15s timeout)...');
          productionBlob = await Promise.race([
            generateProductionFile(),
            new Promise<null>((resolve) => setTimeout(() => {
              console.warn('⏱️ Production file generation timed out after 15s');
              resolve(null);
            }, 15000))
          ]);
          console.log('✅ Production file generated:', productionBlob ? 'Success' : 'Failed/Timeout');
        } catch (prodErr) {
          console.error('❌ Production file generation error:', prodErr);
          productionBlob = null;
        }

        console.log('📤 Step 3/3: Uploading to storage...');
        if (productionBlob) {
          try {
            const fileName = `production-${Date.now()}.png`;
            const filePath = `${user.id}/production/${fileName}`;

            console.log('📤 Uploading production file to storage...', {
              size: (productionBlob.size / 1024 / 1024).toFixed(2) + 'MB',
              type: productionBlob.type,
              path: filePath
            });

            const { error: uploadError } = await supabase.storage
              .from('user-files')
              .upload(filePath, productionBlob, {
                contentType: 'image/png',
                upsert: false
              });

            if (uploadError) {
              console.error('❌ Upload error:', {
                message: uploadError.message,
                statusCode: uploadError.statusCode,
                error: uploadError
              });
              throw new Error(`Failed to upload production file: ${uploadError.message}`);
            }

            console.log('✅ File uploaded successfully');
            const { data: fileData, error: insertError } = await supabase
              .from('saved_files')
              .insert({
                user_id: user.id,
                name: uploadedFile?.file.name || 'Production File',
                original_name: uploadedFile?.file.name || 'Production File',
                file_path: filePath,
                file_url: '',
                file_type: 'image/png',
                file_size: productionBlob.size,
              })
              .select()
              .single();

            if (insertError) {
              console.error('❌ Database insert error:', {
                message: insertError.message,
                details: insertError.details,
                hint: insertError.hint
              });
            } else if (fileData) {
              productionFileId = fileData.id;
              console.log('✅ Production file saved with ID:', productionFileId);
            }
          } catch (uploadErr) {
            console.error('❌ Upload process error:', uploadErr);
          }
        } else {
          console.warn('⚠️ No production blob to upload, continuing without file');
        }
      }

      console.log('🧭 Uploading preview images to storage...');

      let artworkStorageUrl = uploadedFile?.preview || null;
      let thumbnailStorageUrl = thumbnailPreview;

      if (uploadedFile?.preview && user?.id) {
        try {
          console.log('📤 Uploading original artwork to storage...');
          const artworkResponse = await fetch(uploadedFile.preview);
          const artworkBlob = await artworkResponse.blob();
          const artworkFileName = `artwork-${Date.now()}.png`;
          const artworkPath = `${user.id}/calculator-artwork/${artworkFileName}`;

          const { error: artworkUploadError } = await supabase.storage
            .from('user-files')
            .upload(artworkPath, artworkBlob, {
              contentType: 'image/png',
              upsert: false
            });

          if (!artworkUploadError) {
            const { data: artworkUrlData } = supabase.storage
              .from('user-files')
              .getPublicUrl(artworkPath);
            artworkStorageUrl = artworkUrlData.publicUrl;
            console.log('✅ Artwork uploaded:', artworkStorageUrl);
          } else {
            console.error('❌ Artwork upload error:', artworkUploadError);
          }
        } catch (artworkErr) {
          console.error('❌ Artwork upload failed:', artworkErr);
        }
      }

      if (thumbnailPreview && user?.id) {
        try {
          console.log('📤 Uploading thumbnail to storage...');
          const thumbResponse = await fetch(thumbnailPreview);
          const thumbBlob = await thumbResponse.blob();
          const thumbFileName = `thumbnail-${Date.now()}.jpg`;
          const thumbPath = `${user.id}/calculator-thumbnails/${thumbFileName}`;

          const { error: thumbUploadError } = await supabase.storage
            .from('user-files')
            .upload(thumbPath, thumbBlob, {
              contentType: 'image/jpeg',
              upsert: false
            });

          if (!thumbUploadError) {
            const { data: thumbUrlData } = supabase.storage
              .from('user-files')
              .getPublicUrl(thumbPath);
            thumbnailStorageUrl = thumbUrlData.publicUrl;
            console.log('✅ Thumbnail uploaded:', thumbnailStorageUrl);
          } else {
            console.error('❌ Thumbnail upload error:', thumbUploadError);
          }
        } catch (thumbErr) {
          console.error('❌ Thumbnail upload failed:', thumbErr);
        }
      }

      console.log('🧭 Navigating to order form...');
      console.log('📊 Calculation data being passed:', {
        materialUsedMm: calculation.materialUsedMm,
        totalSheets: calculation.totalSheets,
        totalCost: calculation.totalCost,
        costPerTransfer: calculation.costPerTransfer,
        costPerMm: calculation.costPerMm,
        pricePerSheet: calculation.totalCost / (calculation.totalSheets || 1),
        pricingBreakdown: calculation.pricingBreakdown
      });
      navigate('/orders/new', {
        state: {
          productionFileId,
          calculationData: {
            width: parseFloat(finalWidth),
            height: parseFloat(finalHeight),
            quantity: parseInt(numberOfLogos) || 1,
            transfersPerSheet: calculation.transfersPerSheet,
            totalSheets: calculation.totalSheets || 1,
            costPerTransfer: calculation.costPerTransfer,
            totalCost: calculation.totalCost,
            artworkFilename: uploadedFile?.file.name,
            artworkPreview: artworkStorageUrl,
            thumbnailUrl: thumbnailStorageUrl,
            materialUsedMm: calculation.materialUsedMm,
            sheetName: sheetName.trim() || undefined,
            sourceFileName: sourceFile?.name,
            sourceFileType: sourceFile?.type,
          },
          sourceFile: sourceFile || undefined,
        },
      });
      console.log('✅ Navigation complete');
    } catch (err) {
      console.error('❌ Error preparing order:', err);
      setError(err instanceof Error ? err.message : 'Failed to prepare order');
    } finally {
      setSaving(false);
    }
  };

  const fetchSavedCalculations = async () => {
    if (!user) return;

    try {
      const { data, error } = await supabase
        .from('saved_calculations')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setSavedCalculations(data || []);
    } catch (err) {
      console.error('Error fetching saved calculations:', err);
    }
  };

  const fetchRecentCompanies = async () => {
    if (!user) return;

    try {
      const { data, error } = await supabase
        .from('saved_calculations')
        .select('company_name')
        .eq('user_id', user.id)
        .not('company_name', 'is', null)
        .order('created_at', { ascending: false })
        .limit(10);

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

  const uploadFileWithRetry = async (file: File, storagePath: string, maxRetries = 3): Promise<string> => {
    let lastError: Error | null = null;

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        console.log(`📤 Upload attempt ${attempt}/${maxRetries} for:`, file.name);
        setSaveStatus(`Uploading file (attempt ${attempt}/${maxRetries})...`);
        setUploadProgress(0);

        const chunkSize = 5 * 1024 * 1024;
        const fileSize = file.size;

        if (fileSize > chunkSize) {
          console.log(`📦 Large file detected (${(fileSize / 1024 / 1024).toFixed(2)}MB), using chunked upload`);

          const chunks = Math.ceil(fileSize / chunkSize);
          const uploadedChunks: Blob[] = [];

          for (let i = 0; i < chunks; i++) {
            const start = i * chunkSize;
            const end = Math.min(start + chunkSize, fileSize);
            const chunk = file.slice(start, end);
            uploadedChunks.push(chunk);
            const progress = Math.round(((i + 1) / chunks) * 50);
            setUploadProgress(progress);
            setSaveStatus(`Preparing file (${i + 1}/${chunks} chunks)...`);
            console.log(`📦 Prepared chunk ${i + 1}/${chunks}: ${start}-${end} bytes`);
          }

          setSaveStatus('Uploading to server...');
          const { error: uploadError } = await supabase.storage
            .from('user-files')
            .upload(storagePath, file, {
              cacheControl: '3600',
              upsert: false
            });

          if (uploadError) throw uploadError;
          setUploadProgress(100);
        } else {
          setSaveStatus('Uploading file...');
          const { error: uploadError } = await supabase.storage
            .from('user-files')
            .upload(storagePath, file, {
              cacheControl: '3600',
              upsert: false
            });

          if (uploadError) throw uploadError;
          setUploadProgress(100);
        }

        console.log('✅ Upload successful');
        setSaveStatus('Upload complete!');
        const { data: urlData } = supabase.storage
          .from('user-files')
          .getPublicUrl(storagePath);

        return urlData.publicUrl;
      } catch (err) {
        lastError = err instanceof Error ? err : new Error('Upload failed');
        console.error(`❌ Upload attempt ${attempt} failed:`, lastError.message);

        if (attempt < maxRetries) {
          const delay = Math.min(1000 * Math.pow(2, attempt - 1), 5000);
          console.log(`⏳ Retrying in ${delay}ms...`);
          setSaveStatus(`Upload failed, retrying in ${delay / 1000}s...`);
          await new Promise(resolve => setTimeout(resolve, delay));
        }
      }
    }

    throw lastError || new Error('Upload failed after all retries');
  };

  const saveCalculationWithName = async () => {
    setError('');

    if (!user) {
      setError('You must be logged in to save calculations');
      return;
    }

    if (!calculation) {
      setError('Please run a calculation first before saving');
      return;
    }

    if (!saveName.trim()) {
      setError('Calculation name is required');
      return;
    }

    if (saveName.trim().length < 3) {
      setError('Calculation name must be at least 3 characters');
      return;
    }

    setSaving(true);
    setError('');
    setUploadProgress(0);
    setSaveStatus('Preparing to save...');

    let uploadedStoragePath: string | null = null;
    let uploadedSourcePath: string | null = null;

    try {
      console.log('💾 Starting save calculation...');
      let artworkUrl = null;
      let artworkStoragePath = null;
      let fileSize = null;
      let fileType = null;

      if (uploadedFile?.file) {
        console.log('📤 Uploading artwork file:', uploadedFile.file.name);
        setSaveStatus('Uploading artwork...');

        try {
          const timestamp = Date.now();
          const fileName = `${timestamp}-${uploadedFile.file.name}`;
          const storagePath = `${user.id}/calculator-artwork/${fileName}`;

          artworkUrl = await uploadFileWithRetry(uploadedFile.file, storagePath);
          artworkStoragePath = storagePath;
          uploadedStoragePath = storagePath;
          fileSize = uploadedFile.file.size;
          fileType = uploadedFile.file.type;
          console.log('📎 Public URL generated:', artworkUrl);
        } catch (uploadErr) {
          console.error('❌ Artwork upload failed after retries:', uploadErr);
          setSaveStatus('Upload failed');
          throw new Error('Failed to upload artwork file after multiple attempts. Please check your connection and try again.');
        }
      }

      let sourceFileUrl = null;
      let sourceFileStoragePath = null;
      let sourceFileName = null;
      let sourceFileType = null;
      let sourceFileSize = null;

      if (sourceFile) {
        console.log('📤 Uploading source file:', sourceFile.name);
        setSaveStatus('Uploading source file...');

        try {
          const timestamp = Date.now();
          const fileName = `${timestamp}-${sourceFile.name}`;
          const storagePath = `${user.id}/calculator-source-files/${fileName}`;

          sourceFileUrl = await uploadFileWithRetry(sourceFile, storagePath);
          sourceFileStoragePath = storagePath;
          uploadedSourcePath = storagePath;
          sourceFileName = sourceFile.name;
          sourceFileType = sourceFile.type;
          sourceFileSize = sourceFile.size;
          console.log('📎 Source file URL generated:', sourceFileUrl);
        } catch (uploadErr) {
          console.error('❌ Source file upload failed after retries:', uploadErr);
          console.log('⚠️ Continuing without source file...');
        }
      }

      let thumbnailUrl = null;
      if (uploadedFile?.preview && calculation) {
        setSaveStatus('Generating preview thumbnail...');
        console.log('📸 Generating thumbnail for saved calculation...');
        try {
          const thumbnailDataUrl = await Promise.race([
            generateThumbnail(400),
            new Promise<null>((resolve) => setTimeout(() => resolve(null), 8000))
          ]);
          console.log('✅ Thumbnail generated:', thumbnailDataUrl ? 'Success' : 'Timeout/Failed');

          if (thumbnailDataUrl) {
            setSaveStatus('Uploading thumbnail...');
            const thumbResponse = await fetch(thumbnailDataUrl);
            const thumbBlob = await thumbResponse.blob();
            const thumbFileName = `thumbnail-${Date.now()}.jpg`;
            const thumbPath = `${user.id}/calculator-thumbnails/${thumbFileName}`;

            const { error: thumbUploadError } = await supabase.storage
              .from('user-files')
              .upload(thumbPath, thumbBlob, {
                contentType: 'image/jpeg',
                upsert: false
              });

            if (!thumbUploadError) {
              const { data: thumbUrlData } = supabase.storage
                .from('user-files')
                .getPublicUrl(thumbPath);
              thumbnailUrl = thumbUrlData.publicUrl;
              console.log('✅ Thumbnail uploaded:', thumbnailUrl);
            } else {
              console.error('❌ Thumbnail upload error:', thumbUploadError);
            }
          }
        } catch (thumbnailErr) {
          console.warn('⚠️ Thumbnail generation/upload failed:', thumbnailErr);
        }
      }

      setSaveStatus('Saving calculation to database...');
      console.log('💾 Saving calculation to database...');
      console.log('📋 Tags to save:', saveTags);
      console.log('👤 User ID:', user.id);

      const calculationData = {
        user_id: user.id,
        name: saveName.trim(),
        company_name: saveCompanyName.trim() || null,
        tags: saveTags.length > 0 ? saveTags : null,
        artwork_url: artworkUrl,
        artwork_storage_path: artworkStoragePath,
        file_size: fileSize,
        file_type: fileType,
        source_file_url: sourceFileUrl,
        source_file_storage_path: sourceFileStoragePath,
        source_file_name: sourceFileName,
        source_file_type: sourceFileType,
        source_file_size: sourceFileSize,
        final_width: parseFloat(finalWidth),
        final_height: parseFloat(finalHeight),
        number_of_logos: parseInt(numberOfLogos),
        spacing_horizontal: parseFloat(spacingHorizontal),
        spacing_vertical: parseFloat(spacingVertical),
        rotation,
        calculation_result: calculation,
        thumbnail_url: thumbnailUrl
      };

      console.log('📦 Calculation data to save:', JSON.stringify(calculationData, null, 2));

      let retries = 3;
      let data = null;
      let dbError = null;

      while (retries > 0 && !data) {
        const result = await supabase
          .from('saved_calculations')
          .insert(calculationData)
          .select()
          .single();

        data = result.data;
        dbError = result.error;

        if (dbError && retries > 1) {
          if (dbError.code === '23505' || dbError.code === '23502' || dbError.message?.includes('violates')) {
            break;
          }
          console.log(`⏳ Database save failed, retrying... (${retries - 1} attempts left)`);
          await new Promise(resolve => setTimeout(resolve, 1000));
          retries--;
        } else {
          break;
        }
      }

      if (dbError) {
        console.error('❌ Database error:', JSON.stringify(dbError, null, 2));
        console.error('❌ Error code:', dbError.code);
        console.error('❌ Error message:', dbError.message);
        console.error('❌ Error details:', dbError.details);
        console.error('❌ Error hint:', dbError.hint);

        const filesToCleanup = [];
        if (uploadedStoragePath) filesToCleanup.push(uploadedStoragePath);
        if (uploadedSourcePath) filesToCleanup.push(uploadedSourcePath);

        if (filesToCleanup.length > 0) {
          console.log('🗑️ Rolling back uploaded files...');
          try {
            await supabase.storage.from('user-files').remove(filesToCleanup);
            console.log('✅ Uploaded files cleaned up');
          } catch (cleanupErr) {
            console.error('⚠️ Failed to cleanup uploaded files:', cleanupErr);
          }
        }

        if (dbError.code === '23505') {
          throw new Error('A calculation with this name already exists. Please use a different name.');
        } else if (dbError.code === '23502') {
          throw new Error('Missing required fields. Please ensure all required data is provided.');
        } else if (dbError.code === 'PGRST301' || dbError.code === '42501') {
          throw new Error('Permission denied. Please ensure you are logged in and try again.');
        } else if (dbError.message?.includes('violates')) {
          throw new Error('Invalid data provided. Please check your inputs and try again.');
        } else {
          const errorMsg = dbError.message || dbError.details || dbError.hint || `Error code: ${dbError.code}`;
          throw new Error(`Database error: ${errorMsg}`);
        }
      }

      if (!data) {
        const filesToCleanup = [];
        if (uploadedStoragePath) filesToCleanup.push(uploadedStoragePath);
        if (uploadedSourcePath) filesToCleanup.push(uploadedSourcePath);

        if (filesToCleanup.length > 0) {
          console.log('🗑️ Rolling back uploaded files...');
          try {
            await supabase.storage.from('user-files').remove(filesToCleanup);
          } catch (cleanupErr) {
            console.error('⚠️ Failed to cleanup uploaded files:', cleanupErr);
          }
        }
        throw new Error('Failed to save calculation. No data returned from database.');
      }

      console.log('✅ Calculation saved successfully:', data.id);
      setSuccess('Calculation saved successfully!');
      setShowSaveDialog(false);
      setSaveName('');
      setSaveCompanyName(profile?.company_name || '');
      setSaveTags([]);
      setCurrentTags(saveTags);

      await fetchSavedCalculations();
      await fetchRecentCompanies();
      await fetchRecentTags();

      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      console.error('❌ Error saving calculation:', err);
      const errorMessage = err instanceof Error ? err.message : 'Failed to save calculation. Please try again.';
      setError(errorMessage);
      setSaveStatus('Save failed');
      setTimeout(() => {
        setError('');
        setSaveStatus('');
        setUploadProgress(0);
      }, 8000);
    } finally {
      setSaving(false);
    }
  };

  const loadSavedCalculation = (saved: any) => {
    setFinalWidth(saved.final_width.toString());
    setFinalHeight(saved.final_height.toString());
    setNumberOfLogos(saved.number_of_logos.toString());
    setSpacingHorizontal(saved.spacing_horizontal.toString());
    setSpacingVertical(saved.spacing_vertical.toString());
    setRotation(saved.rotation);
    setCalculation(saved.calculation_result);
    setShowLoadDialog(false);
    setSuccess(`Loaded: ${saved.name}`);
    setTimeout(() => setSuccess(''), 3000);
  };

  const deleteSavedCalculation = async (id: string) => {
    if (!confirm('Delete this saved calculation?')) return;

    try {
      const { error } = await supabase
        .from('saved_calculations')
        .delete()
        .eq('id', id);

      if (error) throw error;
      fetchSavedCalculations();
    } catch (err) {
      console.error('Error deleting calculation:', err);
      setError('Failed to delete calculation');
    }
  };

  const addSavedCalculationToOrder = async (saved: any) => {
    setSaving(true);
    setError('');

    try {
      const calculation = saved.calculation_result;

      navigate('/orders/new', {
        state: {
          calculationData: {
            width: saved.final_width,
            height: saved.final_height,
            quantity: saved.number_of_logos,
            transfersPerSheet: calculation.transfersPerSheet,
            totalSheets: calculation.totalSheets,
            costPerTransfer: calculation.costPerTransfer,
            totalCost: calculation.totalCost,
            artworkFilename: saved.name,
            materialUsedMm: calculation.materialUsedMm,
            sheetName: saved.name,
            artworkPreview: saved.artwork_url || null,
            thumbnailUrl: saved.thumbnail_url || null,
          },
        },
      });
      setSaving(false);
    } catch (err) {
      console.error('Error adding to order:', err);
      setError('Failed to add calculation to order');
      setSaving(false);
    }
  };

  useEffect(() => {
    if (user) {
      fetchSavedCalculations();
      fetchRecentCompanies();
      fetchRecentTags();
    }
  }, [user]);

  useEffect(() => {
    if (profile?.company_name && !saveCompanyName) {
      setSaveCompanyName(profile.company_name);
    }
  }, [profile]);

  const handleRestoreDraft = () => {
    if (draftData) {
      setFinalWidth(draftData.finalWidth);
      setFinalHeight(draftData.finalHeight);
      setNumberOfLogos(draftData.numberOfLogos);
      setSpacingHorizontal(draftData.spacingHorizontal);
      setSpacingVertical(draftData.spacingVertical);
      setRotation(draftData.rotation);
      setCalculation(draftData.calculation);
      setSheetName(draftData.sheetName);
      setFillSheet(draftData.fillSheet);
      setShowDraftRecovery(false);
      setSuccess('Draft restored successfully!');
      setTimeout(() => setSuccess(''), 3000);
    }
  };

  const handleDiscardDraft = async () => {
    await autoSave.clearDraft();
    setShowDraftRecovery(false);
    setDraftData(null);
  };

  const orientation = finalWidth && finalHeight
    ? getOptimalOrientation(parseFloat(finalWidth), parseFloat(finalHeight))
    : null;

  return (
    <div className="max-w-7xl mx-auto p-6 space-y-6 relative">
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4 sm:p-6">
        <div className="flex items-center gap-3 mb-6">
          <div className="p-2 bg-blue-100 rounded-lg flex-shrink-0">
            <Calculator className="w-5 h-5 sm:w-6 sm:h-6 text-blue-600" />
          </div>
          <div className="min-w-0 flex-1">
            <h1 className="text-lg sm:text-xl md:text-2xl font-bold text-gray-900 break-words">
              DTF Transfer Sheet Calculator
            </h1>
            <p className="text-xs sm:text-sm text-gray-600 mt-0.5">
              Calculate optimal layout and costs for DTF transfers
            </p>
          </div>
          <div className="flex items-center gap-2">
            <AutoSaveIndicator
              isSaving={autoSave.isSaving}
              lastSaved={autoSave.lastSaved}
            />
            <button
              onClick={() => {
                setShowLoadDialog(true);
                fetchSavedCalculations();
              }}
              className="flex-shrink-0 p-2 text-green-600 hover:bg-green-50 rounded-lg transition-colors"
              title="Load Saved"
            >
              <FolderOpen className="w-6 h-6" />
            </button>
            <button
              onClick={() => calculation && setShowSaveDialog(true)}
              disabled={!calculation}
              className="flex-shrink-0 p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors disabled:text-gray-400 disabled:cursor-not-allowed"
              title="Save Calculation"
            >
              <Save className="w-6 h-6" />
            </button>
            <button
              onClick={() => setShowHelpSidebar(!showHelpSidebar)}
              className="flex-shrink-0 p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
              title="Help"
            >
              <HelpCircle className="w-6 h-6" />
            </button>
          </div>
        </div>

        {/* Help Sidebar */}
        {showHelpSidebar && (
          <div className="fixed right-0 top-0 h-full w-80 bg-white shadow-2xl z-50 overflow-y-auto">
            <div className="p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-bold text-gray-900">Help & Information</h2>
                <button
                  onClick={() => setShowHelpSidebar(false)}
                  className="p-1 hover:bg-gray-100 rounded"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-4">
                <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                  <h3 className="font-semibold text-blue-900 mb-2">Sheet Specifications</h3>
                  <ul className="space-y-2 text-sm text-blue-800">
                    <li>• <strong>Sheet size:</strong> 560mm × 1000mm</li>
                    <li>• <strong>Cost per sheet:</strong> £6.55</li>
                    <li>• <strong>Spacing:</strong> Adjustable 5-15mm (H & V)</li>
                  </ul>
                </div>

                <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
                  <h3 className="font-semibold text-gray-900 mb-2">How to Use</h3>
                  <ol className="space-y-2 text-sm text-gray-700 list-decimal list-inside">
                    <li>Upload your artwork (PNG recommended)</li>
                    <li>Enter final dimensions for each transfer</li>
                    <li>Adjust spacing between transfers (5-15mm)</li>
                    <li>Set rotation if needed (0° or 90°)</li>
                    <li>Enter total quantity needed</li>
                    <li>Review layout preview and costs</li>
                    <li>Click "Assign to Order" to proceed</li>
                  </ol>
                </div>

                <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                  <h3 className="font-semibold text-green-900 mb-2">Preview Tips</h3>
                  <ul className="space-y-2 text-sm text-green-800">
                    <li>• Use zoom controls to inspect details</li>
                    <li>• Change background color for better visibility</li>
                    <li>• White artwork? Try black/blue background</li>
                    <li>• Production file is always transparent background</li>
                  </ul>
                </div>

                <div className="bg-amber-50 border border-amber-200 rounded-lg p-4">
                  <h3 className="font-semibold text-amber-900 mb-2">Important Notes</h3>
                  <ul className="space-y-2 text-sm text-amber-800">
                    <li>• Minimum spacing: 5mm</li>
                    <li>• Maximum spacing: 15mm</li>
                    <li>• Sheets auto-extend beyond 1000mm if needed</li>
                    <li>• Cost calculated per millimeter used</li>
                  </ul>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Overlay */}
        {showHelpSidebar && (
          <div
            className="fixed inset-0 bg-black bg-opacity-50 z-40"
            onClick={() => setShowHelpSidebar(false)}
          />
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="space-y-6">

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Upload Artwork (PNG recommended)
              </label>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleFileUpload}
                    className="hidden"
                    id="artwork-upload"
                  />
                  <label
                    htmlFor="artwork-upload"
                    className="flex items-center justify-center gap-2 w-full px-4 py-3 border-2 border-dashed border-gray-300 rounded-lg hover:border-blue-500 hover:bg-blue-50 transition-colors cursor-pointer"
                  >
                    <Upload className="w-5 h-5 text-gray-500" />
                    <span className="text-sm text-gray-600">
                      {uploadedFile ? uploadedFile.file.name : 'Click to upload artwork'}
                    </span>
                  </label>
                </div>
                <button
                  type="button"
                  onClick={() => setShowLoadFromMyFiles(true)}
                  className="flex items-center justify-center gap-2 px-4 py-3 border-2 border-dashed border-green-300 rounded-lg hover:border-green-500 hover:bg-green-50 transition-colors"
                  title="Load from My Files"
                >
                  <FolderOpen className="w-5 h-5 text-green-600" />
                  <span className="text-sm text-green-700 hidden sm:inline">My Files</span>
                </button>
              </div>

              {uploadedFile && (
                <div className="mt-4 p-4 bg-gray-50 rounded-lg">
                  <div className="flex items-center gap-4">
                    <img
                      src={uploadedFile.preview}
                      alt="Preview"
                      className="w-24 h-24 object-contain border border-gray-200 rounded bg-white"
                      style={{
                        transform: rotation === 90 ? 'rotate(90deg)' : 'rotate(0deg)',
                        transition: 'transform 0.3s ease'
                      }}
                    />
                    <div className="flex-1 text-sm">
                      <p className="font-medium text-gray-900">
                        {uploadedFile.file.name}
                      </p>
                      {uploadedFile.width && uploadedFile.height && (
                        <p className="text-gray-600">
                          Image size: {uploadedFile.width} × {uploadedFile.height} pixels
                        </p>
                      )}
                      <p className="text-gray-500">
                        {(uploadedFile.file.size / 1024).toFixed(2)} KB
                      </p>
                    </div>
                  </div>

                  <div className="mt-3 pt-3 border-t border-gray-200">
                    <label className="block text-xs font-medium text-gray-700 mb-2">
                      Rotation
                    </label>
                    <div className="flex gap-2">
                      <button
                        onClick={() => setRotation(0)}
                        className={`flex-1 px-3 py-2 text-sm rounded-lg transition-colors ${
                          rotation === 0
                            ? 'bg-blue-600 text-white'
                            : 'bg-white text-gray-700 border border-gray-300 hover:bg-gray-50'
                        }`}
                      >
                        0°
                      </button>
                      <button
                        onClick={() => setRotation(90)}
                        className={`flex-1 px-3 py-2 text-sm rounded-lg transition-colors ${
                          rotation === 90
                            ? 'bg-blue-600 text-white'
                            : 'bg-white text-gray-700 border border-gray-300 hover:bg-gray-50'
                        }`}
                      >
                        90°
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2 flex items-center gap-2">
                Source File (Optional)
                <span className="text-xs text-gray-500 font-normal">(PDF, EPS, AI)</span>
              </label>
              <p className="text-xs text-gray-600 mb-2">
                Upload your original vector file for production reference
              </p>
              <div className="relative">
                <input
                  type="file"
                  accept=".pdf,.eps,.ai,application/pdf,application/postscript,application/illustrator"
                  onChange={handleSourceFileUpload}
                  className="hidden"
                  id="source-file-upload"
                />
                <label
                  htmlFor="source-file-upload"
                  className="flex items-center justify-center gap-2 w-full px-4 py-3 border-2 border-dashed border-gray-300 rounded-lg hover:border-green-500 hover:bg-green-50 transition-colors cursor-pointer"
                >
                  <FileText className="w-5 h-5 text-gray-500" />
                  <span className="text-sm text-gray-600">
                    {sourceFile ? sourceFile.name : 'Click to upload source file'}
                  </span>
                </label>
              </div>

              {sourceFileError && (
                <div className="mt-2 p-2 bg-red-50 border border-red-200 rounded-lg">
                  <p className="text-xs text-red-600">{sourceFileError}</p>
                </div>
              )}

              {sourceFile && (
                <div className="mt-3 p-3 bg-gray-50 rounded-lg border border-gray-200">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="p-2 bg-green-100 rounded">
                        <FileText className="w-5 h-5 text-green-600" />
                      </div>
                      <div className="text-sm">
                        <p className="font-medium text-gray-900">{sourceFile.name}</p>
                        <p className="text-gray-500">
                          {(sourceFile.size / 1024 / 1024).toFixed(2)} MB
                        </p>
                      </div>
                    </div>
                    <button
                      onClick={removeSourceFile}
                      className="p-1 hover:bg-gray-200 rounded transition-colors"
                      title="Remove source file"
                    >
                      <X className="w-5 h-5 text-gray-600" />
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Sheet Name (Required) <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={sheetName}
                onChange={(e) => setSheetName(e.target.value)}
                placeholder="e.g., Logo Sheet A, Front Design, etc."
                className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
                  calculation && !sheetName.trim()
                    ? 'border-red-300 bg-red-50'
                    : 'border-gray-300'
                }`}
                required
              />
              <p className={`mt-1 text-xs ${
                calculation && !sheetName.trim()
                  ? 'text-red-600 font-medium'
                  : 'text-gray-500'
              }`}>
                {calculation && !sheetName.trim()
                  ? 'Please enter a sheet name to proceed'
                  : 'Add a name to identify this sheet in your order'}
              </p>
            </div>

            <div className="bg-blue-50 border-2 border-blue-300 rounded-lg p-4">
              <label className="flex items-center gap-2 text-sm font-medium text-gray-900 mb-3">
                <Ruler className="w-5 h-5 text-blue-600" />
                Final Artwork Dimensions
              </label>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-gray-600 mb-1">Width (mm)</label>
                  <input
                    type="number"
                    value={finalWidth}
                    onChange={(e) => setFinalWidth(e.target.value)}
                    min="1"
                    step="1"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    placeholder="80"
                  />
                </div>
                <div>
                  <label className="block text-xs text-gray-600 mb-1">Height (mm)</label>
                  <input
                    type="number"
                    value={finalHeight}
                    onChange={(e) => setFinalHeight(e.target.value)}
                    min="1"
                    step="1"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    placeholder="100"
                  />
                </div>
              </div>
              {orientation && orientation !== 'both' && (
                <p className="mt-2 text-xs text-blue-600">
                  ℹ️ Optimal orientation: {orientation}
                </p>
              )}
            </div>

            <div>
              <label className="flex items-center gap-2 text-sm font-medium text-gray-700 mb-2">
                <Grid3x3 className="w-4 h-4 text-gray-600" />
                Spacing Between Transfers
              </label>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-gray-600 mb-1">Horizontal (mm)</label>
                  <input
                    type="number"
                    value={spacingHorizontal}
                    onChange={(e) => setSpacingHorizontal(e.target.value)}
                    min="0"
                    max="15"
                    step="1"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                  <p className="mt-1 text-xs text-gray-500">0-15mm</p>
                </div>
                <div>
                  <label className="block text-xs text-gray-600 mb-1">Vertical (mm)</label>
                  <input
                    type="number"
                    value={spacingVertical}
                    onChange={(e) => setSpacingVertical(e.target.value)}
                    min="0"
                    max="15"
                    step="1"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                  <p className="mt-1 text-xs text-gray-500">0-15mm</p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="flex items-center gap-2 text-sm font-medium text-gray-700 mb-2">
                  <Copy className="w-4 h-4 text-gray-600" />
                  Number of Logos
                </label>
                <input
                  type="number"
                  value={numberOfLogos}
                  onChange={(e) => setNumberOfLogos(e.target.value)}
                  min="1"
                  step="1"
                  disabled={fillSheet}
                  className={`w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent ${fillSheet ? 'bg-gray-100' : ''}`}
                  placeholder="50"
                />
                <p className="mt-1 text-xs text-gray-500">
                  {fillSheet ? 'Calculated to fill sheet' : 'Enter how many logos you need'}
                </p>
              </div>
              <div>
                <label className="flex items-center gap-2 text-sm font-medium text-gray-700 mb-2">
                  <Layers className="w-4 h-4 text-gray-600" />
                  Number of Sheets
                </label>
                <input
                  type="number"
                  value={numberOfSheets}
                  onChange={(e) => setNumberOfSheets(e.target.value)}
                  min="1"
                  step="1"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-gray-50"
                  placeholder="1"
                  readOnly
                />
                <p className="mt-1 text-xs text-gray-500">
                  Calculated automatically
                </p>
              </div>
            </div>

            <div className="bg-blue-50 border-2 border-blue-200 rounded-lg p-4">
              <label className="flex items-center justify-between cursor-pointer">
                <div className="flex items-center gap-3">
                  <div className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${fillSheet ? 'bg-blue-600' : 'bg-gray-300'}`}>
                    <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${fillSheet ? 'translate-x-6' : 'translate-x-1'}`} />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-gray-900">Fill Sheet Mode</p>
                    <p className="text-xs text-gray-600">Maximize transfers per sheet</p>
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={fillSheet}
                  onChange={(e) => setFillSheet(e.target.checked)}
                  className="sr-only"
                />
              </label>
              {fillSheet && (
                <p className="mt-2 text-xs text-blue-800">
                  The calculator will automatically determine the maximum number of logos that fit on a standard sheet.
                </p>
              )}
            </div>

            {error && (
              <div className="bg-red-50 border border-red-200 rounded-lg p-4 flex items-start gap-3">
                <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0" />
                <p className="text-sm text-red-800">{error}</p>
              </div>
            )}

            {success && (
              <div className="bg-green-50 border border-green-200 rounded-lg p-4 flex items-start gap-3">
                <CheckCircle className="w-5 h-5 text-green-600 flex-shrink-0" />
                <p className="text-sm text-green-800">{success}</p>
              </div>
            )}
          </div>

          <div className="space-y-6">
            {calculation && (
              <>
                <div className="bg-gradient-to-br from-blue-50 to-indigo-50 border border-blue-200 rounded-lg p-6">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-lg font-semibold text-gray-900">
                      Calculation Results
                    </h3>
                    {fillSheet && (
                      <span className="px-3 py-1 bg-blue-600 text-white text-xs font-semibold rounded-full">
                        Fill Sheet Active
                      </span>
                    )}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                    <div className="bg-white rounded-lg p-3 sm:p-4">
                      <p className="text-xs sm:text-sm text-gray-600 truncate">Logos per Row</p>
                      <p className="text-xl sm:text-2xl font-bold text-gray-900">
                        {calculation.transfersPerRow}
                      </p>
                      <p className="text-xs text-gray-500 mt-1">
                        Across 560mm width
                      </p>
                    </div>
                    <div className="bg-white rounded-lg p-3 sm:p-4">
                      <p className="text-xs sm:text-sm text-gray-600 truncate">Total Logos on Sheet</p>
                      <p className="text-xl sm:text-2xl font-bold text-gray-900">
                        {calculation.transfersPerSheet}
                      </p>
                      <p className="text-xs text-gray-500 mt-1">
                        {calculation.transfersPerRow} × {calculation.transfersPerColumn}
                      </p>
                    </div>
                    <div className="bg-white rounded-lg p-3 sm:p-4">
                      <p className="text-xs sm:text-sm text-gray-600 truncate">Sheet Height</p>
                      <p className="text-xl sm:text-2xl font-bold text-gray-900">
                        {Math.round(calculation.actualSheetHeight)}mm
                      </p>
                      <p className="text-xs text-gray-500 mt-1">
                        {calculation.actualSheetHeight > 1000 ? 'Extended' : 'Standard'}
                      </p>
                    </div>
                    <div className="bg-white rounded-lg p-3 sm:p-4">
                      <p className="text-xs sm:text-sm text-gray-600 truncate">Sheets Needed</p>
                      <p className="text-xl sm:text-2xl font-bold text-blue-600">
                        {numberOfSheets}
                      </p>
                      <p className="text-xs text-gray-500 mt-1">
                        for {numberOfLogos} logo{parseInt(numberOfLogos) !== 1 ? 's' : ''}
                      </p>
                    </div>
                    <div className="bg-white rounded-lg p-3 sm:p-4">
                      <p className="text-xs sm:text-sm text-gray-600 truncate">Material Used</p>
                      <p className="text-xl sm:text-2xl font-bold text-blue-600">
                        {Math.round(calculation.materialUsedMm)}mm
                      </p>
                      <p className="text-xs text-gray-500 mt-1">
                        {calculation.materialUsedMm > 1000 ? 'Extended length' : 'Standard sheet'}
                      </p>
                    </div>
                    <div className="bg-white rounded-lg p-3 sm:p-4">
                      <p className="text-xs sm:text-sm text-gray-600 truncate">Total Cost</p>
                      <p className="text-xl sm:text-2xl font-bold text-green-600">
                        {formatCurrency(calculation.totalCost)}
                      </p>
                      <p className="text-xs text-gray-500 mt-1">
                        {formatCurrency(calculation.costPerTransfer)}/logo
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 p-3 sm:p-4 bg-blue-50 border border-blue-200 rounded-lg">
                    <p className="text-xs sm:text-sm font-semibold text-blue-900 mb-2">
                      Pricing Breakdown:
                    </p>
                    <div className="space-y-2 text-xs text-blue-800">
                      <div className="flex justify-between items-start gap-2">
                        <span className="flex-shrink min-w-0">Material used:</span>
                        <span className="font-medium whitespace-nowrap">{Math.round(calculation.materialUsedMm)}mm</span>
                      </div>
                      <div className="flex justify-between items-start gap-2">
                        <span className="flex-shrink min-w-0">Rate per mm:</span>
                        <span className="font-medium whitespace-nowrap">{formatCurrency(calculation.costPerMm)}/mm</span>
                      </div>
                      <div className="flex justify-between items-center gap-2 pt-2 border-t border-blue-300 font-semibold">
                        <span>Total Cost:</span>
                        <span className="whitespace-nowrap">{formatCurrency(calculation.totalCost)}</span>
                      </div>
                      <div className="flex justify-between items-start gap-2 text-xs">
                        <span className="flex-shrink min-w-0">Cost per logo:</span>
                        <span className="font-medium whitespace-nowrap">{formatCurrency(calculation.costPerTransfer)}</span>
                      </div>
                    </div>
                  </div>

                  <div className="mt-4 pt-4 border-t border-blue-200">
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-600">Sheet Efficiency:</span>
                      <span className="font-semibold text-gray-900">
                        {calculation.efficiency.toFixed(1)}%
                      </span>
                    </div>
                    <div className="w-full bg-gray-200 rounded-full h-2 mt-2">
                      <div
                        className="bg-blue-600 h-2 rounded-full transition-all"
                        style={{ width: `${Math.min(100, calculation.efficiency)}%` }}
                      />
                    </div>
                  </div>
                </div>

                <div className="space-y-3">
                  <button
                    onClick={() => setShowSaveDialog(true)}
                    disabled={saving || !calculation}
                    className="w-full px-4 py-3 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors"
                  >
                    Save Calculation
                  </button>

                  <button
                    onClick={handleAssignToOrder}
                    disabled={saving || !calculation || !sheetName.trim()}
                    className="w-full px-4 py-3 bg-green-600 text-white rounded-lg font-medium hover:bg-green-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors"
                  >
                    {saving ? 'Preparing Order...' : 'Assign to Order'}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>

        {calculation && (
          <div className="mt-6 pt-6 border-t border-gray-200">
            <SheetLayoutPreview
              calculation={calculation}
              artworkImage={uploadedFile?.preview || null}
              isAdmin={false}
              rotation={rotation}
            />
          </div>
        )}
      </div>

      {/* Save Dialog */}
      {showSaveDialog && (
        <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg p-6 max-w-md w-full">
            <h3 className="text-lg font-bold mb-4">Save Calculation</h3>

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
                  onKeyPress={(e) => e.key === 'Enter' && !e.shiftKey && saveCalculationWithName()}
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

            {saving && (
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
                onClick={saveCalculationWithName}
                disabled={!saveName.trim() || saving}
                className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors"
              >
                {saving ? (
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
                }}
                disabled={saving}
                className="flex-1 px-4 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 disabled:bg-gray-100 disabled:cursor-not-allowed transition-colors"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Load Dialog */}
      {showLoadDialog && (
        <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg p-6 max-w-2xl w-full max-h-[80vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold">Saved Calculations</h3>
              <button onClick={() => setShowLoadDialog(false)} className="p-1 hover:bg-gray-100 rounded">
                <X className="w-5 h-5" />
              </button>
            </div>
            {savedCalculations.length === 0 ? (
              <p className="text-gray-600 text-center py-8">No saved calculations yet</p>
            ) : (
              <div className="space-y-4">
                {savedCalculations.filter(s => !s.is_draft).length > 0 && (
                  <div>
                    <h4 className="text-sm font-semibold text-gray-700 mb-2 px-2">Named Saves</h4>
                    <div className="space-y-2">
                      {savedCalculations.filter(s => !s.is_draft).map((saved) => (
                        <div key={saved.id} className="flex items-center gap-4 p-4 border border-gray-200 rounded-lg hover:bg-gray-50">
                          {saved.artwork_url ? (
                            <img
                              src={saved.artwork_url}
                              alt={saved.name}
                              className="w-16 h-16 object-contain border border-gray-300 rounded bg-white flex-shrink-0"
                            />
                          ) : (
                            <div className="w-16 h-16 flex items-center justify-center border border-gray-300 rounded bg-gray-100 flex-shrink-0">
                              <ImageIcon className="w-8 h-8 text-gray-400" />
                            </div>
                          )}
                          <div className="flex-1 min-w-0">
                            <h4 className="font-medium text-gray-900">{saved.name}</h4>
                            <p className="text-sm text-gray-600">
                              {saved.final_width}mm × {saved.final_height}mm | {saved.number_of_logos} logos
                            </p>
                            <p className="text-xs text-gray-500">
                              {new Date(saved.created_at).toLocaleDateString()}
                            </p>
                          </div>
                          <div className="flex gap-2 flex-shrink-0">
                            <button
                              onClick={() => addSavedCalculationToOrder(saved)}
                              className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 text-white rounded hover:bg-blue-700 text-sm"
                              title="Add to Order"
                            >
                              <ShoppingCart className="w-4 h-4" />
                              Add to Order
                            </button>
                            <button
                              onClick={() => loadSavedCalculation(saved)}
                              className="px-3 py-1.5 bg-green-600 text-white rounded hover:bg-green-700 text-sm"
                              title="Load to Calculator"
                            >
                              Load
                            </button>
                            <button
                              onClick={() => deleteSavedCalculation(saved.id)}
                              className="p-1.5 text-red-600 hover:bg-red-50 rounded"
                              title="Delete"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {savedCalculations.filter(s => s.is_draft).length > 0 && (
                  <div>
                    <h4 className="text-sm font-semibold text-gray-700 mb-2 px-2 flex items-center gap-2">
                      <span>Auto-Saved Drafts</span>
                      <span className="text-xs font-normal text-gray-500">(Auto-deleted after 7 days)</span>
                    </h4>
                    <div className="space-y-2">
                      {savedCalculations.filter(s => s.is_draft).map((saved) => (
                        <div key={saved.id} className="flex items-center gap-4 p-4 border border-blue-200 bg-blue-50 rounded-lg hover:bg-blue-100">
                          {saved.artwork_url ? (
                            <img
                              src={saved.artwork_url}
                              alt={saved.name}
                              className="w-16 h-16 object-contain border border-gray-300 rounded bg-white flex-shrink-0"
                            />
                          ) : (
                            <div className="w-16 h-16 flex items-center justify-center border border-gray-300 rounded bg-gray-100 flex-shrink-0">
                              <ImageIcon className="w-8 h-8 text-gray-400" />
                            </div>
                          )}
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2">
                              <h4 className="font-medium text-gray-900">{saved.name}</h4>
                              <span className="px-2 py-0.5 bg-blue-600 text-white text-xs rounded-full">Draft</span>
                            </div>
                            <p className="text-sm text-gray-600">
                              {saved.final_width}mm × {saved.final_height}mm | {saved.number_of_logos} logos
                            </p>
                            <p className="text-xs text-gray-500">
                              Auto-saved: {saved.last_auto_saved_at ? new Date(saved.last_auto_saved_at).toLocaleString() : new Date(saved.created_at).toLocaleString()}
                            </p>
                          </div>
                          <div className="flex gap-2 flex-shrink-0">
                            <button
                              onClick={() => loadSavedCalculation(saved)}
                              className="px-3 py-1.5 bg-green-600 text-white rounded hover:bg-green-700 text-sm"
                              title="Load to Calculator"
                            >
                              Load
                            </button>
                            <button
                              onClick={() => deleteSavedCalculation(saved.id)}
                              className="p-1.5 text-red-600 hover:bg-red-50 rounded"
                              title="Delete"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Draft Recovery Modal */}
      <DraftRecoveryModal
        isOpen={showDraftRecovery}
        draftTimestamp={draftData?.lastAutoSavedAt ? new Date(draftData.lastAutoSavedAt) : null}
        onRestore={handleRestoreDraft}
        onDiscard={handleDiscardDraft}
        onClose={() => setShowDraftRecovery(false)}
      />

      {/* Load from My Files Modal */}
      <LoadFromMyFilesModal
        isOpen={showLoadFromMyFiles}
        onClose={() => setShowLoadFromMyFiles(false)}
        onFileSelect={handleLoadFromMyFiles}
      />
    </div>
  );
};

export default TransferCalculator;
