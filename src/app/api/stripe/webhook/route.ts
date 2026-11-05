import type Stripe from "stripe";
import { serverEnv } from "@/lib/server/env";
import { json } from "@/lib/server/http";
import { grantFromSession, stripe } from "@/lib/server/stripe";

/**
 * Stripe-Webhook: schaltet Premium nach erfolgreicher Zahlung frei.
 * Nur Anfragen mit gültiger Stripe-Signatur werden akzeptiert.
 */
export async function POST(req: Request) {
  if (!serverEnv.stripeSecret || !serverEnv.stripeWebhookSecret) return json({ error: "not_configured" }, 503);

  const signature = req.headers.get("stripe-signature");
  if (!signature) return json({ error: "missing_signature" }, 400);

  let event: Stripe.Event;
  try {
    // Die Signatur wird über den unveränderten Rohtext geprüft.
    event = stripe().webhooks.constructEvent(await req.text(), signature, serverEnv.stripeWebhookSecret);
  } catch (e) {
    console.error("[webhook] Signatur ungültig", e);
    return json({ error: "invalid_signature" }, 400);
  }

  try {
    if (event.type === "checkout.session.completed" || event.type === "checkout.session.async_payment_succeeded") {
      await grantFromSession(event.data.object);
    }
    return json({ received: true });
  } catch (e) {
    // 500 → Stripe versucht es später automatisch erneut
    console.error("[webhook]", e);
    return json({ error: "server_error" }, 500);
  }
}
