import { useEffect, useRef, useCallback, useState } from 'react';
import { handleSupabaseError, logError } from '../utils/errorHandling';

interface UseSafeAsyncOptions {
  onError?: (error: string) => void;
  retryCount?: number;
  retryDelay?: number;
}

export function useSafeAsync<T extends (...args: any[]) => Promise<any>>(
  asyncFunction: T,
  options: UseSafeAsyncOptions = {}
): [T, boolean, string | null] {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const safeAsyncFunction = useCallback(
    async (...args: Parameters<T>) => {
      if (!isMountedRef.current) return;

      setLoading(true);
      setError(null);

      let attempt = 0;
      const maxAttempts = (options.retryCount || 0) + 1;

      while (attempt < maxAttempts) {
        try {
          const result = await asyncFunction(...args);

          if (isMountedRef.current) {
            setLoading(false);
          }

          return result;
        } catch (err) {
          attempt++;

          if (attempt >= maxAttempts) {
            const errorResult = handleSupabaseError(err);
            const errorMessage = errorResult.message;

            logError('useSafeAsync', err, {
              function: asyncFunction.name,
              attempt,
              args,
            });

            if (isMountedRef.current) {
              setError(errorMessage);
              setLoading(false);

              if (options.onError) {
                options.onError(errorMessage);
              }
            }

            throw err;
          }

          if (options.retryDelay) {
            await new Promise(resolve => setTimeout(resolve, options.retryDelay));
          }
        }
      }
    },
    [asyncFunction, options]
  ) as T;

  return [safeAsyncFunction, loading, error];
}

export function useAsyncOperations() {
  const operationsRef = useRef<Set<Promise<any>>>(new Set());
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;

    return () => {
      isMountedRef.current = false;
      operationsRef.current.clear();
    };
  }, []);

  const executeAsync = useCallback(async <T,>(
    operation: () => Promise<T>,
    options: {
      onSuccess?: (result: T) => void;
      onError?: (error: string) => void;
      finally?: () => void;
    } = {}
  ): Promise<T | undefined> => {
    const promise = operation();
    operationsRef.current.add(promise);

    try {
      const result = await promise;

      if (isMountedRef.current && options.onSuccess) {
        options.onSuccess(result);
      }

      return result;
    } catch (error) {
      const errorResult = handleSupabaseError(error);

      if (isMountedRef.current && options.onError) {
        options.onError(errorResult.message);
      }

      logError('useAsyncOperations', error);
      throw error;
    } finally {
      operationsRef.current.delete(promise);

      if (isMountedRef.current && options.finally) {
        options.finally();
      }
    }
  }, []);

  return { executeAsync };
}
