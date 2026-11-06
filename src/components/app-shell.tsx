"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useSyncExternalStore, type ReactNode } from "react";
import { useDocumentTitle } from "@/i18n/hooks";
import { PAYPAL_ME_URL } from "@/lib/config";
import { useAuth } from "./auth-provider";
import { HabitStoreProvider, useHabits } from "./habit-store";
import { cn, Spinner } from "./ui";

function subscribeOnline(cb: () => void) {
  window.addEventListener("online", cb);
  window.addEventListener("offline", cb);
  return () => {
    window.removeEventListener("online", cb);
    window.removeEventListener("offline", cb);
  };
}

export function useOnline() {
  return useSyncExternalStore(
    subscribeOnline,
    () => navigator.onLine,
    () => true,
  );
}

export function Splash() {
  return (
    <div className="flex min-h-dvh items-center justify-center">
      <Spinner className="size-6 text-accent" />
    </div>
  );
}

/** Schützt alle App-Seiten: ohne Anmeldung geht es zum Login. */
export function AppShell({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !user) router.replace("/login");
  }, [loading, user, router]);

  if (loading || !user) return <Splash />;

  return (
    <HabitStoreProvider userId={user.id}>
      <div className="mx-auto flex min-h-dvh max-w-xl flex-col">
        <StatusBar />
        <main className="flex-1 px-4 pb-8">{children}</main>
        <SupportFooter />
        <BottomNav />
      </div>
    </HabitStoreProvider>
  );
}

function SupportFooter() {
  const t = useTranslations("support");
  return (
    <footer className="px-4 pb-28 text-center text-xs text-muted">
      <a href={PAYPAL_ME_URL} target="_blank" rel="noopener noreferrer" className="underline decoration-border underline-offset-4 hover:text-text">
        {t("link")}
      </a>
    </footer>
  );
}

function StatusBar() {
  const online = useOnline();
  const t = useTranslations();
  const { pendingCount, error } = useHabits();
  if (online && pendingCount === 0 && !error) return null;
  const text = !online
    ? pendingCount
      ? t("status.offlinePending", { count: pendingCount })
      : t("status.offline")
    : pendingCount > 0 && error !== "migration"
      ? t("status.syncing", { count: pendingCount })
      : error === "migration"
        ? t("errors.migration")
        : t("status.syncFailed");
  return (
    <div className="safe-top sticky top-0 z-30 px-4 pt-2">
      <div className="rounded-2xl bg-surface-2 px-4 py-2 text-center text-xs text-muted">{text}</div>
    </div>
  );
}

const NAV = [
  { href: "/", key: "today", icon: "M5 12.5l4.5 4.5L19 7.5" },
  { href: "/kalender", key: "calendar", icon: "M7 3v3M17 3v3M4 9h16M5 5h14a1 1 0 011 1v13a1 1 0 01-1 1H5a1 1 0 01-1-1V6a1 1 0 011-1z" },
  { href: "/statistik", key: "stats", icon: "M4 20V10M10 20V4M16 20v-7M22 20H2" },
  { href: "/habits", key: "habits", icon: "M4 6h16M4 12h16M4 18h10" },
  { href: "/profil", key: "profile", icon: "M12 12a4 4 0 100-8 4 4 0 000 8zM4 21a8 8 0 0116 0" },
] as const;

function BottomNav() {
  const path = usePathname();
  const t = useTranslations("nav");
  return (
    <nav className="safe-bottom fixed inset-x-0 bottom-0 z-40 border-t border-border bg-surface/90 backdrop-blur-lg">
      {/* flex-Reihe spiegelt sich bei RTL automatisch */}
      <ul className="mx-auto flex max-w-xl justify-around px-2">
        {NAV.map((item) => {
          const active = item.href === "/" ? path === "/" : path.startsWith(item.href);
          return (
            <li key={item.href} className="min-w-0 flex-1">
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex flex-col items-center gap-1 py-2.5 text-[10px] font-medium transition",
                  active ? "text-accent-strong dark:text-accent" : "text-muted",
                )}
              >
                <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth={active ? 2.4 : 1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <path d={item.icon} />
                </svg>
                <span className="max-w-full whitespace-nowrap px-0.5">{t(item.key)}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

export function PageHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
  useDocumentTitle(title);
  return (
    <header className="safe-top flex items-end justify-between gap-3 pb-4 pt-6">
      <div className="min-w-0">
        {subtitle && <p className="text-sm font-medium text-muted">{subtitle}</p>}
        <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
      </div>
      {action}
    </header>
  );
}
