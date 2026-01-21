import { useEffect, useRef, useCallback } from 'react';

export interface OrderFormData {
  orderItems: any[];
  deliveryAddress: any;
  billingAddress: any;
  deliveryOption: string;
  companyName: string;
  customerName: string;
  notes?: string;
  lastSaved?: string;
  orderId?: string;
  orderNumber?: string;
  userId?: string;
}

const ORDER_FORM_STORAGE_KEY = 'dtf_order_form_draft';
const AUTO_SAVE_INTERVAL = 2000; // 2 seconds

export class OrderAutoSave {
  private static instance: OrderAutoSave;
  private saveTimer: NodeJS.Timeout | null = null;
  private lastSaveData: string = '';

  static getInstance(): OrderAutoSave {
    if (!OrderAutoSave.instance) {
      OrderAutoSave.instance = new OrderAutoSave();
    }
    return OrderAutoSave.instance;
  }

  // Save order data to localStorage
  saveOrderData(data: OrderFormData): void {
    try {
      const dataWithTimestamp = {
        ...data,
        lastSaved: new Date().toISOString(),
      };
      
      const serializedData = JSON.stringify(dataWithTimestamp);
      
      // Only save if data has actually changed
      if (serializedData !== this.lastSaveData) {
        localStorage.setItem(ORDER_FORM_STORAGE_KEY, serializedData);
        this.lastSaveData = serializedData;
        console.log('💾 Order data auto-saved to localStorage');
      }
    } catch (error) {
      console.error('❌ Failed to save order data:', error);
    }
  }

  loadOrderData(currentUserId?: string): OrderFormData | null {
    try {
      const savedData = localStorage.getItem(ORDER_FORM_STORAGE_KEY);
      if (!savedData) return null;

      const parsedData = JSON.parse(savedData);

      if (currentUserId && parsedData.userId && parsedData.userId !== currentUserId) {
        console.log('🚫 Clearing order data from different user');
        this.clearOrderData();
        return null;
      }

      if (parsedData.lastSaved) {
        const lastSaved = new Date(parsedData.lastSaved);
        const now = new Date();
        const hoursDiff = (now.getTime() - lastSaved.getTime()) / (1000 * 60 * 60);

        if (hoursDiff > 24) {
          console.log('🗑️ Clearing old order data (>24 hours)');
          this.clearOrderData();
          return null;
        }
      }

      console.log('📂 Loaded order data from localStorage');
      return parsedData;
    } catch (error) {
      console.error('❌ Failed to load order data:', error);
      return null;
    }
  }

  // Clear saved order data
  clearOrderData(): void {
    try {
      localStorage.removeItem(ORDER_FORM_STORAGE_KEY);
      this.lastSaveData = '';
      console.log('🗑️ Cleared saved order data');
    } catch (error) {
      console.error('❌ Failed to clear order data:', error);
    }
  }

  // Debounced save function
  debouncedSave(data: OrderFormData): void {
    if (this.saveTimer) {
      clearTimeout(this.saveTimer);
    }

    this.saveTimer = setTimeout(() => {
      this.saveOrderData(data);
    }, AUTO_SAVE_INTERVAL);
  }

  hasUnsavedData(currentUserId?: string): boolean {
    const savedData = localStorage.getItem(ORDER_FORM_STORAGE_KEY);
    if (!savedData) return false;

    if (currentUserId) {
      try {
        const parsedData = JSON.parse(savedData);
        if (parsedData.userId && parsedData.userId !== currentUserId) {
          return false;
        }
      } catch {
        return false;
      }
    }

    return true;
  }

  // Get last saved timestamp
  getLastSavedTime(): Date | null {
    try {
      const savedData = localStorage.getItem(ORDER_FORM_STORAGE_KEY);
      if (!savedData) return null;

      const parsedData = JSON.parse(savedData);
      return parsedData.lastSaved ? new Date(parsedData.lastSaved) : null;
    } catch {
      return null;
    }
  }
}

export const useOrderAutoSave = () => {
  const autoSave = useRef(OrderAutoSave.getInstance());

  const saveOrderData = useCallback((data: OrderFormData) => {
    autoSave.current.debouncedSave(data);
  }, []);

  const loadOrderData = useCallback((userId?: string) => {
    return autoSave.current.loadOrderData(userId);
  }, []);

  const clearOrderData = useCallback(() => {
    autoSave.current.clearOrderData();
  }, []);

  const hasUnsavedData = useCallback((userId?: string) => {
    return autoSave.current.hasUnsavedData(userId);
  }, []);

  const getLastSavedTime = useCallback(() => {
    return autoSave.current.getLastSavedTime();
  }, []);

  return {
    saveOrderData,
    loadOrderData,
    clearOrderData,
    hasUnsavedData,
    getLastSavedTime,
  };
};

// Hook for preventing data loss on page unload
export const usePreventDataLoss = (hasUnsavedChanges: boolean) => {
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (hasUnsavedChanges) {
        e.preventDefault();
        e.returnValue = 'You have unsaved changes. Are you sure you want to leave?';
        return e.returnValue;
      }
    };

    const handlePopState = (e: PopStateEvent) => {
      if (hasUnsavedChanges) {
        const confirmLeave = window.confirm(
          'You have unsaved changes. Are you sure you want to leave this page?'
        );
        if (!confirmLeave) {
          // Push the current state back to prevent navigation
          window.history.pushState(null, '', window.location.href);
        }
      }
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    window.addEventListener('popstate', handlePopState);

    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
      window.removeEventListener('popstate', handlePopState);
    };
  }, [hasUnsavedChanges]);
};