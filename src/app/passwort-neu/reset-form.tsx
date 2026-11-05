"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useAuth } from "@/components/auth-provider";
import { Splash } from "@/components/app-shell";
import { AuthCard } from "@/components/auth-ui";
import { Alert, Button, Field } from "@/components/ui";
import { useAuthError } from "@/i18n/hooks";
import { getSupabase } from "@/lib/supabase";

/** Ziel des Links aus der "Passwort zurücksetzen"-Mail. Supabase meldet den Nutzer dabei automatisch an. */
export function ResetForm() {
  const t = useTranslations("auth");
  const authError = useAuthError();
  const { user, loading } = useAuth();
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (loading) return <Splash />;

  if (!user) {
    return (
      <AuthCard title={t("invalidLinkTitle")} subtitle={t("invalidLinkSubtitle")}>
        <Link href="/passwort-vergessen" className="block text-center font-semibold text-accent-strong dark:text-accent">
          {t("requestNewLink")}
        </Link>
      </AuthCard>
    );
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (password.length < 8) return setError(t("errPasswordShort"));
    if (password !== confirm) return setError(t("errMismatch"));
    setBusy(true);
    setError(null);
    const { error } = await getSupabase().auth.updateUser({ password });
    if (error) {
      setError(authError(error.message));
      setBusy(false);
      return;
    }
    router.replace("/");
  }

  return (
    <AuthCard title={t("resetTitle")} subtitle={user.email}>
      <form onSubmit={submit} className="space-y-4">
        <Field label={t("newPassword")} type="password" dir="ltr" autoComplete="new-password" minLength={8} hint={t("passwordHint")} value={password} onChange={(e) => setPassword(e.target.value)} required />
        <Field label={t("passwordRepeat")} type="password" dir="ltr" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} required />
        {error && <Alert>{error}</Alert>}
        <Button type="submit" className="w-full" loading={busy}>
          {t("savePassword")}
        </Button>
      </form>
    </AuthCard>
  );
}
