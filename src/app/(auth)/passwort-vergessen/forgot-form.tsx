"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";
import { useState } from "react";
import { AuthCard, bold } from "@/components/auth-ui";
import { Alert, Button, Field } from "@/components/ui";
import { useAuthError } from "@/i18n/hooks";
import { getSupabase } from "@/lib/supabase";

export function ForgotForm() {
  const t = useTranslations("auth");
  const authError = useAuthError();
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { error } = await getSupabase().auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/passwort-neu`,
    });
    setBusy(false);
    if (error) return setError(authError(error.message));
    setSent(true);
  }

  return (
    <AuthCard title={t("forgotTitle")} subtitle={t("forgotSubtitle")}>
      {sent ? (
        <Alert kind="success">{t.rich("forgotSent", { email, b: bold })}</Alert>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <Field label={t("email")} type="email" dir="ltr" autoComplete="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          {error && <Alert>{error}</Alert>}
          <Button type="submit" className="w-full" loading={busy}>
            {t("sendLink")}
          </Button>
        </form>
      )}
      <Link href="/login" className="mt-6 block text-center text-sm font-semibold text-accent-strong dark:text-accent">
        {t("backToLogin")}
      </Link>
    </AuthCard>
  );
}
