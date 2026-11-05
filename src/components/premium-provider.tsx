"use client";

import { createContext, use, useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { isDemo } from "@/lib/demo";
import { getSupabase } from "@/lib/supabase";

export type PromoStatus =
  | "premium"
  | "discount"
  | "invalid"
  | "expired"
  | "used_up"
  | "already_redeemed"
  | "already_premium"
  | "rate_limited"
  | "not_configured"
  | "unauthorized"
  | "error";

export type PromoResponse = { status: PromoStatus; percent?: number; priceEur?: number };
export type CreateOrderResponse = { status: PromoStatus | "created"; orderId?: string };
export type CaptureOrderResponse = { status: PromoStatus | "completed" };

type PremiumState = {
  isPremium: boolean;
  since: string | null;
  /** Profil wurde mindestens einmal geladen (oder aus dem Cache gelesen) */
  ready: boolean;
  refresh: () => Promise<void>;
  redeemCode: (code: string) => Promise<PromoResponse>;
  createOrder: (code: string | null, locale: string) => Promise<CreateOrderResponse>;
  captureOrder: (orderId: string) => Promise<CaptureOrderResponse>;
  restore: () => Promise<boolean | "error">;
  /** Nur Demo: Premium zurücksetzen */
  demoReset: () => void;
};

const Ctx = createContext<PremiumState | null>(null);

const cacheKey = (uid: string) => `premium:${uid}`;

/** POST an eine eigene API-Route, mit dem Login-Token des Nutzers. Geheime Keys bleiben auf dem Server. */
async function api<T>(path: string, body: unknown): Promise<T> {
  const { data } = await getSupabase().auth.getSession();
  const res = await fetch(path, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(data.session ? { Authorization: `Bearer ${data.session.access_token}` } : {}),
    },
    body: JSON.stringify(body),
  });
  try {
    return (await res.json()) as T;
  } catch {
    return { status: "error" } as T;
  }
}

// ---- Demo-Simulation (ohne Server): gleiche Regeln wie check_promo in schema.sql ----
const DEMO_CODES: Record<string, number> = { test100: 100, test50: 50 };
function demoFails(uid: string): number[] {
  try {
    const all = JSON.parse(localStorage.getItem(`demo-promo-fails:${uid}`) ?? "[]") as number[];
    return all.filter((t) => t > Date.now() - 3600_000);
  } catch {
    return [];
  }
}

export function PremiumProvider({ userId, children }: { userId: string; children: ReactNode }) {
  const [isPremium, setIsPremium] = useState(false);
  const [since, setSince] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  const save = useCallback(
    (premium: boolean, s: string | null) => {
      setIsPremium(premium);
      setSince(s);
      setReady(true);
      try {
        localStorage.setItem(cacheKey(userId), JSON.stringify({ premium, since: s }));
      } catch {}
    },
    [userId],
  );

  const refresh = useCallback(async () => {
    if (isDemo()) return;
    if (!navigator.onLine) return;
    const { data, error } = await getSupabase()
      .from("profiles")
      .select("is_premium,premium_since")
      .eq("id", userId)
      .maybeSingle();
    if (error) {
      setReady(true); // z. B. Tabelle fehlt noch → kostenlos behandeln, Cache behalten
      return;
    }
    save(Boolean(data?.is_premium), data?.premium_since ?? null);
  }, [userId, save]);

  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect -- Werte liegen erst im Browser vor */
    try {
      const cached = JSON.parse(localStorage.getItem(cacheKey(userId)) ?? "null") as { premium: boolean; since: string | null } | null;
      if (isDemo() && !cached) {
        // Demo startet mit Premium, damit alle Funktionen sichtbar sind ("Demo zurücksetzen" = kostenlos)
        save(true, new Date().toISOString());
      } else if (cached) {
        setIsPremium(cached.premium);
        setSince(cached.since);
        setReady(true);
      }
    } catch {}
    /* eslint-enable react-hooks/set-state-in-effect */
    void refresh();
    const onVisible = () => document.visibilityState === "visible" && void refresh();
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [userId, refresh, save]);

  const redeemCode = useCallback(
    async (code: string): Promise<PromoResponse> => {
      if (isDemo()) {
        if (isPremium) return { status: "already_premium" };
        const fails = demoFails(userId);
        if (fails.length >= 5) return { status: "rate_limited" };
        const pct = DEMO_CODES[code.trim().toLowerCase()];
        if (!pct) {
          localStorage.setItem(`demo-promo-fails:${userId}`, JSON.stringify([...fails, Date.now()]));
          return { status: "invalid" };
        }
        if (pct === 100) {
          save(true, new Date().toISOString());
          return { status: "premium" };
        }
        return { status: "discount", percent: pct, priceEur: 1 };
      }
      const r = await api<PromoResponse>("/api/promo", { code });
      if (r.status === "premium") await refresh();
      return r;
    },
    [isPremium, refresh, save, userId],
  );

  const createOrder = useCallback(
    async (code: string | null, locale: string): Promise<CreateOrderResponse> => {
      if (isDemo()) {
        save(true, new Date().toISOString()); // Zahlung nur simuliert
        return { status: "premium" };
      }
      const r = await api<CreateOrderResponse>("/api/paypal/create-order", { code, locale });
      if (r.status === "premium" || r.status === "already_premium") await refresh();
      return r;
    },
    [refresh, save],
  );

  const captureOrder = useCallback(async (orderId: string): Promise<CaptureOrderResponse> => {
    const r = await api<CaptureOrderResponse>("/api/paypal/capture-order", { orderId });
    if (r.status === "completed" || r.status === "already_premium") await refresh();
    return r;
  }, [refresh]);

  const restore = useCallback(
    async (): Promise<boolean | "error"> => {
      if (isDemo()) return isPremium;
      const r = await api<{ premium?: boolean; status?: string }>("/api/premium/restore", {});
      if (r.premium) {
        await refresh();
        return true;
      }
      return r.status ? "error" : false;
    },
    [isPremium, refresh],
  );

  const demoReset = useCallback(() => {
    save(false, null);
    try {
      localStorage.removeItem(`demo-promo-fails:${userId}`);
    } catch {}
  }, [save, userId]);

  const value = useMemo(
    () => ({ isPremium, since, ready, refresh, redeemCode, createOrder, captureOrder, restore, demoReset }),
    [isPremium, since, ready, refresh, redeemCode, createOrder, captureOrder, restore, demoReset],
  );
  return <Ctx value={value}>{children}</Ctx>;
}

export function usePremium(): PremiumState {
  const v = use(Ctx);
  if (!v) throw new Error("usePremium muss innerhalb von PremiumProvider verwendet werden");
  return v;
}
