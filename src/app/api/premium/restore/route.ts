import { finalizePaypalOrder, paypalConfigured } from "@/lib/server/paypal";
import { json } from "@/lib/server/http";
import { isPremium, paypalOrdersForUser, userFromRequest } from "@/lib/server/supabase-admin";

export async function POST(req: Request) {
  if (!paypalConfigured()) return json({ status: "not_configured" }, 503);
  const user = await userFromRequest(req);
  if (!user) return json({ status: "unauthorized" }, 401);

  try {
    if (await isPremium(user.id)) return json({ premium: true });
    const orders = await paypalOrdersForUser(user.id);
    for (const order of orders) {
      if (await finalizePaypalOrder(order.paypal_order_id, user.id)) return json({ premium: true });
    }
    return json({ premium: false });
  } catch (error) {
    console.error("[premium:restore]", error);
    return json({ status: "error" }, 500);
  }
}
