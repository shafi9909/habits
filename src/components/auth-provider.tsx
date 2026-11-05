"use client";

import type { Session, User } from "@supabase/supabase-js";
import { useTranslations } from "next-intl";
import { createContext, use, useEffect, useState, type ReactNode } from "react";
import { demoUser, isDemo } from "@/lib/demo";
import { getSupabase } from "@/lib/supabase";

type AuthState = {
  session: Session | null;
  user: User | null;
  loading: boolean;
};

const AuthContext = createContext<AuthState>({ session: null, user: null, loading: true });

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ session: null, user: null, loading: true });
  const [configError, setConfigError] = useState(false);
  const t = useTranslations("errors");

  useEffect(() => {
    if (isDemo()) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- Demo-Modus ohne Supabase
      setState({ session: null, user: demoUser, loading: false });
      return;
    }
    let supabase;
    try {
      supabase = getSupabase();
    } catch {
      setConfigError(true);
      return;
    }
    // getSession liest die gespeicherte Sitzung lokal – funktioniert auch offline.
    supabase.auth.getSession().then(({ data }) => {
      setState({ session: data.session, user: data.session?.user ?? null, loading: false });
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      setState({ session, user: session?.user ?? null, loading: false });
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  if (configError) {
    return (
      <div className="flex min-h-dvh items-center justify-center p-6">
        <div className="max-w-md rounded-3xl border border-border bg-surface p-6">
          <h1 className="mb-2 text-lg font-semibold">{t("configTitle")}</h1>
          <p className="text-sm text-muted">{t("config")}</p>
        </div>
      </div>
    );
  }

  return <AuthContext value={state}>{children}</AuthContext>;
}

export function useAuth() {
  return use(AuthContext);
}
