import "server-only";

/** Server-Konfiguration. Diese Werte dürfen NIE mit NEXT_PUBLIC_ beginnen (sonst landen sie im Browser). */
export const serverEnv = {
  supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
  /** Supabase "secret key" (sb_secret_…) bzw. alter service_role-Key */
  supabaseSecret: process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY ?? "",
  paypalClientId: process.env.NEXT_PUBLIC_PAYPAL_CLIENT_ID ?? "",
  paypalClientSecret: process.env.PAYPAL_CLIENT_SECRET ?? "",
  paypalWebhookId: process.env.PAYPAL_WEBHOOK_ID ?? "",
  paypalEnv: process.env.PAYPAL_ENV ?? "",
  smtpUser: process.env.SMTP_USER ?? "",
  smtpPass: process.env.SMTP_PASS ?? "",
};

export const paymentsConfigured = () =>
  Boolean(
    serverEnv.supabaseUrl &&
      serverEnv.supabaseSecret &&
      serverEnv.paypalClientId &&
      serverEnv.paypalClientSecret &&
      (serverEnv.paypalEnv === "sandbox" || serverEnv.paypalEnv === "live"),
  );
