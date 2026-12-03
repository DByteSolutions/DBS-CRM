'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { ThemePreference } from '@dream-byte/shared';
import { apiRequest } from '@/lib/apiClient';
import { useAuth } from './AuthContext';

export type ResolvedTheme = 'light' | 'dark';

interface ThemeContextValue {
  themePreference: ThemePreference;
  savedThemePreference: ThemePreference;
  resolvedTheme: ResolvedTheme;
  isSavingTheme: boolean;
  themeError: string | null;
  setThemePreference: (
    next: ThemePreference,
    options?: { persist?: boolean }
  ) => Promise<boolean>;
  clearThemeError: () => void;
}

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);

const ACTIVE_USER_KEY = 'dbs_active_theme_user';
const CACHE_PREFIX = 'dbs_theme_pref_';

function getSystemDark(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

function applyThemeToDocument(resolved: ResolvedTheme) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  if (resolved === 'dark') {
    root.classList.add('dark');
    root.setAttribute('data-theme', 'dark');
    root.style.colorScheme = 'dark';
  } else {
    root.classList.remove('dark');
    root.setAttribute('data-theme', 'light');
    root.style.colorScheme = 'light';
  }
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const { user, isAuthenticated } = useAuth();
  const [savedThemePreference, setSavedThemePreference] = useState<ThemePreference>('light');
  const [themePreference, setThemePreferenceState] = useState<ThemePreference>('light');
  const [systemIsDark, setSystemIsDark] = useState<boolean>(false);
  const [isSavingTheme, setIsSavingTheme] = useState<boolean>(false);
  const [themeError, setThemeError] = useState<string | null>(null);

  // Track OS color scheme
  useEffect(() => {
    setSystemIsDark(getSystemDark());
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (e: MediaQueryListEvent) => {
      setSystemIsDark(e.matches);
    };
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  // Sync from authenticated user's MongoDB preference (authoritative)
  useEffect(() => {
    if (!isAuthenticated || !user) {
      setSavedThemePreference('light');
      setThemePreferenceState('light');
      if (typeof window !== 'undefined') {
        try {
          window.localStorage.removeItem(ACTIVE_USER_KEY);
        } catch {
          // ignore storage errors
        }
      }
      return;
    }

    const authoritative: ThemePreference = user.themePreference ?? 'light';
    setSavedThemePreference(authoritative);
    setThemePreferenceState(authoritative);
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(ACTIVE_USER_KEY, user.id);
        window.localStorage.setItem(`${CACHE_PREFIX}${user.id}`, authoritative);
      } catch {
        // ignore storage errors
      }
    }
  }, [isAuthenticated, user?.id, user?.themePreference]);

  // Multi-tab sync for the same authenticated user
  useEffect(() => {
    if (!isAuthenticated || !user || typeof window === 'undefined') return;
    const key = `${CACHE_PREFIX}${user.id}`;
    const onStorage = (e: StorageEvent) => {
      if (e.key === key && (e.newValue === 'light' || e.newValue === 'dark' || e.newValue === 'system')) {
        setSavedThemePreference(e.newValue);
        setThemePreferenceState(e.newValue);
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [isAuthenticated, user?.id]);

  const resolvedTheme: ResolvedTheme = useMemo(() => {
    if (themePreference === 'dark') return 'dark';
    if (themePreference === 'light') return 'light';
    return systemIsDark ? 'dark' : 'light';
  }, [themePreference, systemIsDark]);

  // Apply to <html> immediately whenever resolvedTheme changes
  useEffect(() => {
    applyThemeToDocument(resolvedTheme);
  }, [resolvedTheme]);

  const setThemePreference = useCallback(
    async (
      next: ThemePreference,
      options?: { persist?: boolean }
    ): Promise<boolean> => {
      const previous = savedThemePreference;
      setThemeError(null);
      setThemePreferenceState(next);

      const shouldPersist = options?.persist !== false && isAuthenticated && Boolean(user);
      if (!shouldPersist) {
        return true;
      }

      try {
        setIsSavingTheme(true);
        const res = await apiRequest<{ theme: ThemePreference }>('/users/me/preferences', {
          method: 'PATCH',
          body: { theme: next },
        });
        const persisted = res.theme ?? next;
        setSavedThemePreference(persisted);
        setThemePreferenceState(persisted);
        if (user && typeof window !== 'undefined') {
          try {
            window.localStorage.setItem(ACTIVE_USER_KEY, user.id);
            window.localStorage.setItem(`${CACHE_PREFIX}${user.id}`, persisted);
          } catch {
            // ignore storage errors
          }
        }
        return true;
      } catch (err) {
        // Revert to last confirmed saved value on failure
        setThemePreferenceState(previous);
        setThemeError(
          err instanceof Error ? err.message : 'Unable to save theme preference.'
        );
        return false;
      } finally {
        setIsSavingTheme(false);
      }
    },
    [savedThemePreference, isAuthenticated, user]
  );

  const clearThemeError = useCallback(() => setThemeError(null), []);

  const value = useMemo<ThemeContextValue>(
    () => ({
      themePreference,
      savedThemePreference,
      resolvedTheme,
      isSavingTheme,
      themeError,
      setThemePreference,
      clearThemeError,
    }),
    [
      themePreference,
      savedThemePreference,
      resolvedTheme,
      isSavingTheme,
      themeError,
      setThemePreference,
      clearThemeError,
    ]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return ctx;
}
