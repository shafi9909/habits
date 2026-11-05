"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { useInstall } from "./pwa";
import { Button, Sheet } from "./ui";

const b = (chunks: React.ReactNode) => <b>{chunks}</b>;

/** "App installieren": Android/Chrome öffnet den Installationsdialog, iPhone bekommt eine Anleitung. */
export function InstallButton({ className }: { className?: string }) {
  const { standalone, ios, canPrompt, install } = useInstall();
  const [help, setHelp] = useState(false);
  const t = useTranslations("install");
  const tc = useTranslations("common");

  if (standalone) return null;

  return (
    <>
      <Button variant="primary" className={className} onClick={() => (canPrompt ? install() : setHelp(true))}>
        <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M12 3v12M7 10l5 5 5-5M5 21h14" />
        </svg>
        {t("button")}
      </Button>
      <Sheet open={help} onClose={() => setHelp(false)} title={t("title")}>
        {ios ? (
          <ol className="list-decimal space-y-3 ps-5 text-[15px]">
            <li>{t.rich("ios1", { b })}</li>
            <li>
              {t.rich("ios2", { b })}{" "}
              <svg viewBox="0 0 24 24" className="inline size-5 align-text-bottom text-accent-strong" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-label={t("ios2Icon")}>
                <path d="M12 3v12M8 7l4-4 4 4M6 11H5a1 1 0 00-1 1v8a1 1 0 001 1h14a1 1 0 001-1v-8a1 1 0 00-1-1h-1" />
              </svg>
            </li>
            <li>{t.rich("ios3", { b })}</li>
          </ol>
        ) : (
          <div className="space-y-3 text-[15px]">
            <p>{t.rich("android", { b })}</p>
            <p className="text-sm text-muted">{t("androidHint")}</p>
          </div>
        )}
        <Button variant="secondary" className="mt-6 w-full" onClick={() => setHelp(false)}>
          {tc("understood")}
        </Button>
      </Sheet>
    </>
  );
}

const DISMISS_KEY = "install-banner-dismissed";

export function InstallBanner() {
  const { standalone } = useInstall();
  const t = useTranslations("install");
  const [hidden, setHidden] = useState(() => {
    try {
      return localStorage.getItem(DISMISS_KEY) === "1";
    } catch {
      return false;
    }
  });
  if (standalone || hidden) return null;
  return (
    <div className="mb-4 flex items-center gap-3 rounded-3xl bg-accent/10 p-3 ps-4">
      <p className="flex-1 text-sm">{t.rich("banner", { b })}</p>
      <InstallButton className="h-10 px-3 text-sm" />
      <button
        aria-label={t("hideBanner")}
        className="p-1 text-muted"
        onClick={() => {
          try {
            localStorage.setItem(DISMISS_KEY, "1");
          } catch {}
          setHidden(true);
        }}
      >
        ✕
      </button>
    </div>
  );
}
