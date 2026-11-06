"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AuthCard, Divider, GoogleButton, bold } from "@/components/auth-ui";
import { Alert, Button, Field } from "@/components/ui";
import { useAuthError } from "@/i18n/hooks";
import { ENABLE_GOOGLE_LOGIN } from "@/lib/config";
import { getSupabase } from "@/lib/supabase";

export function RegisterForm() {
  const t = useTranslations("auth");
  const authError = useAuthError();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (password.length < 8) return setError(t("errPasswordShort"));
    if (password !== confirm) return setError(t("errMismatch"));
    setBusy(true);
    setError(null);
    const { data, error } = await getSupabase().auth.signUp({
      email: email.trim(),
      password,
      options: { emailRedirectTo: `${window.location.origin}/auth/callback` },
    });
    setBusy(false);
    if (error) return setError(authError(error.message));
    // Ist die E-Mail-Bestätigung in Supabase deaktiviert, gibt es sofort eine Sitzung.
    if (data.session) router.replace("/");
    else setSent(true);
  }

  if (sent) {
    return (
      <AuthCard title={t("sentTitle")} subtitle={t("sentSubtitle")}>
        <Alert kind="success">{t.rich("sentText", { email, b: bold })}</Alert>
        <Link href="/login" className="mt-6 block text-center text-sm font-semibold text-accent-strong dark:text-accent">
          {t("toLogin")}
        </Link>
      </AuthCard>
    );
  }

  return (
    <AuthCard title={t("registerTitle")} subtitle={t("registerSubtitle")}>
      {ENABLE_GOOGLE_LOGIN && (
        <>
          <GoogleButton />
          <Divider />
        </>
      )}
      <form onSubmit={submit} className="space-y-4">
        <Field label={t("email")} type="email" dir="ltr" autoComplete="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        <Field label={t("password")} type="password" dir="ltr" autoComplete="new-password" minLength={8} hint={t("passwordHint")} value={password} onChange={(e) => setPassword(e.target.value)} required />
        <Field label={t("passwordRepeat")} type="password" dir="ltr" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} required />
        <p className="text-xs text-muted">
          {t.rich("privacyNotice", {
            privacyLink: (chunks) => (
              <Link href="/datenschutz" className="font-medium text-accent-strong underline underline-offset-2 dark:text-accent">
                {chunks}
              </Link>
            ),
          })}
        </p>
        {error && <Alert>{error}</Alert>}
        <Button type="submit" className="w-full" loading={busy}>
          {t("registerButton")}
        </Button>
      </form>
      <p className="mt-6 text-center text-sm text-muted">
        {t("haveAccount")}{" "}
        <Link href="/login" className="font-semibold text-accent-strong dark:text-accent">
          {t("loginLink")}
        </Link>
      </p>
    </AuthCard>
  );
}
