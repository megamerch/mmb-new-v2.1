import { useEffect, useRef, useState, useCallback } from 'react';
import { useDebounce } from 'use-debounce';
import { supabase } from '../lib/supabase';

export interface QRCodeDraftData {
  name: string;
  targetUrl: string;
  qrType: string;
  description: string;
  fgColor: string;
  bgColor: string;
  size: number;
  errorCorrection: string;
  includeMargin: boolean;
  tags: string[];
  enableTracking: boolean;
  lastAutoSavedAt?: string | null;
}

interface AutoSaveOptions {
  userId: string | undefined;
  enabled: boolean;
  debounceMs?: number;
}

interface UseQRCodeAutoSaveReturn {
  isSaving: boolean;
  lastSaved: Date | null;
  saveNow: () => Promise<void>;
  sessionId: string;
  loadDraft: () => Promise<QRCodeDraftData | null>;
  clearDraft: () => Promise<void>;
  hasDraft: boolean;
}

function generateSessionId(): string {
  return `qr_${Date.now()}_${Math.random().toString(36).substring(2, 11)}`;
}

export function useQRCodeAutoSave(
  data: QRCodeDraftData,
  options: AutoSaveOptions
): UseQRCodeAutoSaveReturn {
  const { userId, enabled, debounceMs = 2000 } = options;
  const [isSaving, setIsSaving] = useState(false);
  const [lastSaved, setLastSaved] = useState<Date | null>(null);
  const [hasDraft, setHasDraft] = useState(false);
  const sessionIdRef = useRef<string>(generateSessionId());
  const lastSavedDataRef = useRef<string>('');
  const savedDraftIdRef = useRef<string | null>(null);

  const [debouncedData] = useDebounce(data, debounceMs);

  const performAutoSave = useCallback(async (forceNew: boolean = false) => {
    if (!userId || !enabled) {
      return;
    }

    if (!data.targetUrl.trim() && !data.name.trim()) {
      return;
    }

    const currentDataHash = JSON.stringify({
      name: data.name,
      targetUrl: data.targetUrl,
      qrType: data.qrType,
      description: data.description,
      fgColor: data.fgColor,
      bgColor: data.bgColor,
      size: data.size,
      errorCorrection: data.errorCorrection,
      includeMargin: data.includeMargin,
      tags: data.tags,
      enableTracking: data.enableTracking,
    });

    if (currentDataHash === lastSavedDataRef.current && !forceNew) {
      return;
    }

    setIsSaving(true);

    try {
      const saveData = {
        user_id: userId,
        session_id: sessionIdRef.current,
        name: data.name.trim() || `Auto-saved ${new Date().toLocaleString()}`,
        target_url: data.targetUrl.trim(),
        qr_type: data.qrType,
        description: data.description.trim(),
        fg_color: data.fgColor,
        bg_color: data.bgColor,
        size: data.size,
        error_correction: data.errorCorrection,
        include_margin: data.includeMargin,
        tags: data.tags,
        enable_tracking: data.enableTracking,
        is_draft: true,
        last_auto_saved_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };

      if (savedDraftIdRef.current && !forceNew) {
        const { error } = await supabase
          .from('qr_code_drafts')
          .update(saveData)
          .eq('id', savedDraftIdRef.current)
          .eq('user_id', userId);

        if (error) {
          console.error('QR Draft auto-save update failed:', error);
          savedDraftIdRef.current = null;
          return;
        }
      } else {
        const { data: insertedData, error } = await supabase
          .from('qr_code_drafts')
          .insert(saveData)
          .select('id')
          .maybeSingle();

        if (error) {
          console.error('QR Draft auto-save insert failed:', error);
          return;
        }

        if (insertedData) {
          savedDraftIdRef.current = insertedData.id;
        }
      }

      lastSavedDataRef.current = currentDataHash;
      setLastSaved(new Date());
      setHasDraft(true);
    } catch (error) {
      console.error('QR Draft auto-save error:', error);
    } finally {
      setIsSaving(false);
    }
  }, [userId, enabled, data]);

  useEffect(() => {
    if (enabled && (debouncedData.targetUrl.trim() || debouncedData.name.trim())) {
      performAutoSave();
    }
  }, [debouncedData, enabled, performAutoSave]);

  const saveNow = useCallback(async () => {
    await performAutoSave(false);
  }, [performAutoSave]);

  const loadDraft = useCallback(async (): Promise<QRCodeDraftData | null> => {
    if (!userId) return null;

    try {
      const { data: drafts, error } = await supabase
        .from('qr_code_drafts')
        .select('*')
        .eq('user_id', userId)
        .eq('is_draft', true)
        .order('last_auto_saved_at', { ascending: false })
        .limit(1);

      if (error) {
        console.error('Failed to load QR draft:', error);
        return null;
      }

      if (!drafts || drafts.length === 0) {
        return null;
      }

      const draft = drafts[0];

      if (!draft.target_url) {
        return null;
      }

      savedDraftIdRef.current = draft.id;
      sessionIdRef.current = draft.session_id || generateSessionId();
      setHasDraft(true);

      return {
        name: draft.name || '',
        targetUrl: draft.target_url || '',
        qrType: draft.qr_type || 'url',
        description: draft.description || '',
        fgColor: draft.fg_color || '#000000',
        bgColor: draft.bg_color || '#FFFFFF',
        size: draft.size || 256,
        errorCorrection: draft.error_correction || 'M',
        includeMargin: draft.include_margin ?? true,
        tags: draft.tags || [],
        enableTracking: draft.enable_tracking ?? true,
        lastAutoSavedAt: draft.last_auto_saved_at || draft.created_at,
      };
    } catch (error) {
      console.error('Exception while loading QR draft:', error);
      return null;
    }
  }, [userId]);

  const clearDraft = useCallback(async () => {
    if (!userId) return;

    try {
      if (savedDraftIdRef.current) {
        await supabase
          .from('qr_code_drafts')
          .delete()
          .eq('id', savedDraftIdRef.current)
          .eq('user_id', userId);
      }

      savedDraftIdRef.current = null;
      sessionIdRef.current = generateSessionId();
      lastSavedDataRef.current = '';
      setHasDraft(false);
      setLastSaved(null);
    } catch (error) {
      console.error('Error clearing QR draft:', error);
    }
  }, [userId]);

  return {
    isSaving,
    lastSaved,
    saveNow,
    sessionId: sessionIdRef.current,
    loadDraft,
    clearDraft,
    hasDraft,
  };
}
