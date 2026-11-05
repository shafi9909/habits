import { paymentsConfigured } from "@/lib/server/env";
import { json, readBody } from "@/lib/server/http";
import { grantFromSession, stripe } from "@/lib/server/stripe";
import { grantPremium, isPremium, userFromRequest } from "@/lib/server/supabase-admin";

const UUID = /^[0-9a-f-]{36}$/i;

/**
 * "Kauf wiederherstellen": sucht bei Stripe nach einer erfolgreichen Zahlung dieses Kontos
 * und schaltet Premium frei – falls der Webhook (noch) nicht angekommen ist.
 * Mit session_id (Rücksprung von Stripe) wird genau diese Zahlung geprüft.
 */
export async function POST(req: Request) {
  if (!paymentsConfigured()) return json({ status: "not_configured" }, 503);

  const user = await userFromRequest(req);
  if (!user || !UUID.test(user.id)) return json({ status: "unauthorized" }, 401);

  const { session_id } = await readBody<{ session_id: string }>(req);

  try {
    if (await isPremium(user.id)) return json({ premium: true });

    if (typeof session_id === "string" && /^cs_[A-Za-z0-9_]+$/.test(session_id)) {
      const session = await stripe().checkout.sessions.retrieve(session_id);
      const owner = session.metadata?.user_id ?? session.client_reference_id;
      if (owner === user.id && (await grantFromSession(session))) return json({ premium: true });
    }

    // Alle erfolgreichen Zahlungen dieses Nutzers suchen
    const found = await stripe().paymentIntents.search({
      query: `metadata['user_id']:'${user.id}' AND status:'succeeded'`,
      limit: 1,
    });
    const pi = found.data[0];
    if (pi) {
      await grantPremium(user.id, `stripe:${pi.id}`, pi.metadata?.promo_code_id || null);
      return json({ premium: true });
    }
    return json({ premium: false });
  } catch (e) {
    console.error("[restore]", e);
    return json({ status: "error" }, 500);
  }
}
