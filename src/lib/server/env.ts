import "server-only";

/** Server-Konfiguration. Diese Werte dürfen NIE mit NEXT_PUBLIC_ beginnen (sonst landen sie im Browser). */
export const serverEnv = {
  supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
  /** Supabase "secret key" (sb_secret_…) bzw. alter service_role-Key */
  supabaseSecret: process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY ?? "",
  /** Stripe Secret Key (sk_test_… im Testmodus) */
  stripeSecret: process.env.STRIPE_SECRET_KEY ?? "",
  /** Signing secret des Webhooks (whsec_…) */
  stripeWebhookSecret: process.env.STRIPE_WEBHOOK_SECRET ?? "",
};

export const paymentsConfigured = () =>
  Boolean(serverEnv.supabaseUrl && serverEnv.supabaseSecret && serverEnv.stripeSecret);
