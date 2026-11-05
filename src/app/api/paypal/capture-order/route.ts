import { capturePaypalOrder, finalizePaypalOrder, getPaypalOrder, paypalConfigured } from "@/lib/server/paypal";
import { json, readBody } from "@/lib/server/http";
import { paypalOrderRecord, userFromRequest } from "@/lib/server/supabase-admin";

const ORDER_ID = /^[A-Z0-9-]{8,64}$/;

export async function POST(req: Request) {
  if (!paypalConfigured()) return json({ status: "not_configured" }, 503);
  const user = await userFromRequest(req);
  if (!user) return json({ status: "unauthorized" }, 401);

  const { orderId } = await readBody<{ orderId: string }>(req);
  if (typeof orderId !== "string" || !ORDER_ID.test(orderId)) return json({ status: "invalid" }, 400);

  try {
    const record = await paypalOrderRecord(orderId);
    if (!record || record.user_id !== user.id) return json({ status: "invalid" }, 404);

    const order = await getPaypalOrder(orderId);
    if (order.status === "APPROVED") await capturePaypalOrder(orderId);
    else if (order.status !== "COMPLETED") return json({ status: "not_approved" }, 409);

    if (!(await finalizePaypalOrder(orderId, user.id, false))) return json({ status: "payment_not_verified" }, 400);
    return json({ status: "completed" });
  } catch (error) {
    console.error("[paypal:capture-order]", error);
    return json({ status: "error" }, 500);
  }
}
