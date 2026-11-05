import "server-only";
import { createClient, type SupabaseClient, type User } from "@supabase/supabase-js";
import { serverEnv } from "./env";

let admin: SupabaseClient | null = null;

/** Supabase mit Service-Rechten – umgeht RLS, daher nur auf dem Server verwenden. */
export function supabaseAdmin(): SupabaseClient {
  if (!admin) {
    admin = createClient(serverEnv.supabaseUrl, serverEnv.supabaseSecret, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return admin;
}

/** Angemeldeten Nutzer aus dem "Authorization: Bearer <token>"-Header prüfen. */
export async function userFromRequest(req: Request): Promise<User | null> {
  const token = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return null;
  const { data, error } = await supabaseAdmin().auth.getUser(token);
  if (error || !data.user) return null;
  return data.user;
}

export async function isPremium(userId: string): Promise<boolean> {
  const { data } = await supabaseAdmin().from("profiles").select("is_premium").eq("id", userId).maybeSingle();
  return Boolean(data?.is_premium);
}

export type PromoResult =
  | { status: "premium"; percent: 100 }
  | { status: "discount"; percent: number; code_id: string }
  | { status: "invalid" | "expired" | "used_up" | "already_redeemed" | "already_premium" | "rate_limited" };

/** Rabattcode in der Datenbank prüfen (siehe check_promo in schema.sql). Bei 100 % wird Premium sofort gesetzt. */
export async function checkPromo(userId: string, code: string): Promise<PromoResult> {
  const { data, error } = await supabaseAdmin().rpc("check_promo", { p_user: userId, p_code: code });
  if (error) throw error;
  return data as PromoResult;
}

export async function grantPremium(userId: string, source: string, codeId?: string | null) {
  const { error } = await supabaseAdmin().rpc("grant_premium", {
    p_user: userId,
    p_source: source,
    p_code_id: codeId ?? null,
  });
  if (error) throw error;
}

export type PaypalOrderRecord = {
  paypal_order_id: string;
  user_id: string;
  amount: number;
  currency: string;
  promo_code_id: string | null;
  locale: string;
  created_at: string;
};

export async function recordPaypalOrder(order: PaypalOrderRecord) {
  const { error } = await supabaseAdmin().from("paypal_orders").insert(order);
  if (error) throw error;
}

export async function paypalOrderRecord(orderId: string) {
  const { data, error } = await supabaseAdmin()
    .from("paypal_orders")
    .select("paypal_order_id,user_id,amount,currency,promo_code_id,locale,created_at")
    .eq("paypal_order_id", orderId)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function paypalOrdersForUser(userId: string) {
  const { data, error } = await supabaseAdmin()
    .from("paypal_orders")
    .select("paypal_order_id,user_id,amount,currency,promo_code_id,locale,created_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(25);
  if (error) throw error;
  return data ?? [];
}

export async function setPaypalOrderCaptured(orderId: string) {
  const { error } = await supabaseAdmin()
    .from("paypal_orders")
    .update({ captured_at: new Date().toISOString() })
    .eq("paypal_order_id", orderId)
    .is("captured_at", null);
  if (error) throw error;
}

export async function claimPremiumEmail(orderId: string): Promise<boolean> {
  const { error } = await supabaseAdmin().from("premium_email_notifications").insert({ order_id: orderId });
  if (error?.code === "23505") return false;
  if (error) throw error;
  return true;
}

export async function removePremiumEmailClaim(orderId: string) {
  const { error } = await supabaseAdmin().from("premium_email_notifications").delete().eq("order_id", orderId);
  if (error) throw error;
}
