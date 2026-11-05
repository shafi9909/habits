import { serverEnv } from "@/lib/server/env";
import { json, readBody } from "@/lib/server/http";
import { MIN_CENTS, discountedCents } from "@/lib/server/paypal";
import { checkPromo, userFromRequest } from "@/lib/server/supabase-admin";

/**
 * Rabattcode prüfen – ausschließlich hier auf dem Server.
 * 100 %: Premium wird sofort freigeschaltet (kein Stripe).
 * Teilrabatt: Antwort mit neuem Preis; beim PayPal-Order-Start wird der Code erneut geprüft.
 */
export async function POST(req: Request) {
  if (!serverEnv.supabaseUrl || !serverEnv.supabaseSecret) return json({ status: "not_configured" }, 503);

  const user = await userFromRequest(req);
  if (!user) return json({ status: "unauthorized" }, 401);

  const { code } = await readBody<{ code: string }>(req);
  if (typeof code !== "string" || !code.trim()) return json({ status: "invalid" }, 400);

  try {
    const result = await checkPromo(user.id, code);
    if (result.status === "discount") {
      const cents = discountedCents(result.percent);
      if (cents < MIN_CENTS) return json({ status: "error" }, 500); // Code falsch konfiguriert (Restbetrag < 0,50 €)
      return json({ status: "discount", percent: result.percent, priceEur: cents / 100 });
    }
    return json(result, result.status === "premium" ? 200 : result.status === "rate_limited" ? 429 : 200);
  } catch (e) {
    console.error("[promo]", e);
    return json({ status: "error" }, 500);
  }
}
