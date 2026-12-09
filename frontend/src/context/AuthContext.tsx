'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import {
  ActiveRoleAssignment,
  AuthAssuranceLevel,
  EffectiveGrants,
  ThemePreference,
  UserRole,
} from '@dream-byte/shared';
import {
  ApiClientError,
  apiRequest,
  clearInMemoryCsrfToken,
  fetchCsrfToken,
  setApiUnauthorizedHandler,
  setInMemoryCsrfToken,
} from '@/lib/apiClient';

export interface AuthUserProfile {
  id: string;
  email: string;
  primaryRole: UserRole;
  status: string;
  mfaEnabled: boolean;
  themePreference?: ThemePreference;
  employee: {
    id: string;
    employeeCode: string;
    fullName: string;
    workEmail: string;
    department: string;
    designation: string;
    avatarUrl?: string;
  };
}

export interface AuthSessionSummary {
  sessionId: string;
  assuranceLevel: AuthAssuranceLevel;
  issuedAt: string;
  idleExpiresAt: string;
  expiresAt: string;
}

export interface AuthMeResponse {
  user: AuthUserProfile;
  roleAssignments: ActiveRoleAssignment[];
  effectiveGrants: EffectiveGrants;
  session: AuthSessionSummary;
  mfaEnrollmentRequired?: boolean;
}

interface AuthContextValue {
  user: AuthUserProfile | null;
  roleAssignments: ActiveRoleAssignment[];
  effectiveGrants: EffectiveGrants | null;
  session: AuthSessionSummary | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  mfaEnrollmentRequired: boolean;
  sessionExpired: boolean;
  login: (params: {
    email: string;
    password: string;
    rememberMe?: boolean;
    totpCode?: string;
    backupCode?: string;
  }) => Promise<AuthMeResponse>;
  establishSession: (data: AuthMeResponse) => void;
  logout: () => Promise<void>;
  logoutAll: () => Promise<void>;
  refreshSession: () => Promise<AuthMeResponse | null>;
  clearSessionState: (markExpired?: boolean) => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [authData, setAuthData] = useState<AuthMeResponse | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [sessionExpired, setSessionExpired] = useState<boolean>(false);

  const clearSessionState = useCallback((markExpired = false) => {
    setAuthData(null);
    clearInMemoryCsrfToken();
    if (markExpired) {
      setSessionExpired(true);
    }
  }, []);

  const refreshSession = useCallback(async (): Promise<AuthMeResponse | null> => {
    try {
      const data = await apiRequest<AuthMeResponse>('/auth/me', {
        method: 'GET',
        skipUnauthorizedHook: true,
      });
      setAuthData(data);
      setSessionExpired(false);
      return data;
    } catch (err) {
      if (err instanceof ApiClientError && (err.status === 401 || err.status === 403)) {
        setAuthData(null);
      }
      return null;
    }
  }, []);

  useEffect(() => {
    setApiUnauthorizedHandler(() => {
      clearSessionState(true);
    });

    const controller = new AbortController();
    (async () => {
      try {
        const data = await apiRequest<AuthMeResponse>('/auth/me', {
          method: 'GET',
          signal: controller.signal,
          skipUnauthorizedHook: true,
        });
        if (!controller.signal.aborted) {
          setAuthData(data);
          setSessionExpired(false);
        }
      } catch {
        if (!controller.signal.aborted) {
          setAuthData(null);
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    })();

    return () => {
      controller.abort();
      setApiUnauthorizedHandler(null);
    };
  }, [clearSessionState]);

  const login = useCallback(
    async (params: {
      email: string;
      password: string;
      rememberMe?: boolean;
      totpCode?: string;
      backupCode?: string;
    }): Promise<AuthMeResponse> => {
      await fetchCsrfToken();
      const data = await apiRequest<AuthMeResponse>('/auth/login', {
        method: 'POST',
        body: {
          email: params.email.trim().toLowerCase(),
          password: params.password,
          rememberMe: Boolean(params.rememberMe),
          ...(params.totpCode ? { totpCode: params.totpCode.trim() } : {}),
          ...(params.backupCode ? { backupCode: params.backupCode.trim() } : {}),
        },
        skipUnauthorizedHook: true,
      });
      // The login response sets a NEW session-bound dbs_csrf cookie.
      // Clear the in-memory token so resolveCsrfTokenForMutation reads the
      // fresh cookie value instead of the pre-login anonymous token.
      setInMemoryCsrfToken(null);
      setAuthData(data);
      setSessionExpired(false);
      return data;
    },
    []
  );

  // Adopt an already-established server session (e.g. automatic sign-in
  // returned by account activation) without performing another login request.
  const establishSession = useCallback((data: AuthMeResponse) => {
    setInMemoryCsrfToken(null);
    setAuthData(data);
    setSessionExpired(false);
  }, []);

  const logout = useCallback(async () => {
    try {
      await apiRequest<{ loggedOut: boolean }>('/auth/logout', {
        method: 'POST',
        skipUnauthorizedHook: true,
      });
    } finally {
      clearSessionState(false);
    }
  }, [clearSessionState]);

  const logoutAll = useCallback(async () => {
    try {
      await apiRequest<{ revokedCount: number }>('/auth/logout-all', {
        method: 'POST',
        skipUnauthorizedHook: true,
      });
    } finally {
      clearSessionState(false);
    }
  }, [clearSessionState]);

  return (
    <AuthContext.Provider
      value={{
        user: authData?.user ?? null,
        roleAssignments: authData?.roleAssignments ?? [],
        effectiveGrants: authData?.effectiveGrants ?? null,
        session: authData?.session ?? null,
        isLoading,
        isAuthenticated: Boolean(
          authData?.user &&
            authData.session.assuranceLevel !== 'MFA_ENROLLMENT_ONLY'
        ),
        mfaEnrollmentRequired:
          authData?.session.assuranceLevel === 'MFA_ENROLLMENT_ONLY',
        sessionExpired,
        login,
        establishSession,
        logout,
        logoutAll,
        refreshSession,
        clearSessionState,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
