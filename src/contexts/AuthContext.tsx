import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { questionBankService } from '../services/questionBankService';
import type { UserProfile } from '../types/domain';
import { isSupabaseConfigured, supabase } from '../lib/supabaseClient';
import { useToast } from './ToastContext';

interface AuthContextValue {
  user: UserProfile | null;
  isHydrating: boolean;
  revision: number;
  bumpRevision: () => void;
  login: (email: string, password: string) => Promise<UserProfile>;
  enterQuickAdmin: () => Promise<UserProfile>;
  register: (input: {
    fullName: string;
    email: string;
    phone: string;
    institution?: string;
    preferredLanguage: 'en' | 'bn';
    password: string;
  }) => Promise<UserProfile>;
  logout: () => Promise<void>;
  updateProfile: (patch: {
    fullName: string;
    phone: string;
    institution?: string;
    classId?: string;
    avatarUrl?: string;
    bio?: string;
    privacySettings?: UserProfile['privacySettings'];
    preferredLanguage: 'en' | 'bn';
  }) => Promise<UserProfile>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const { pushToast } = useToast();
  const [user, setUser] = useState<UserProfile | null>(() => questionBankService.getCurrentUser());
  const [isHydrating, setIsHydrating] = useState<boolean>(true);
  const [revision, setRevision] = useState(0);

  const bumpRevision = useCallback(() => {
    setRevision((r) => r + 1);
    setUser(questionBankService.getCurrentUser());
  }, []);

  useEffect(() => {
    console.log('[v0] Auth bootstrap effect mounted');
    questionBankService.setSyncListener(() => {
      setUser(questionBankService.getCurrentUser());
      setRevision((r) => r + 1);
    });
    questionBankService.setSyncErrorListener((err) => {
      const msg =
        err && typeof err === 'object' && 'message' in err
          ? String((err as { message?: unknown }).message || '')
          : String(err || '');
      pushToast({
        title: 'Supabase ডাটাবেস সিঙ্ক ব্যর্থ হয়েছে',
        description:
          msg ||
          'অনুগ্রহ করে Supabase অ্যাডমিন অ্যাকাউন্ট দিয়ে লগইন ও SQL মাইগ্রেশন যাচাই করুন।',
        variant: 'error',
      });
    });

    let active = true;
    const refreshSession = () => {
      window.setTimeout(() => {
        questionBankService.hydrateFromServer().then((sessionUser) => {
          if (!active) return;
          setUser(sessionUser);
          setRevision((revision) => revision + 1);
        }).catch((err) => {
          console.error('Supabase session refresh failed:', err);
        });
      }, 0);
    };
    const authListener = isSupabaseConfigured
      ? supabase.auth.onAuthStateChange((event) => {
          if (event === 'SIGNED_IN' || event === 'SIGNED_OUT' || event === 'USER_UPDATED' || event === 'PASSWORD_RECOVERY') {
            refreshSession();
          }
        }).data
      : null;

    console.log('[v0] Starting initial hydration');
    questionBankService
      .hydrateFromServer()
      .then((sessionUser) => {
        if (!active) return;
        setUser(sessionUser);
        setRevision((r) => r + 1);
      })
      .catch((err) => {
        console.error('Bootstrap hydration failed:', err);
      })
      .finally(() => {
        if (active) setIsHydrating(false);
      });

    return () => {
      active = false;
      authListener?.subscription.unsubscribe();
      questionBankService.setSyncListener(null);
      questionBankService.setSyncErrorListener(null);
    };
  }, [pushToast]);

  const login = useCallback(async (email: string, password: string) => {
    const loggedIn = await questionBankService.login(email, password);
    setUser(loggedIn);
    setRevision((r) => r + 1);
    return loggedIn;
  }, []);

  const enterQuickAdmin = useCallback(async () => {
    const adminUser = await questionBankService.enterQuickAdmin();
    setUser(adminUser);
    setRevision((r) => r + 1);
    return adminUser;
  }, []);

  const register = useCallback(
    async (input: {
      fullName: string;
      email: string;
      phone: string;
      institution?: string;
      preferredLanguage: 'en' | 'bn';
      password: string;
    }) => {
      const created = await questionBankService.register(input);
      setUser(questionBankService.getCurrentUser());
      setRevision((r) => r + 1);
      return created;
    },
    []
  );

  const logout = useCallback(async () => {
    await questionBankService.logout();
    setUser(null);
    setRevision((r) => r + 1);
  }, []);

  const updateProfile = useCallback(
    async (patch: {
      fullName: string;
      phone: string;
      institution?: string;
      classId?: string;
      avatarUrl?: string;
      bio?: string;
      privacySettings?: UserProfile['privacySettings'];
      preferredLanguage: 'en' | 'bn';
    }) => {
      if (!user) throw new Error('Not authenticated.');
      const updated = await questionBankService.updateProfile(user.id, patch);
      setUser(updated);
      setRevision((r) => r + 1);
      return updated;
    },
    [user]
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        isHydrating,
        revision,
        bumpRevision,
        login,
        enterQuickAdmin,
        register,
        logout,
        updateProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
