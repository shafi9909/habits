"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AuthCard, Divider, GoogleButton } from "@/components/auth-ui";
import { Alert, Button, Field } from "@/components/ui";
import { useAuthError } from "@/i18n/hooks";
import { ENABLE_GOOGLE_LOGIN } from "@/lib/config";
import { getSupabase } from "@/lib/supabase";

export function LoginForm() {
  const t = useTranslations("auth");
  const authError = useAuthError();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { error } = await getSupabase().auth.signInWithPassword({ email: email.trim(), password });
    if (error) {
      setError(authError(error.message));
      setBusy(false);
      return;
    }
    router.replace("/");
  }

  return (
    <AuthCard title={t("loginTitle")} subtitle={t("loginSubtitle")}>
      {ENABLE_GOOGLE_LOGIN && (
        <>
          <GoogleButton />
          <Divider />
        </>
      )}
      <form onSubmit={submit} className="space-y-4">
        <Field label={t("email")} type="email" dir="ltr" autoComplete="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        <Field label={t("password")} type="password" dir="ltr" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        <div className="text-end">
          <Link href="/passwort-vergessen" className="text-sm font-medium text-accent-strong dark:text-accent">
            {t("forgotLink")}
          </Link>
        </div>
        {error && <Alert>{error}</Alert>}
        <Button type="submit" className="w-full" loading={busy}>
          {t("loginButton")}
        </Button>
      </form>
      <p className="mt-6 text-center text-sm text-muted">
        {t("noAccount")}{" "}
        <Link href="/registrieren" className="font-semibold text-accent-strong dark:text-accent">
          {t("registerLink")}
        </Link>
      </p>
    </AuthCard>
  );
}
