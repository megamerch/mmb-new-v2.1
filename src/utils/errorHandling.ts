import { PostgrestError } from '@supabase/supabase-js';

export interface ErrorResult {
  message: string;
  code?: string;
  details?: string;
}

export function handleSupabaseError(error: PostgrestError | Error | unknown): ErrorResult {
  if (!error) {
    return { message: 'An unknown error occurred' };
  }

  if (error && typeof error === 'object' && 'message' in error) {
    const postgrestError = error as PostgrestError;

    if (postgrestError.code === 'PGRST116') {
      return {
        message: 'The requested resource was not found',
        code: postgrestError.code,
        details: postgrestError.details,
      };
    }

    if (postgrestError.code === '42501') {
      return {
        message: 'You do not have permission to perform this action',
        code: postgrestError.code,
        details: postgrestError.details,
      };
    }

    if (postgrestError.code === '23505') {
      return {
        message: 'This item already exists',
        code: postgrestError.code,
        details: postgrestError.details,
      };
    }

    if (postgrestError.code === '23503') {
      return {
        message: 'Cannot delete this item because it is referenced by other data',
        code: postgrestError.code,
        details: postgrestError.details,
      };
    }

    if (postgrestError.code === 'PGRST301') {
      return {
        message: 'Connection to database failed. Please check your internet connection',
        code: postgrestError.code,
      };
    }

    return {
      message: postgrestError.message || 'An error occurred',
      code: postgrestError.code,
      details: postgrestError.details,
    };
  }

  if (error instanceof Error) {
    return {
      message: error.message,
    };
  }

  return {
    message: 'An unexpected error occurred',
  };
}

export async function withRetry<T>(
  fn: () => Promise<T>,
  options: {
    maxRetries?: number;
    delayMs?: number;
    backoff?: boolean;
    onRetry?: (attempt: number, error: Error) => void;
  } = {}
): Promise<T> {
  const {
    maxRetries = 3,
    delayMs = 1000,
    backoff = true,
    onRetry,
  } = options;

  let lastError: Error;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));

      if (attempt < maxRetries) {
        const delay = backoff ? delayMs * Math.pow(2, attempt) : delayMs;

        if (onRetry) {
          onRetry(attempt + 1, lastError);
        }

        await new Promise(resolve => setTimeout(resolve, delay));
      }
    }
  }

  throw lastError!;
}

export function createAbortController(timeoutMs: number = 30000): AbortController {
  const controller = new AbortController();

  const timeout = setTimeout(() => {
    controller.abort();
  }, timeoutMs);

  const originalAbort = controller.abort.bind(controller);
  controller.abort = () => {
    clearTimeout(timeout);
    originalAbort();
  };

  return controller;
}

export class AsyncOperationManager {
  private operations = new Set<AbortController>();

  createOperation(timeoutMs?: number): AbortController {
    const controller = createAbortController(timeoutMs);
    this.operations.add(controller);
    return controller;
  }

  cancelAll(): void {
    this.operations.forEach(controller => {
      try {
        controller.abort();
      } catch (error) {
        console.warn('Error aborting operation:', error);
      }
    });
    this.operations.clear();
  }

  remove(controller: AbortController): void {
    this.operations.delete(controller);
  }
}

export function useAsyncOperationCleanup(
  callback: () => void,
  deps: React.DependencyList = []
): void {
  React.useEffect(() => {
    return callback;
  }, deps);
}

export function safeJsonParse<T>(json: string, fallback: T): T {
  try {
    return JSON.parse(json);
  } catch {
    return fallback;
  }
}

export function validateRequired(value: any, fieldName: string): void {
  if (value === null || value === undefined || value === '') {
    throw new Error(`${fieldName} is required`);
  }
}

export function isNetworkError(error: unknown): boolean {
  if (error instanceof Error) {
    return (
      error.message.includes('network') ||
      error.message.includes('fetch') ||
      error.message.includes('connection') ||
      error.message.includes('timeout') ||
      error.name === 'NetworkError' ||
      error.name === 'AbortError'
    );
  }
  return false;
}

export function logError(context: string, error: unknown, metadata?: Record<string, any>): void {
  const errorInfo = handleSupabaseError(error);

  console.error(`[${context}]`, {
    message: errorInfo.message,
    code: errorInfo.code,
    details: errorInfo.details,
    metadata,
    timestamp: new Date().toISOString(),
  });
}

import React from 'react';
