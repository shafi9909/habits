import "server-only";
import Stripe from "stripe";
import { PREMIUM_PRICE_EUR } from "@/lib/types";
import { serverEnv } from "./env";
import { grantPremium } from "./supabase-admin";

let client: Stripe | null = null;
export function stripe(): Stripe {
  if (!client) client = new Stripe(serverEnv.stripeSecret);
  return client;
}

export const PRICE_CENTS = Math.round(PREMIUM_PRICE_EUR * 100);
/** Stripe verlangt in EUR mindestens 0,50 € pro Zahlung */
export const MIN_CENTS = 50;

export const discountedCents = (percent: number) => Math.round((PRICE_CENTS * (100 - percent)) / 100);

/** Passenden Stripe-Coupon holen oder einmalig anlegen (z. B. "habits-50-prozent"). */
export async function couponFor(percent: number): Promise<string> {
  const id = `habits-${percent}-prozent`;
  try {
    await stripe().coupons.retrieve(id);
  } catch {
    await stripe().coupons.create({ id, percent_off: percent, duration: "once", name: `Habits −${percent} %` });
  }
  return id;
}

/** Checkout-Sprachen, die Stripe kennt; für Persisch/Arabisch wählt Stripe automatisch. */
export function stripeLocale(locale: string | undefined): Stripe.Checkout.SessionCreateParams.Locale {
  return locale === "de" || locale === "en" || locale === "fr" ? locale : "auto";
}

/** Bezahlte Checkout-Session → Premium freischalten (Webhook und "Kauf wiederherstellen"). */
export async function grantFromSession(session: Stripe.Checkout.Session): Promise<boolean> {
  const userId = session.metadata?.user_id ?? session.client_reference_id;
  if (!userId || session.payment_status !== "paid") return false;
  await grantPremium(userId, `stripe:${session.id}`, session.metadata?.promo_code_id || null);
  return true;
}
