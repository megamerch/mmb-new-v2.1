import { useEffect, useRef, useState, useCallback } from 'react';
import { useDebounce } from 'use-debounce';
import { supabase } from '../lib/supabase';
import type { SheetLayout } from '../utils/gangSheetOptimizer';

interface GangSheetItemData {
  id: string;
  artworkFileName: string;
  artworkFileUrl: string;
  artworkStoragePath?: string;
  sourceFileName?: string;
  sourceFileUrl?: string;
  sourceStoragePath?: string;
  fileSize: number;
  sourceFileSize?: number;
  artworkWidth: number;
  artworkHeight: number;
  quantity: number;
  spacingTop: number;
  spacingRight: number;
  spacingBottom: number;
  spacingLeft: number;
  rotation: 0 | 90 | 180 | 270;
  locked: boolean;
  sortOrder: number;
}

interface AutoSaveData {
  name: string;
  sheetWidth: number;
  sheetHeight: number;
  items: GangSheetItemData[];
  layout: SheetLayout | null;
  companyName?: string;
  tags?: string[];
}

interface AutoSaveOptions {
  userId: string | undefined;
  enabled: boolean;
  debounceMs?: number;
}

interface UseGangSheetAutoSaveReturn {
  isSaving: boolean;
  lastSaved: Date | null;
  saveNow: () => Promise<void>;
  sessionId: string;
  loadDraft: () => Promise<AutoSaveData | null>;
  clearDraft: () => Promise<void>;
}

export function useGangSheetAutoSave(
  data: AutoSaveData,
  options: AutoSaveOptions
): UseGangSheetAutoSaveReturn {
  const { userId, enabled, debounceMs = 3000 } = options;
  const [isSaving, setIsSaving] = useState(false);
  const [lastSaved, setLastSaved] = useState<Date | null>(null);
  const sessionIdRef = useRef<string>(generateSessionId());
  const lastSavedDataRef = useRef<string>('');
  const savedGangSheetIdRef = useRef<string | null>(null);

  const [debouncedData] = useDebounce(data, debounceMs);

  const performAutoSave = useCallback(async (forceNew: boolean = false) => {
    if (!userId || !enabled || !data.layout || data.items.length === 0) {
      return;
    }

    const currentDataHash = JSON.stringify({
      name: data.name,
      sheetWidth: data.sheetWidth,
      sheetHeight: data.sheetHeight,
      itemsCount: data.items.length,
      layoutEfficiency: data.layout?.efficiency,
    });

    if (currentDataHash === lastSavedDataRef.current && !forceNew) {
      return;
    }

    setIsSaving(true);

    try {
      const saveData = {
        user_id: userId,
        name: data.name.trim() || `Auto-saved ${new Date().toLocaleString()}`,
        calculation_type: 'gang_sheet',
        final_width: data.sheetWidth,
        final_height: data.sheetHeight,
        number_of_logos: data.items.reduce((sum, item) => sum + item.quantity, 0),
        spacing_horizontal: 8,
        spacing_vertical: 8,
        rotation: 0,
        calculation_result: data.layout,
        gang_sheet_layout_data: data.layout,
        gang_sheet_width: data.sheetWidth,
        gang_sheet_height: data.sheetHeight,
        gang_sheet_total_items: data.items.reduce((sum, item) => sum + item.quantity, 0),
        gang_sheet_efficiency: data.layout.efficiency,
        is_draft: true,
        last_auto_saved_at: new Date().toISOString(),
        session_id: sessionIdRef.current,
        company_name: data.companyName,
        tags: data.tags || [],
      };

      let calculationId: string;

      if (savedGangSheetIdRef.current && !forceNew) {
        const { error } = await supabase
          .from('saved_calculations')
          .update(saveData)
          .eq('id', savedGangSheetIdRef.current)
          .eq('user_id', userId);

        if (error) {
          console.error('Auto-save update failed:', error);
          savedGangSheetIdRef.current = null;
          return;
        }
        calculationId = savedGangSheetIdRef.current;
      } else {
        const { data: insertedData, error } = await supabase
          .from('saved_calculations')
          .insert(saveData)
          .select('id')
          .single();

        if (error) {
          console.error('Auto-save insert failed:', error);
          return;
        }

        if (insertedData) {
          savedGangSheetIdRef.current = insertedData.id;
          calculationId = insertedData.id;
        } else {
          return;
        }
      }

      await supabase
        .from('gang_sheet_items')
        .delete()
        .eq('calculation_id', calculationId);

      const itemsToInsert = data.items.map((item, index) => ({
        calculation_id: calculationId,
        user_id: userId,
        artwork_file_name: item.artworkFileName,
        artwork_file_url: item.artworkFileUrl,
        artwork_storage_path: item.artworkStoragePath,
        source_file_name: item.sourceFileName,
        source_file_url: item.sourceFileUrl,
        source_storage_path: item.sourceStoragePath,
        file_size: item.fileSize,
        source_file_size: item.sourceFileSize || 0,
        artwork_width: item.artworkWidth,
        artwork_height: item.artworkHeight,
        quantity: item.quantity,
        spacing_top: item.spacingTop,
        spacing_right: item.spacingRight,
        spacing_bottom: item.spacingBottom,
        spacing_left: item.spacingLeft,
        rotation: item.rotation || 0,
        locked: item.locked || false,
        position_data: data.layout?.placedItems.filter(p => p.originalIndex === index) || [],
        sort_order: item.sortOrder,
      }));

      if (itemsToInsert.length > 0) {
        const { error: itemsError } = await supabase
          .from('gang_sheet_items')
          .insert(itemsToInsert);

        if (itemsError) {
          console.error('Failed to save gang sheet items:', itemsError);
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
    if (enabled && debouncedData.layout && debouncedData.items.length > 0) {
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
        .eq('calculation_type', 'gang_sheet')
        .eq('is_draft', true)
        .order('last_auto_saved_at', { ascending: false })
        .limit(1);

      if (error) {
        console.error('Failed to load draft:', error);
        return null;
      }

      if (!drafts || drafts.length === 0) {
        return null;
      }

      const draft = drafts[0];

      const { data: items, error: itemsError } = await supabase
        .from('gang_sheet_items')
        .select('*')
        .eq('calculation_id', draft.id)
        .order('sort_order', { ascending: true });

      if (itemsError) {
        console.error('Failed to load draft items:', itemsError);
        return null;
      }

      savedGangSheetIdRef.current = draft.id;
      sessionIdRef.current = draft.session_id || generateSessionId();

      const loadedItems: GangSheetItemData[] = (items || []).map(item => ({
        id: item.id,
        artworkFileName: item.artwork_file_name,
        artworkFileUrl: item.artwork_file_url,
        artworkStoragePath: item.artwork_storage_path,
        sourceFileName: item.source_file_name,
        sourceFileUrl: item.source_file_url,
        sourceStoragePath: item.source_storage_path,
        fileSize: item.file_size,
        sourceFileSize: item.source_file_size,
        artworkWidth: item.artwork_width,
        artworkHeight: item.artwork_height,
        quantity: item.quantity,
        spacingTop: item.spacing_top,
        spacingRight: item.spacing_right,
        spacingBottom: item.spacing_bottom,
        spacingLeft: item.spacing_left,
        rotation: (item.rotation || 0) as 0 | 90 | 180 | 270,
        locked: item.locked || false,
        sortOrder: item.sort_order,
      }));

      return {
        name: draft.name && draft.name.startsWith('Auto-saved') ? '' : (draft.name || ''),
        sheetWidth: draft.gang_sheet_width || draft.final_width,
        sheetHeight: draft.gang_sheet_height || draft.final_height,
        items: loadedItems,
        layout: draft.gang_sheet_layout_data || draft.calculation_result,
        companyName: draft.company_name,
        tags: draft.tags,
      };
    } catch (error) {
      console.error('Exception while loading draft:', error);
      return null;
    }
  }, [userId]);

  const clearDraft = useCallback(async () => {
    if (!userId || !savedGangSheetIdRef.current) return;

    try {
      await supabase
        .from('saved_calculations')
        .delete()
        .eq('id', savedGangSheetIdRef.current)
        .eq('user_id', userId);

      savedGangSheetIdRef.current = null;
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
  return `gangsheet_${Date.now()}_${Math.random().toString(36).substring(2, 11)}`;
}
