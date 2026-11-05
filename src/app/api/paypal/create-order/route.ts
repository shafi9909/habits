import { isLocale } from "@/i18n/config";
import { discountedCents, MIN_CENTS, paypalConfigured, PRICE_CENTS, createPaypalOrder } from "@/lib/server/paypal";
import { json, readBody } from "@/lib/server/http";
import { recordPaypalOrder, checkPromo, isPremium, userFromRequest } from "@/lib/server/supabase-admin";

export async function POST(req: Request) {
  if (!paypalConfigured()) return json({ status: "not_configured" }, 503);
  const user = await userFromRequest(req);
  if (!user) return json({ status: "unauthorized" }, 401);

  const { code, locale } = await readBody<{ code: string | null; locale: string }>(req);
  if (await isPremium(user.id)) return json({ status: "already_premium" });

  try {
    let amountCents = PRICE_CENTS;
    let promoCodeId: string | null = null;
    if (typeof code === "string" && code.trim()) {
      const promo = await checkPromo(user.id, code);
      if (promo.status !== "discount") return json(promo);
      amountCents = discountedCents(promo.percent);
      if (amountCents < MIN_CENTS) return json({ status: "error" }, 500);
      promoCodeId = promo.code_id;
    }

    const orderId = await createPaypalOrder(user.id, promoCodeId, amountCents);
    await recordPaypalOrder({
      paypal_order_id: orderId,
      user_id: user.id,
      amount: amountCents / 100,
      currency: "EUR",
      promo_code_id: promoCodeId,
      locale: isLocale(locale) ? locale : "de",
      created_at: new Date().toISOString(),
    });
    return json({ status: "created", orderId });
  } catch (error) {
    console.error("[paypal:create-order]", error);
    return json({ status: "error" }, 500);
  }
}
