"use client";

import { createContext, use, useEffect, useState, type ReactNode } from "react";

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

type InstallState = {
  /** Läuft schon als installierte App (ohne Browserleiste) */
  standalone: boolean;
  /** iPhone/iPad: Installation nur über Safari "Teilen → Zum Home-Bildschirm" */
  ios: boolean;
  /** Chrome/Edge/Android: Installationsdialog verfügbar */
  canPrompt: boolean;
  install: () => Promise<void>;
};

const InstallContext = createContext<InstallState>({
  standalone: false,
  ios: false,
  canPrompt: false,
  install: async () => {},
});

// Das Event kann feuern, bevor React fertig ist – daher sofort beim Laden des Moduls abfangen.
let earlyPrompt: BeforeInstallPromptEvent | null = null;
if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    earlyPrompt = e as BeforeInstallPromptEvent;
  });
}

export function PwaProvider({ children }: { children: ReactNode }) {
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [standalone, setStandalone] = useState(false);
  const [ios, setIos] = useState(false);

  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect -- Browserwerte existieren erst nach dem Mount */
    setDeferred(earlyPrompt);
    setStandalone(
      window.matchMedia("(display-mode: standalone)").matches ||
        (navigator as Navigator & { standalone?: boolean }).standalone === true,
    );
    setIos(
      /iPad|iPhone|iPod/.test(navigator.userAgent) ||
        (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1),
    );
    /* eslint-enable react-hooks/set-state-in-effect */

    const onPrompt = (e: Event) => {
      e.preventDefault();
      earlyPrompt = e as BeforeInstallPromptEvent;
      setDeferred(earlyPrompt);
    };
    const onInstalled = () => {
      earlyPrompt = null;
      setDeferred(null);
      setStandalone(true);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);

    // Service Worker nur im Produktivbetrieb, damit im Dev-Modus nichts veraltet aus dem Cache kommt.
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
      navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch(() => {});
    }

    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  const install = async () => {
    if (!deferred) return;
    await deferred.prompt();
    await deferred.userChoice;
    earlyPrompt = null;
    setDeferred(null);
  };

  return (
    <InstallContext value={{ standalone, ios, canPrompt: deferred !== null, install }}>
      {children}
    </InstallContext>
  );
}

export function useInstall() {
  return use(InstallContext);
}
