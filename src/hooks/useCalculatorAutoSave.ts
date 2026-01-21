import { useEffect, useRef, useState, useCallback } from 'react';
import { useDebounce } from 'use-debounce';
import { supabase } from '../lib/supabase';
import type { CalculationResult } from '../utils/transferCalculator';

interface AutoSaveData {
  finalWidth: string;
  finalHeight: string;
  numberOfLogos: string;
  spacingHorizontal: string;
  spacingVertical: string;
  rotation: 0 | 90;
  calculation: CalculationResult | null;
  sheetName: string;
  fillSheet: boolean;
  lastAutoSavedAt?: string | null;
}

interface AutoSaveOptions {
  userId: string | undefined;
  enabled: boolean;
  debounceMs?: number;
}

interface UseCalculatorAutoSaveReturn {
  isSaving: boolean;
  lastSaved: Date | null;
  saveNow: () => Promise<void>;
  sessionId: string;
  loadDraft: () => Promise<AutoSaveData | null>;
  clearDraft: () => Promise<void>;
}

export function useCalculatorAutoSave(
  data: AutoSaveData,
  options: AutoSaveOptions
): UseCalculatorAutoSaveReturn {
  const { userId, enabled, debounceMs = 3000 } = options;
  const [isSaving, setIsSaving] = useState(false);
  const [lastSaved, setLastSaved] = useState<Date | null>(null);
  const sessionIdRef = useRef<string>(generateSessionId());
  const lastSavedDataRef = useRef<string>('');
  const savedCalculationIdRef = useRef<string | null>(null);

  const [debouncedData] = useDebounce(data, debounceMs);

  const uploadArtworkIfNeeded = useCallback(async (
    artworkFile: File | null
  ): Promise<{ path: string | null; size: number | null; type: string | null }> => {
    if (!artworkFile || !userId) {
      return { path: null, size: null, type: null };
    }

    try {
      const fileExt = artworkFile.name.split('.').pop();
      const fileName = `calculator-${sessionIdRef.current}-${Date.now()}.${fileExt}`;
      const filePath = `${userId}/calculator-drafts/${fileName}`;

      const { error: uploadError } = await supabase.storage
        .from('user-files')
        .upload(filePath, artworkFile, {
          upsert: true,
          contentType: artworkFile.type,
        });

      if (uploadError) {
        console.error('Failed to upload artwork:', uploadError);
        return { path: null, size: null, type: null };
      }

      return {
        path: filePath,
        size: artworkFile.size,
        type: artworkFile.type,
      };
    } catch (error) {
      console.error('Error uploading artwork:', error);
      return { path: null, size: null, type: null };
    }
  }, [userId]);

  const performAutoSave = useCallback(async (forceNew: boolean = false) => {
    if (!userId || !enabled || !data.calculation) {
      return;
    }

    const currentDataHash = JSON.stringify({
      finalWidth: data.finalWidth,
      finalHeight: data.finalHeight,
      numberOfLogos: data.numberOfLogos,
      spacingHorizontal: data.spacingHorizontal,
      spacingVertical: data.spacingVertical,
      rotation: data.rotation,
      fillSheet: data.fillSheet,
      sheetName: data.sheetName,
    });

    if (currentDataHash === lastSavedDataRef.current && !forceNew) {
      return;
    }

    const finalWidth = parseFloat(data.finalWidth);
    const finalHeight = parseFloat(data.finalHeight);
    const numberOfLogos = parseInt(data.numberOfLogos);
    const spacingH = parseFloat(data.spacingHorizontal);
    const spacingV = parseFloat(data.spacingVertical);

    if (isNaN(finalWidth) || isNaN(finalHeight) || isNaN(numberOfLogos)) {
      console.warn('Invalid data for auto-save, skipping:', {
        finalWidth: data.finalWidth,
        finalHeight: data.finalHeight,
        numberOfLogos: data.numberOfLogos,
      });
      return;
    }

    if (finalWidth <= 0 || finalHeight <= 0 || numberOfLogos <= 0) {
      console.warn('Invalid dimensions or quantity for auto-save, skipping');
      return;
    }

    setIsSaving(true);

    try {
      const saveData = {
        user_id: userId,
        name: data.sheetName.trim() || `Auto-saved ${new Date().toLocaleString()}`,
        final_width: finalWidth,
        final_height: finalHeight,
        number_of_logos: numberOfLogos,
        spacing_horizontal: isNaN(spacingH) ? 8 : spacingH,
        spacing_vertical: isNaN(spacingV) ? 8 : spacingV,
        rotation: data.rotation,
        calculation_result: data.calculation,
        is_draft: true,
        last_auto_saved_at: new Date().toISOString(),
        session_id: sessionIdRef.current,
      };

      if (savedCalculationIdRef.current && !forceNew) {
        const { error } = await supabase
          .from('saved_calculations')
          .update(saveData)
          .eq('id', savedCalculationIdRef.current)
          .eq('user_id', userId);

        if (error) {
          console.error('Auto-save update failed:', {
            message: error.message,
            details: error.details,
            hint: error.hint,
            code: error.code,
            fullError: error
          });
          savedCalculationIdRef.current = null;
          return;
        }
      } else {
        const { data: insertedData, error } = await supabase
          .from('saved_calculations')
          .insert(saveData)
          .select('id')
          .single();

        if (error) {
          console.error('Auto-save insert failed:', {
            message: error.message,
            details: error.details,
            hint: error.hint,
            code: error.code,
            fullError: error
          });
          return;
        }

        if (insertedData) {
          savedCalculationIdRef.current = insertedData.id;
        }
      }

      lastSavedDataRef.current = currentDataHash;
      setLastSaved(new Date());
    } catch (error) {
      console.error('Auto-save error:', error);
    } finally {
      setIsSaving(false);
    }
  }, [userId, enabled, data]);

  useEffect(() => {
    if (enabled && debouncedData.calculation) {
      performAutoSave();
    }
  }, [debouncedData, enabled, performAutoSave]);

  const saveNow = useCallback(async () => {
    await performAutoSave(false);
  }, [performAutoSave]);

  const loadDraft = useCallback(async (): Promise<AutoSaveData | null> => {
    if (!userId) return null;

    try {
      const { data: drafts, error } = await supabase
        .from('saved_calculations')
        .select('*')
        .eq('user_id', userId)
        .eq('is_draft', true)
        .order('last_auto_saved_at', { ascending: false })
        .limit(1);

      if (error) {
        console.error('Failed to load draft - Database error:', {
          message: error.message,
          code: error.code,
          details: error.details,
        });
        return null;
      }

      if (!drafts || drafts.length === 0) {
        console.log('No drafts found for user');
        return null;
      }

      const draft = drafts[0];

      if (!draft || typeof draft !== 'object') {
        console.error('Invalid draft data structure:', draft);
        return null;
      }

      if (!draft.final_width || !draft.final_height || !draft.number_of_logos) {
        console.error('Draft missing required fields:', {
          hasWidth: !!draft.final_width,
          hasHeight: !!draft.final_height,
          hasLogos: !!draft.number_of_logos,
        });
        return null;
      }

      if (!draft.calculation_result) {
        console.warn('Draft has no calculation result, skipping');
        return null;
      }

      savedCalculationIdRef.current = draft.id;
      sessionIdRef.current = draft.session_id || generateSessionId();

      return {
        finalWidth: String(draft.final_width || '80'),
        finalHeight: String(draft.final_height || '100'),
        numberOfLogos: String(draft.number_of_logos || '50'),
        spacingHorizontal: String(draft.spacing_horizontal || '8'),
        spacingVertical: String(draft.spacing_vertical || '8'),
        rotation: (draft.rotation === 90 ? 90 : 0) as 0 | 90,
        calculation: draft.calculation_result,
        sheetName: draft.name && draft.name.startsWith('Auto-saved') ? '' : (draft.name || ''),
        fillSheet: false,
        lastAutoSavedAt: draft.last_auto_saved_at || draft.created_at,
      };
    } catch (error) {
      console.error('Exception while loading draft:', {
        error: error instanceof Error ? error.message : String(error),
        stack: error instanceof Error ? error.stack : undefined,
        userId,
      });
      return null;
    }
  }, [userId]);

  const clearDraft = useCallback(async () => {
    if (!userId || !savedCalculationIdRef.current) return;

    try {
      await supabase
        .from('saved_calculations')
        .delete()
        .eq('id', savedCalculationIdRef.current)
        .eq('user_id', userId);

      savedCalculationIdRef.current = null;
      sessionIdRef.current = generateSessionId();
      lastSavedDataRef.current = '';
    } catch (error) {
      console.error('Error clearing draft:', error);
    }
  }, [userId]);

  return {
    isSaving,
    lastSaved,
    saveNow,
    sessionId: sessionIdRef.current,
    loadDraft,
    clearDraft,
  };
}

function generateSessionId(): string {
  return `calc_${Date.now()}_${Math.random().toString(36).substring(2, 11)}`;
}
