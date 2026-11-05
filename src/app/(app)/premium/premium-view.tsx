"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { PageHeader, Splash, useOnline } from "@/components/app-shell";
import { usePremium, type PromoStatus } from "@/components/premium-provider";
import { Alert, Button, Card, cn } from "@/components/ui";
import { useLocaleState } from "@/i18n/provider";
import { isDemo } from "@/lib/demo";
import { FREE_HABIT_LIMIT, PAYPAL_ME_URL, PREMIUM_PRICE_EUR, STRIPE_CHECKOUT_ENABLED } from "@/lib/types";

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
  const { isPremium, ready, redeemCode, startCheckout, restore } = usePremium();
  const online = useOnline();

  const [code, setCode] = useState("");
  const [discount, setDiscount] = useState<{ code: string; percent: number; priceEur: number } | null>(null);
  const [msg, setMsg] = useState<Msg>(null);
  const [checking, setChecking] = useState(false);
  const [buying, setBuying] = useState(false);
  const [returnState, setReturnState] = useState<"success" | "slow" | "cancel" | null>(null);
  const handledReturn = useRef(false);

  // Rücksprung von Stripe: ?status=success&session_id=… oder ?status=cancel
  useEffect(() => {
    if (handledReturn.current) return;
    handledReturn.current = true;
    const params = new URLSearchParams(window.location.search);
    const status = params.get("status");
    const sessionId = params.get("session_id") ?? undefined;
    window.history.replaceState(null, "", "/premium");
    if (status === "cancel") {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- URL ist erst im Browser bekannt
      setReturnState("cancel");
    } else if (status === "success") {
      setReturnState("success");
      // Der Webhook kann ein paar Sekunden brauchen – solange direkt bei Stripe nachfragen
      void (async () => {
        for (let i = 0; i < 6; i++) {
          if ((await restore(sessionId)) === true) return;
          await new Promise((r) => setTimeout(r, 2000));
        }
        setReturnState("slow");
      })();
    }
  }, [restore]);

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

  async function buy() {
    setBuying(true);
    setMsg(null);
    try {
      const r = await startCheckout(discount?.code ?? null, locale);
      if (r.status === "redirect" && r.url) {
        window.location.href = r.url; // weiter zu Stripe Checkout
        return;
      }
      if (r.status !== "premium") show(r.status as PromoStatus);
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

      {returnState === "success" && <Alert kind="success">{t("success")}</Alert>}
      {returnState === "slow" && <Alert kind="info">{t("successSlow")}</Alert>}
      {returnState === "cancel" && <Alert kind="info">{t("cancelled")}</Alert>}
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

        {STRIPE_CHECKOUT_ENABLED && (
          <>
            <Button className="mt-6 w-full" onClick={buy} loading={buying} disabled={!online}>
              {buying ? t("redirecting") : t("buy", { price: fmt.price(price) })}
            </Button>
            {!online && <p className="mt-2 text-center text-xs text-muted">{t("offline")}</p>}
            <p className="mt-3 text-center text-xs text-muted">{t("securePayment")}</p>
          </>
        )}

        <a
          href={PAYPAL_ME_URL}
          target="_blank"
          rel="noopener noreferrer"
          className={cn(
            "flex h-12 w-full items-center justify-center rounded-2xl px-5 text-[15px] font-semibold transition active:scale-[0.98]",
            STRIPE_CHECKOUT_ENABLED
              ? "mt-4 border border-border bg-surface text-text hover:bg-surface-2"
              : "mt-6 bg-accent-strong text-white hover:brightness-110",
          )}
        >
          {t("paypalButton", { price: fmt.price(PREMIUM_PRICE_EUR) })}
        </a>
        <p className="mt-3 text-center text-xs text-muted">{t("paypalHint", { hours: fmt.num(24) })}</p>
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
