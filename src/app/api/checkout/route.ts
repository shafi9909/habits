import { paymentsConfigured } from "@/lib/server/env";
import { appOrigin, json, readBody } from "@/lib/server/http";
import { MIN_CENTS, PRICE_CENTS, couponFor, discountedCents, stripe, stripeLocale } from "@/lib/server/stripe";
import { checkPromo, isPremium, userFromRequest } from "@/lib/server/supabase-admin";

/** Stripe Checkout (einmalige Zahlung) starten – optional mit Rabattcode. */
export async function POST(req: Request) {
  if (!paymentsConfigured()) return json({ status: "not_configured" }, 503);

  const user = await userFromRequest(req);
  if (!user) return json({ status: "unauthorized" }, 401);

  const { code, locale } = await readBody<{ code: string; locale: string }>(req);

  try {
    if (await isPremium(user.id)) return json({ status: "already_premium" });

    // Rabattcode erneut auf dem Server prüfen – dem Browser wird nichts geglaubt.
    let couponId: string | undefined;
    let promoCodeId = "";
    if (typeof code === "string" && code.trim()) {
      const result = await checkPromo(user.id, code);
      if (result.status !== "discount") return json(result); // premium (100 %) oder Fehlerstatus
      if (discountedCents(result.percent) < MIN_CENTS) return json({ status: "error" }, 500);
      couponId = await couponFor(result.percent);
      promoCodeId = result.code_id;
    }

    const origin = appOrigin(req);
    const metadata = { user_id: user.id, promo_code_id: promoCodeId };
    const session = await stripe().checkout.sessions.create({
      mode: "payment",
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: "eur",
            unit_amount: PRICE_CENTS,
            product_data: { name: "Habits Premium", description: "Einmalig · unbegrenzte Habits + Statistik" },
          },
        },
      ],
      discounts: couponId ? [{ coupon: couponId }] : undefined,
      // Stripe aktiviert Managed Payments sonst per Default und verlangt dann einen tax_code.
      managed_payments: { enabled: false },
      client_reference_id: user.id,
      customer_email: user.email,
      metadata,
      payment_intent_data: { metadata },
      locale: stripeLocale(locale),
      success_url: `${origin}/premium?status=success&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/premium?status=cancel`,
    });

    return json({ status: "redirect", url: session.url });
  } catch (e) {
    console.error("[checkout]", e);
    return json({ status: "error" }, 500);
  }
}
