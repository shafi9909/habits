import "server-only";
import nodemailer from "nodemailer";
import { PREMIUM_PRICE_EUR } from "@/lib/types";
import { isLocale, type Locale } from "@/i18n/config";
import { serverEnv, paymentsConfigured } from "./env";
import {
  claimPremiumEmail,
  grantPremium,
  paypalOrderRecord,
  removePremiumEmailClaim,
  setPaypalOrderCaptured,
  supabaseAdmin,
} from "./supabase-admin";

export const PRICE_CENTS = Math.round(PREMIUM_PRICE_EUR * 100);
export const MIN_CENTS = 50;
export const discountedCents = (percent: number) => Math.round((PRICE_CENTS * (100 - percent)) / 100);

const apiBase = () =>
  serverEnv.paypalEnv === "live" ? "https://api-m.paypal.com" : "https://api-m.sandbox.paypal.com";

export const paypalConfigured = () => paymentsConfigured();

export type PaypalAmount = { currency_code?: string; value?: string };
export type PaypalCapture = { id?: string; status?: string; amount?: PaypalAmount };
export type PaypalOrder = {
  id?: string;
  status?: string;
  purchase_units?: Array<{
    custom_id?: string;
    reference_id?: string;
    amount?: PaypalAmount;
    payments?: { captures?: PaypalCapture[] };
  }>;
};

let accessToken: { value: string; expiresAt: number } | null = null;

async function paypalToken(): Promise<string> {
  if (accessToken && accessToken.expiresAt > Date.now() + 30_000) return accessToken.value;

  const credentials = Buffer.from(`${serverEnv.paypalClientId}:${serverEnv.paypalClientSecret}`).toString("base64");
  const response = await fetch(`${apiBase()}/v1/oauth2/token`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${credentials}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: "grant_type=client_credentials",
    cache: "no-store",
  });
  if (!response.ok) throw new Error(`PayPal token request failed (${response.status})`);
  const result = (await response.json()) as { access_token?: string; expires_in?: number };
  if (!result.access_token) throw new Error("PayPal did not return an access token");
  accessToken = { value: result.access_token, expiresAt: Date.now() + (result.expires_in ?? 300) * 1000 };
  return result.access_token;
}

async function paypalRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const token = await paypalToken();
  const response = await fetch(`${apiBase()}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
    cache: "no-store",
  });
  if (!response.ok) throw new Error(`PayPal API request failed (${response.status})`);
  return (await response.json()) as T;
}

export async function createPaypalOrder(userId: string, promoCodeId: string | null, amountCents: number) {
  const order = await paypalRequest<PaypalOrder>("/v2/checkout/orders", {
    method: "POST",
    headers: { "PayPal-Request-Id": crypto.randomUUID() },
    body: JSON.stringify({
      intent: "CAPTURE",
      purchase_units: [
        {
          reference_id: promoCodeId ?? "premium",
          custom_id: userId,
          description: "Habits Premium - einmalige Zahlung",
          amount: { currency_code: "EUR", value: (amountCents / 100).toFixed(2) },
        },
      ],
      application_context: { brand_name: "Habits", user_action: "PAY_NOW" },
    }),
  });
  if (!order.id) throw new Error("PayPal did not return an order ID");
  return order.id;
}

export async function getPaypalOrder(orderId: string): Promise<PaypalOrder> {
  return paypalRequest<PaypalOrder>(`/v2/checkout/orders/${encodeURIComponent(orderId)}`);
}

export async function capturePaypalOrder(orderId: string): Promise<PaypalOrder> {
  return paypalRequest<PaypalOrder>(`/v2/checkout/orders/${encodeURIComponent(orderId)}/capture`, {
    method: "POST",
    headers: { "PayPal-Request-Id": `capture-${orderId}` },
    body: "{}",
  });
}

function amountMatches(amount: PaypalAmount | undefined, expectedCents: number): boolean {
  if (!amount || amount.currency_code !== "EUR" || !amount.value || !/^\d+(?:\.\d{1,2})?$/.test(amount.value)) return false;
  return Math.round(Number(amount.value) * 100) === expectedCents;
}

export function validCompletedOrder(
  order: PaypalOrder,
  record: NonNullable<Awaited<ReturnType<typeof paypalOrderRecord>>>,
  expectedCaptureId?: string,
) {
  if (order.id !== record.paypal_order_id || order.status !== "COMPLETED" || record.currency !== "EUR") return false;
  const unit = order.purchase_units?.[0];
  if (
    !unit ||
    unit.custom_id !== record.user_id ||
    unit.reference_id !== (record.promo_code_id ?? "premium") ||
    !amountMatches(unit.amount, Math.round(Number(record.amount) * 100))
  ) {
    return false;
  }
  return Boolean(
    unit.payments?.captures?.some(
      (capture) =>
        capture.status === "COMPLETED" &&
        (!expectedCaptureId || capture.id === expectedCaptureId) &&
        amountMatches(capture.amount, Math.round(Number(record.amount) * 100)),
    ),
  );
}

export async function verifyPaypalWebhook(event: object, headers: Headers): Promise<boolean> {
  if (!serverEnv.paypalWebhookId) return false;
  const required = {
    auth_algo: headers.get("paypal-auth-algo"),
    cert_url: headers.get("paypal-cert-url"),
    transmission_id: headers.get("paypal-transmission-id"),
    transmission_sig: headers.get("paypal-transmission-sig"),
    transmission_time: headers.get("paypal-transmission-time"),
  };
  if (Object.values(required).some((value) => !value)) return false;

  const result = await paypalRequest<{ verification_status?: string }>("/v1/notifications/verify-webhook-signature", {
    method: "POST",
    body: JSON.stringify({
      ...required,
      webhook_id: serverEnv.paypalWebhookId,
      webhook_event: event,
    }),
  });
  return result.verification_status === "SUCCESS";
}

export async function sendPremiumConfirmation(orderId: string, userId: string, amount: number, localeValue: string): Promise<void> {
  if (!serverEnv.smtpUser || !serverEnv.smtpPass) throw new Error("SMTP_USER and SMTP_PASS are required to send purchase confirmations");

  const { data, error: userError } = await supabaseAdmin().auth.admin.getUserById(userId);
  if (userError) throw userError;
  if (!data.user?.email) throw new Error(`No email address is associated with buyer ${userId}`);
  if (!(await claimPremiumEmail(orderId))) return;

  const locale: Locale = isLocale(localeValue) ? localeValue : "de";
  const text = {
    de: ["Premium ist freigeschaltet", `Danke für deinen Kauf! Habits Premium ist jetzt für dein Konto aktiviert. Bezahlt: ${amount.toFixed(2)} EUR.`],
    en: ["Premium is unlocked", `Thanks for your purchase! Habits Premium is now enabled for your account. Paid: EUR ${amount.toFixed(2)}.`],
    fa: ["نسخهٔ پریمیوم فعال شد", `از خرید شما سپاسگزاریم! نسخهٔ پریمیوم Habits برای حساب شما فعال شد. مبلغ پرداخت‌شده: ${amount.toFixed(2)} یورو.`],
    fr: ["Premium est activé", `Merci pour ton achat ! Habits Premium est maintenant activé pour ton compte. Montant payé : ${amount.toFixed(2)} EUR.`],
    ar: ["تم تفعيل النسخة المميزة", `شكرًا على شرائك! تم تفعيل النسخة المميزة من Habits لحسابك. المبلغ المدفوع: ${amount.toFixed(2)} يورو.`],
  }[locale];

  const transport = nodemailer.createTransport({
    host: "smtp.gmail.com",
    port: 465,
    secure: true,
    auth: { user: serverEnv.smtpUser, pass: serverEnv.smtpPass },
  });
  try {
    await transport.sendMail({
      from: `"Habits" <${serverEnv.smtpUser}>`,
      to: data.user.email,
      subject: text[0],
      text: text[1],
      messageId: `<paypal-${orderId}@habits>`,
    });
  } catch (error) {
    await removePremiumEmailClaim(orderId);
    throw error;
  }
  const { error: updateError } = await supabaseAdmin()
    .from("premium_email_notifications")
    .update({ sent_at: new Date().toISOString() })
    .eq("order_id", orderId);
  if (updateError) throw updateError;
}

export async function finalizePaypalOrder(
  orderId: string,
  expectedUserId?: string,
  emailFailureIsFatal = true,
  expectedCaptureId?: string,
): Promise<boolean> {
  const record = await paypalOrderRecord(orderId);
  if (!record || (expectedUserId && record.user_id !== expectedUserId)) return false;

  const order = await getPaypalOrder(orderId);
  if (!validCompletedOrder(order, record, expectedCaptureId)) return false;

  await grantPremium(record.user_id, `paypal:${orderId}`, record.promo_code_id);
  await setPaypalOrderCaptured(orderId);
  if (emailFailureIsFatal) {
    await sendPremiumConfirmation(orderId, record.user_id, Number(record.amount), record.locale);
  } else {
    try {
      await sendPremiumConfirmation(orderId, record.user_id, Number(record.amount), record.locale);
    } catch (error) {
      console.error("[paypal:confirmation-email]", error);
    }
  }
  return true;
}
