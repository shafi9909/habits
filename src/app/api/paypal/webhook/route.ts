import { finalizePaypalOrder, paypalConfigured, verifyPaypalWebhook } from "@/lib/server/paypal";
import { serverEnv } from "@/lib/server/env";
import { json } from "@/lib/server/http";
import { paypalOrderRecord } from "@/lib/server/supabase-admin";

type CaptureEvent = {
  id?: string;
  event_type?: string;
  resource?: {
    id?: string;
    status?: string;
    amount?: { currency_code?: string; value?: string };
    supplementary_data?: { related_ids?: { order_id?: string } };
  };
};

export async function POST(req: Request) {
  if (!paypalConfigured() || !serverEnv.paypalWebhookId) return json({ error: "not_configured" }, 503);

  let event: CaptureEvent;
  try {
    event = (await req.json()) as CaptureEvent;
  } catch {
    return json({ error: "invalid_body" }, 400);
  }

  try {
    if (!(await verifyPaypalWebhook(event, req.headers))) {
      return json({ error: "invalid_signature" }, 400);
    }
    if (event.event_type !== "PAYMENT.CAPTURE.COMPLETED") return json({ received: true });

    const capture = event.resource;
    const orderId = capture?.supplementary_data?.related_ids?.order_id;
    if (
      !capture?.id ||
      capture.status !== "COMPLETED" ||
      capture.amount?.currency_code !== "EUR" ||
      !orderId
    ) {
      return json({ error: "invalid_capture" }, 400);
    }

    const record = await paypalOrderRecord(orderId);
    if (
      !record ||
      record.currency !== "EUR" ||
      !/^\d+(?:\.\d{1,2})?$/.test(capture.amount.value ?? "") ||
      Number(capture.amount.value) !== Number(record.amount)
    ) {
      return json({ error: "payment_mismatch" }, 400);
    }
    if (!(await finalizePaypalOrder(orderId, undefined, true, capture.id))) {
      return json({ error: "payment_not_verified" }, 400);
    }
    return json({ received: true });
  } catch (error) {
    console.error("[paypal:webhook]", error);
    return json({ error: "server_error" }, 500);
  }
}
