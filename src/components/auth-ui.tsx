"use client";

import { useTranslations } from "next-intl";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { useAuthError, useDocumentTitle } from "@/i18n/hooks";
import { getSupabase } from "@/lib/supabase";
import { useAuth } from "./auth-provider";
import { Splash } from "./app-shell";
import { Button, GoogleIcon } from "./ui";

export function AuthCard({ title, subtitle, children }: { title: string; subtitle?: string; children: ReactNode }) {
  const t = useTranslations("legal");
  useDocumentTitle(title);
  return (
    <div className="safe-top safe-bottom flex min-h-dvh items-center justify-center px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex flex-col items-center text-center">
          <Image src="/icons/icon-192.png" alt="" width={64} height={64} className="mb-4 rounded-2xl shadow-lg shadow-accent/20" priority />
          <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
          {subtitle && (
            <p dir="auto" className="mt-1 text-muted">
              {subtitle}
            </p>
          )}
        </div>
        {children}
        <footer className="mt-8 flex justify-center gap-4 text-xs text-muted">
          <Link href="/impressum" className="underline underline-offset-2">{t("imprint")}</Link>
          <Link href="/datenschutz" className="underline underline-offset-2">{t("privacy")}</Link>
        </footer>
      </div>
    </div>
  );
}

/** Für Login/Registrierung: wer schon angemeldet ist, landet direkt in der App. */
export function GuestOnly({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const router = useRouter();
  useEffect(() => {
    if (!loading && user) router.replace("/");
  }, [loading, user, router]);
  if (loading || user) return <Splash />;
  return <>{children}</>;
}

export function GoogleButton() {
  const t = useTranslations("auth");
  const authError = useAuthError();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <>
      <Button
        variant="secondary"
        className="w-full"
        loading={busy}
        onClick={async () => {
          setBusy(true);
          setError(null);
          const { error } = await getSupabase().auth.signInWithOAuth({
            provider: "google",
            options: { redirectTo: `${window.location.origin}/auth/callback` },
          });
          if (error) {
            setError(authError(error.message));
            setBusy(false);
          }
        }}
      >
        {!busy && <GoogleIcon />}
        {t("google")}
      </Button>
      {error && <p className="mt-2 text-sm text-danger">{error}</p>}
    </>
  );
}

export function Divider() {
  const t = useTranslations("auth");
  return (
    <div className="my-6 flex items-center gap-3 text-xs text-muted">
      <span className="h-px flex-1 bg-border" />
      {t("orEmail")}
      <span className="h-px flex-1 bg-border" />
    </div>
  );
}

export const bold = (chunks: ReactNode) => <b dir="ltr">{chunks}</b>;
