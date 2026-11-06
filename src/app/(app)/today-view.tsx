"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { PageHeader, Splash } from "@/components/app-shell";
import { useAuth } from "@/components/auth-provider";
import { useHabits } from "@/components/habit-store";
import { HabitRow } from "@/components/habit-row";
import { InstallBanner } from "@/components/install-button";
import { Card } from "@/components/ui";
import { useToday } from "@/components/use-today";
import { useDescribeDays } from "@/i18n/hooks";
import { useFmt } from "@/i18n/provider";
import { isScheduled, noteFor } from "@/lib/schedule";
import { currentStreak } from "@/lib/stats";

export function TodayView() {
  const { habits, entries, loading, valueOf, toggle, setValue } = useHabits();
  const { user } = useAuth();
  const today = useToday();
  const t = useTranslations("today");
  const fmt = useFmt();
  const describe = useDescribeDays();
  const milestones = useMemo(() => {
    const found = new Set<number>();
    for (const habit of habits) {
      const streak = currentStreak(habit, entries[habit.id] ?? new Map(), today);
      for (const milestone of [30, 100, 365]) if (streak >= milestone) found.add(milestone);
    }
    return [...found].sort((a, b) => a - b);
  }, [habits, entries, today]);

  if (loading) return <Splash />;

  const list = habits.filter((h) => isScheduled(h, today));
  const off = habits.filter((h) => !isScheduled(h, today));
  // halb erledigt zählt 0,5
  const done = list.reduce((sum, h) => sum + valueOf(h.id, today) / 100, 0);
  const total = list.length;
  const pct = total ? done / total : 0;

  return (
    <>
      <PageHeader
        subtitle={fmt.dateLong(today)}
        title={t("title")}
        action={total > 0 ? <ProgressRing value={pct} label={`${fmt.numHalf(done)}/${fmt.num(total)}`} aria={t("progressAria", { done: fmt.numHalf(done), total: fmt.num(total) })} /> : null}
      />
      <InstallBanner />
      {user && <StreakMilestoneNotice userId={user.id} milestones={milestones} />}

      {habits.length === 0 ? (
        <div className="mt-10 flex flex-col items-center text-center">
          <div className="mb-4 text-6xl">🌱</div>
          <h2 className="text-xl font-semibold">{t("emptyTitle")}</h2>
          <p className="mt-1 max-w-xs text-muted">{t("emptyText")}</p>
          <Link href="/habits?neu=1" className="mt-6 inline-flex h-12 items-center rounded-2xl bg-accent-strong px-6 font-semibold text-white">
            {t("emptyCta")}
          </Link>
        </div>
      ) : (
        <>
          {total === 0 ? (
            <p className="mb-3 rounded-2xl bg-surface-2 px-4 py-3 text-center text-sm text-muted">{t("nothingDue")}</p>
          ) : (
            done === total && (
              <p className="mb-3 rounded-2xl bg-accent/10 px-4 py-3 text-center text-sm font-medium text-accent-strong dark:text-accent">
                {t("allDone")}
              </p>
            )
          )}
          <ul className="space-y-2.5">
            {list.map((h) => (
              <HabitRow
                key={h.id}
                habit={h}
                value={valueOf(h.id, today)}
                note={noteFor(h, today)}
                noteLabel={t("noteLabel")}
                dateLabel={t("title")}
                streak={currentStreak(h, entries[h.id] ?? new Map(), today)}
                onTap={() => toggle(h.id, today)}
                onSelect={(v) => setValue(h.id, today, v)}
              />
            ))}
          </ul>
          {total > 0 && <p className="mt-3 text-center text-xs text-muted">{t("longPressHint")}</p>}

          {off.length > 0 && (
            <section className="mt-6">
              <h2 className="mb-2 text-sm font-medium text-muted">{t("dayOff")}</h2>
              <ul className="space-y-1.5">
                {off.map((h) => (
                  <li key={h.id} className="flex items-center gap-2 text-sm text-muted">
                    <span aria-hidden>{h.icon}</span>
                    <span dir="auto" className="truncate">
                      {h.name}
                    </span>
                    <span className="ms-auto shrink-0 text-xs">{describe(h.days)}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </>
  );
}

function StreakMilestoneNotice({ userId, milestones }: { userId: string; milestones: number[] }) {
  const t = useTranslations("milestone");
  const fmt = useFmt();
  const seenKey = `streak-milestones:${userId}`;
  const disabledKey = `streak-milestones-disabled:${userId}`;
  const [milestone, setMilestone] = useState<number | null>(() => {
    try {
      if (localStorage.getItem(disabledKey) === "1") return null;
      const seen = new Set(JSON.parse(localStorage.getItem(seenKey) ?? "[]") as number[]);
      return milestones.find((value) => !seen.has(value)) ?? null;
    } catch {
      return null;
    }
  });

  const showNext = useCallback(
    (exclude?: number) => {
      try {
        if (localStorage.getItem(disabledKey) === "1") {
          setMilestone(null);
          return;
        }
        const seen = new Set(JSON.parse(localStorage.getItem(seenKey) ?? "[]") as number[]);
        const next = milestones.find((value) => value !== exclude && !seen.has(value));
        if (next === undefined) {
          setMilestone(null);
          return;
        }
        seen.add(next);
        localStorage.setItem(seenKey, JSON.stringify([...seen]));
        setMilestone(next);
      } catch {
        setMilestone(null);
      }
    },
    [disabledKey, milestones, seenKey],
  );

  useEffect(() => {
    if (milestone === null) return;
    try {
      const seen = new Set(JSON.parse(localStorage.getItem(seenKey) ?? "[]") as number[]);
      seen.add(milestone);
      localStorage.setItem(seenKey, JSON.stringify([...seen]));
    } catch {}
  }, [milestone, seenKey]);

  if (milestone === null) return null;

  return (
    <div role="status">
      <Card className="relative mt-3 border-accent/30 bg-accent/5 p-3">
      <button
        type="button"
        aria-label={t("close")}
        onClick={() => showNext(milestone)}
        className="absolute end-3 top-2 text-xl leading-none text-muted"
      >
        ×
      </button>
      <p className="pe-8 font-semibold">🎉 {t("title", { days: fmt.num(milestone) })}</p>
      <p className="mt-1 text-sm text-muted">{t("message", { days: fmt.num(milestone) })}</p>
      <button
        type="button"
        onClick={() => {
          try {
            localStorage.setItem(disabledKey, "1");
          } catch {}
          setMilestone(null);
        }}
        className="mt-2 text-xs font-medium text-muted underline underline-offset-2"
      >
        {t("never")}
      </button>
      </Card>
    </div>
  );
}

function ProgressRing({ value, label, aria }: { value: number; label: string; aria: string }) {
  const r = 22;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative size-14 shrink-0" role="img" aria-label={aria}>
      {/* Ring läuft bei RTL gegen den Uhrzeigersinn */}
      <svg viewBox="0 0 56 56" className="size-14 -rotate-90 rtl:-scale-y-100">
        <circle cx="28" cy="28" r={r} fill="none" stroke="var(--border)" strokeWidth="6" />
        <circle
          cx="28"
          cy="28"
          r={r}
          fill="none"
          stroke="var(--accent)"
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - value)}
          className="transition-[stroke-dashoffset] duration-500"
        />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center text-xs font-bold tabular-nums">{label}</span>
    </div>
  );
}
