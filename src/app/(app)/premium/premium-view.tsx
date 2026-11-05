"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";
import { useState } from "react";
import { PayPalButtons, PayPalScriptProvider } from "@paypal/react-paypal-js";
import { PageHeader, Splash, useOnline } from "@/components/app-shell";
import { usePremium, type PromoStatus } from "@/components/premium-provider";
import { Alert, Button, Card } from "@/components/ui";
import { useLocaleState } from "@/i18n/provider";
import { isDemo } from "@/lib/demo";
import { FREE_HABIT_LIMIT, PREMIUM_PRICE_EUR } from "@/lib/types";

type Msg = { kind: "error" | "success" | "info"; text: string } | null;

/** Server-Status → Übersetzungsschlüssel in "premium" */
const STATUS_KEY: Partial<Record<PromoStatus, string>> = {
  invalid: "promoInvalid",
  expired: "promoExpired",
  used_up: "promoUsedUp",
  already_redeemed: "promoAlreadyRedeemed",
  rate_limited: "promoRateLimited",
  already_premium: "alreadyPremium",
  not_configured: "notConfigured",
  premium: "promoPremium",
};

export function PremiumView() {
  const t = useTranslations("premium");
  const { fmt, locale } = useLocaleState();
  const { isPremium, ready, redeemCode, createOrder, captureOrder } = usePremium();
  const online = useOnline();

  const [code, setCode] = useState("");
  const [discount, setDiscount] = useState<{ code: string; percent: number; priceEur: number } | null>(null);
  const [msg, setMsg] = useState<Msg>(null);
  const [checking, setChecking] = useState(false);
  const [buying, setBuying] = useState(false);
  const [returnState, setReturnState] = useState(false);
  const paypalClientId = process.env.NEXT_PUBLIC_PAYPAL_CLIENT_ID;

  if (!ready) return <Splash />;

  const show = (status: PromoStatus, extra?: { percent?: number; priceEur?: number }) => {
    if (status === "discount" && extra?.percent && extra.priceEur !== undefined) {
      setMsg({ kind: "success", text: t("promoDiscount", { percent: fmt.percent(extra.percent), price: fmt.price(extra.priceEur) }) });
      return;
    }
    const key = STATUS_KEY[status] ?? "serverError";
    setMsg({ kind: status === "premium" ? "success" : "error", text: t(key) });
  };

  async function applyCode(e: React.FormEvent) {
    e.preventDefault();
    if (!code.trim()) return;
    setChecking(true);
    setMsg(null);
    try {
      const r = await redeemCode(code);
      if (r.status === "discount") setDiscount({ code: code.trim(), percent: r.percent ?? 0, priceEur: r.priceEur ?? PREMIUM_PRICE_EUR });
      else setDiscount(null);
      show(r.status, r);
    } catch {
      show("error");
    } finally {
      setChecking(false);
    }
  }

  async function buyDemo() {
    setBuying(true);
    setMsg(null);
    try {
      const r = await createOrder(discount?.code ?? null, locale);
      if (r.status === "premium") setReturnState(true);
      else show(r.status as PromoStatus);
    } catch {
      show("error");
    }
    setBuying(false);
  }

  if (isPremium) {
    return (
      <>
        <PageHeader title={t("title")} />
        <Card className="text-center">
          <div className="text-5xl">⭐</div>
          <h2 className="mt-2 text-xl font-bold">{t("activeTitle")}</h2>
          <p className="mt-1 text-muted">{t("activeText")}</p>
          {msg?.kind === "success" && (
            <div className="mt-4">
              <Alert kind="success">{msg.text}</Alert>
            </div>
          )}
          <Link href="/" className="mt-5 inline-flex h-12 items-center rounded-2xl bg-accent-strong px-6 font-semibold text-white">
            {t("toApp")}
          </Link>
        </Card>
      </>
    );
  }

  const price = discount ? discount.priceEur : PREMIUM_PRICE_EUR;

  return (
    <>
      <PageHeader title={t("title")} subtitle={t("subtitle")} />

      {returnState && <Alert kind="success">{t("success")}</Alert>}
      {isDemo() && (
        <div className="mt-3">
          <Alert kind="info">{t("demo")}</Alert>
        </div>
      )}

      <Card className="mt-4">
        <div className="flex items-baseline gap-2">
          <span className="text-4xl font-bold tabular-nums">{fmt.price(price)}</span>
          {discount && <span className="text-lg text-muted line-through tabular-nums">{fmt.price(PREMIUM_PRICE_EUR)}</span>}
        </div>
        <p className="text-sm text-muted">{t("priceOnce")}</p>

        <ul className="mt-5 space-y-3 text-[15px]">
          {[
            ["♾️", t("benefitHabits", { limit: fmt.num(FREE_HABIT_LIMIT) })],
            ["📈", t("benefitStats")],
            ["💚", t("benefitSupport")],
          ].map(([icon, text]) => (
            <li key={text} className="flex items-start gap-3">
              <span className="text-xl leading-6" aria-hidden>
                {icon}
              </span>
              <span>{text}</span>
            </li>
          ))}
        </ul>

        {isDemo() ? (
          <Button className="mt-6 w-full" onClick={buyDemo} loading={buying}>
            {t("buy", { price: fmt.price(price) })}
          </Button>
        ) : paypalClientId ? (
          <div className="mt-6">
            <PayPalScriptProvider options={{ clientId: paypalClientId, currency: "EUR", intent: "capture" }}>
              <PayPalButtons
                disabled={!online || buying}
                style={{ layout: "vertical", label: "paypal", shape: "rect" }}
                createOrder={async () => {
                  setBuying(true);
                  setMsg(null);
                  try {
                    const result = await createOrder(discount?.code ?? null, locale);
                    if (result.status === "created" && result.orderId) return result.orderId;
                    show(result.status as PromoStatus);
                    throw new Error(`PayPal order creation failed: ${result.status}`);
                  } finally {
                    setBuying(false);
                  }
                }}
                onApprove={async (data) => {
                  setBuying(true);
                  setMsg(null);
                  try {
                    const result = await captureOrder(data.orderID);
                    if (result.status === "completed") {
                      setReturnState(true);
                    } else {
                      show(result.status as PromoStatus);
                    }
                  } catch {
                    show("error");
                  } finally {
                    setBuying(false);
                  }
                }}
                onError={(error) => {
                  console.error("[paypal:buttons]", error);
                  setBuying(false);
                  show("error");
                }}
              />
            </PayPalScriptProvider>
          </div>
        ) : (
          <div className="mt-6">
            <Alert kind="info">{t("notConfigured")}</Alert>
          </div>
        )}
        {!online && <p className="mt-2 text-center text-xs text-muted">{t("offline")}</p>}
        <p className="mt-3 text-center text-xs text-muted">{t("securePayment")}</p>
      </Card>

      <Card className="mt-4">
        <form onSubmit={applyCode}>
          <label htmlFor="promo" className="mb-1.5 block text-sm font-medium">
            {t("promoLabel")}
          </label>
          <div className="flex gap-2">
            <input
              id="promo"
              dir="ltr"
              value={code}
              onChange={(e) => {
                setCode(e.target.value);
                if (discount) setDiscount(null);
              }}
              maxLength={64}
              autoCapitalize="characters"
              autoComplete="off"
              spellCheck={false}
              placeholder={t("promoPlaceholder")}
              className="h-12 min-w-0 flex-1 rounded-2xl border border-border bg-surface px-4 text-[16px] uppercase tracking-wider outline-none placeholder:normal-case placeholder:tracking-normal placeholder:text-muted/70 focus:border-accent focus:ring-4 focus:ring-accent/15"
            />
            <Button type="submit" variant="secondary" loading={checking} disabled={!online || !code.trim()} className="shrink-0">
              {t("promoApply")}
            </Button>
          </div>
        </form>
        {msg && (
          <div className="mt-3">
            <Alert kind={msg.kind}>{msg.text}</Alert>
          </div>
        )}
        {discount && (
          <button
            type="button"
            className="mt-2 text-xs text-muted underline"
            onClick={() => {
              setDiscount(null);
              setCode("");
              setMsg(null);
            }}
          >
            {t("promoRemove")}
          </button>
        )}
      </Card>
    </>
  );
}
