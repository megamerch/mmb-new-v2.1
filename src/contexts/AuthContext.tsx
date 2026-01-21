import React, { createContext, useContext, useEffect, useState } from 'react';
import { User, Session } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import { authService } from '../services/authService';

const clearAllUserData = () => {
  const localStorageKeysToRemove = [
    'dtf_order_form_draft',
    'pendingFilesForOrder',
  ];

  const keysToRemoveByPattern = [
    /^orderForm_draft_/,
  ];

  localStorageKeysToRemove.forEach(key => {
    if (localStorage.getItem(key)) {
      localStorage.removeItem(key);
    }
  });

  const allLocalStorageKeys = Object.keys(localStorage);
  allLocalStorageKeys.forEach(key => {
    keysToRemoveByPattern.forEach(pattern => {
      if (pattern.test(key)) {
        localStorage.removeItem(key);
      }
    });
  });

  const sessionStorageKeysToRemove = [
    'reorderData',
  ];

  sessionStorageKeysToRemove.forEach(key => {
    if (sessionStorage.getItem(key)) {
      sessionStorage.removeItem(key);
    }
  });
};

interface AuthContextType {
  user: User | null;
  session: Session | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string, companyName: string, customerName: string) => Promise<{ emailConfirmationRequired?: boolean }>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  profile: any;
  error: string | null;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    let authSubscription: { data: { subscription: { unsubscribe: () => void } } } | null = null;

    const getInitialSession = async () => {
      try {
        setError(null);

        const { data: { session }, error } = await supabase.auth.getSession();
        if (error) {
          if (mounted) {
            setSession(null);
            setUser(null);
            setProfile(null);
          }
          return;
        }

        if (mounted) {
          setSession(session);
          setUser(session?.user ?? null);
          if (session?.user) {
            await fetchProfile(session.user.id);
          }
        }
      } catch (error) {
        console.error('Error getting initial session:', error);
        if (mounted) {
          setSession(null);
          setUser(null);
          setProfile(null);
          setError('Failed to load session');
        }
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    };

    const setupAuth = async () => {
      try {
        await getInitialSession();

        authSubscription = supabase.auth.onAuthStateChange(
          async (event, session) => {
            if (!mounted) return;

            try {
              setError(null);
              setSession(session);
              setUser(session?.user ?? null);

              if (session?.user) {
                if (import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_ANON_KEY) {
                  await fetchProfile(session.user.id);
                } else {
                  setProfile(null);
                }
              } else {
                setProfile(null);
              }
            } catch (error) {
              if (mounted) {
                setProfile(null);
              }
            }
          }
        );
      } catch (error) {
        console.error('Error setting up auth:', error);
        if (mounted) {
          setError('Failed to initialize authentication');
          setLoading(false);
        }
      }
    };

    setupAuth();

    return () => {
      mounted = false;
      if (authSubscription?.data?.subscription?.unsubscribe) {
        try {
          authSubscription.data.subscription.unsubscribe();
        } catch (error) {
          console.error('Error unsubscribing from auth changes:', error);
        }
      }
    };
  }, []);

  const fetchProfile = async (userId: string) => {
    if (!userId) return;

    try {
      const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
      const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

      if (!supabaseUrl || !supabaseAnonKey ||
          supabaseUrl === 'your_supabase_url' ||
          supabaseAnonKey === 'your_supabase_anon_key') {
        setProfile(null);
        return;
      }

      const { data, error } = await supabase
        .from('profiles')
        .select('*, total_meters_ordered')
        .eq('id', userId)
        .maybeSingle();

      if (error) {
        throw error;
      }

      setProfile(data);
    } catch (error) {
      setProfile(null);
    }
  };

  const signIn = async (email: string, password: string) => {
    setError(null);

    try {
      const result = await authService.signIn({ email, password });

      if (result.session && result.user) {
        setSession(result.session);
        setUser(result.user);
        await fetchProfile(result.user.id);
      }
    } catch (error: any) {
      setError(error.message);
      throw error;
    }
  };

  const signUp = async (email: string, password: string, companyName: string, customerName: string) => {
    setError(null);
    clearAllUserData();

    try {
      const result = await authService.signUp({
        email,
        password,
        companyName,
        customerName,
      });

      if (result.session && result.user) {
        setSession(result.session);
        setUser(result.user);
        await fetchProfile(result.user.id);
      }

      return { emailConfirmationRequired: result.emailConfirmationRequired };
    } catch (error: any) {
      setError(error.message);
      throw error;
    }
  };

  const signOut = async () => {
    try {
      setError(null);
      clearAllUserData();

      const userId = user?.id;
      const email = user?.email;

      setSession(null);
      setUser(null);
      setProfile(null);

      await authService.signOut();
    } catch (error: any) {
      setError(error.message);
    }
  };

  const refreshProfile = async () => {
    if (user?.id) {
      await fetchProfile(user.id);
    }
  };

  const value = {
    user,
    session,
    loading,
    signIn,
    signUp,
    signOut,
    refreshProfile,
    profile,
    error,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
