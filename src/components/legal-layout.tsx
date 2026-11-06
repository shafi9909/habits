import Link from "next/link";
import type { ReactNode } from "react";

export function LegalLayout({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main lang="de" dir="ltr" className="mx-auto min-h-dvh w-full max-w-3xl px-5 py-10 sm:px-8">
      <header className="mb-8 flex items-center justify-between gap-4">
        <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
        <Link href="/login" className="shrink-0 text-sm font-medium text-accent-strong underline underline-offset-2 dark:text-accent">
          Zur Anmeldung
        </Link>
      </header>
      <article className="space-y-7 leading-7 text-text">{children}</article>
      <footer className="mt-10 border-t border-border pt-5 text-sm text-muted">
        <Link href="/impressum" className="underline underline-offset-2">Impressum</Link>
        <span className="px-3">·</span>
        <Link href="/datenschutz" className="underline underline-offset-2">Datenschutzerklärung</Link>
      </footer>
    </main>
  );
}

export function LegalSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-2">
      <h2 className="text-xl font-semibold">{title}</h2>
      {children}
    </section>
  );
}
