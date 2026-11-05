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
