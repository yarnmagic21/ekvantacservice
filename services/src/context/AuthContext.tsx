import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import { invokeFunction } from '../lib/invokeFunction';
import { staffMobileToAuthEmail } from '../lib/formatters';
import type { StaffProfile } from '../lib/types';

interface AuthContextValue {
  session: Session | null;
  user: User | null;
  profile: StaffProfile | null;
  loading: boolean;
  signInWithMobile: (identifier: string, password: string) => Promise<{ error: string | null; profile: StaffProfile | null }>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<StaffProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const profileRef = useRef<StaffProfile | null>(null);

  const updateProfile = (next: StaffProfile | null) => {
    profileRef.current = next;
    setProfile(next);
  };

  const loadProfile = async (uid: string | undefined): Promise<StaffProfile | null> => {
    if (!uid) {
      updateProfile(null);
      return null;
    }
    const { data, error } = await supabase
      .from('staff_profiles')
      .select('*')
      .eq('id', uid)
      .maybeSingle();

    if (error) {
      // Preserve an already-loaded profile for the same user on transient fetch errors
      if (profileRef.current?.id === uid) {
        return profileRef.current;
      }
      updateProfile(null);
      return null;
    }
    if (!data || !data.is_active) {
      updateProfile(null);
      return null;
    }
    const typed = data as StaffProfile;
    updateProfile(typed);
    return typed;
  };

  useEffect(() => {
    let mounted = true;
    supabase.auth.getSession().then(async ({ data }) => {
      if (!mounted) return;
      setSession(data.session);
      setUser(data.session?.user ?? null);
      await loadProfile(data.session?.user?.id);
      if (mounted) setLoading(false);
    });

    const { data: sub } = supabase.auth.onAuthStateChange(async (_event, nextSession) => {
      setSession(nextSession);
      setUser(nextSession?.user ?? null);
      if (!nextSession?.user) {
        updateProfile(null);
        return;
      }
      // Avoid redundant refetch when signInWithMobile just loaded the exact user's profile
      if (profileRef.current?.id !== nextSession.user.id) {
        await loadProfile(nextSession.user.id);
      }
    });

    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  const signInWithMobile = async (identifier: string, password: string) => {
    const cleanId = identifier.trim();
    const { data, error } = await invokeFunction<{
      session: { access_token: string; refresh_token: string };
      profile: StaffProfile;
    }>('staff-login', { identifier: cleanId, password });

    // Fallback to direct Supabase Auth if Edge Function is unreachable on the user's network
    if (error && error.toLowerCase().includes('failed to send a request to the edge function')) {
      const fallbackEmail = cleanId.includes('@') ? cleanId.toLowerCase() : staffMobileToAuthEmail(cleanId);
      const { data: authData, error: authErr } = await supabase.auth.signInWithPassword({
        email: fallbackEmail,
        password,
      });
      if (authErr || !authData.user || !authData.session) {
        return { error: 'Invalid mobile number or password.', profile: null };
      }
      const loaded = await loadProfile(authData.user.id);
      if (!loaded) {
        await supabase.auth.signOut();
        return { error: 'This staff account is inactive or missing a valid role profile.', profile: null };
      }
      setSession(authData.session);
      setUser(authData.user);
      return { error: null, profile: loaded };
    }

    if (error || !data?.session) {
      return { error: error ?? 'Invalid mobile number or password.', profile: null };
    }

    // Set profileRef before setSession so onAuthStateChange doesn't race and overwrite it
    updateProfile(data.profile);
    const { data: setData, error: setErr } = await supabase.auth.setSession({
      access_token: data.session.access_token,
      refresh_token: data.session.refresh_token,
    });

    if (setErr || !setData.user) {
      updateProfile(null);
      return { error: setErr?.message ?? 'Unable to establish login session.', profile: null };
    }

    setSession(setData.session);
    setUser(setData.user);
    return { error: null, profile: data.profile };
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    updateProfile(null);
    setSession(null);
    setUser(null);
  };

  const refreshProfile = async () => {
    await loadProfile(user?.id);
  };

  return (
    <AuthContext.Provider value={{ session, user, profile, loading, signInWithMobile, signOut, refreshProfile }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
