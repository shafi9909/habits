"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { PageHeader, Splash } from "@/components/app-shell";
import { useHabits } from "@/components/habit-store";
import { HabitRow } from "@/components/habit-row";
import { cn } from "@/components/ui";
import { useToday } from "@/components/use-today";
import { useFmt } from "@/i18n/provider";
import { addDays, daysInMonth, fromKey, toKey } from "@/lib/dates";
import { isScheduled, noteFor, weekdayOf } from "@/lib/schedule";

export function CalendarView() {
  const { habits, loading, valueOf, toggle, setValue } = useHabits();
  const today = useToday();
  const t = useTranslations("calendar");
  const fmt = useFmt();
  const [month, setMonth] = useState(() => {
    const d = fromKey(today);
    return { y: d.getFullYear(), m: d.getMonth() };
  });
  const [selected, setSelected] = useState(today);

  if (loading) return <Splash />;

  const first = new Date(month.y, month.m, 1);
  const earliestSelectable = addDays(today, -7);
  const offset = (first.getDay() + 6) % 7; // Montag zuerst
  const count = daysInMonth(month.y, month.m);
  const cells: (string | null)[] = [
    ...Array<null>(offset).fill(null),
    ...Array.from({ length: count }, (_, i) => toKey(new Date(month.y, month.m, i + 1))),
  ];
  const isCurrentMonth = today.startsWith(toKey(first).slice(0, 7));

  const shift = (n: number) =>
    setMonth(({ y, m }) => {
      const d = new Date(y, m + n, 1);
      return { y: d.getFullYear(), m: d.getMonth() };
    });

  // Anteil der an diesem Tag fälligen Habits (halb erledigt zählt 0,5)
  const ratio = (day: string) => {
    const due = habits.filter((h) => isScheduled(h, day));
    if (due.length === 0) return 0;
    return due.reduce((s, h) => s + valueOf(h.id, day) / 100, 0) / due.length;
  };

  const dueSelected = habits.filter((h) => isScheduled(h, selected));
  const selectedDone = dueSelected.reduce((s, h) => s + valueOf(h.id, selected) / 100, 0);
  const weekdayName = fmt.weekdayLong(weekdayOf(selected));
  const selectedLabel = selected === today ? t("today") : fmt.dateLong(selected);

  return (
    <>
      <PageHeader title={t("title")} subtitle={t("subtitle")} />

      <div className="rounded-3xl border border-border bg-surface p-4">
        <div className="mb-3 flex items-center justify-between">
          <button className="rounded-xl p-2 text-muted hover:bg-surface-2" aria-label={t("prevMonth")} onClick={() => shift(-1)}>
            <Chevron dir="back" />
          </button>
          <h2 className="font-semibold capitalize">{fmt.monthYear(first)}</h2>
          <button
            className="rounded-xl p-2 text-muted hover:bg-surface-2 disabled:opacity-30"
            aria-label={t("nextMonth")}
            onClick={() => shift(1)}
            disabled={isCurrentMonth}
          >
            <Chevron dir="forward" />
          </button>
        </div>

        {/* Raster spiegelt sich bei RTL automatisch: Montag steht dann rechts */}
        <div className="grid grid-cols-7 gap-1 text-center">
          {Array.from({ length: 7 }, (_, d) => (
            <div key={d} className="truncate pb-1 text-xs font-medium text-muted">
              {fmt.weekdayGrid(d)}
            </div>
          ))}
          {cells.map((day, i) => {
            if (!day) return <div key={`x${i}`} />;
            const future = day > today;
            const tooOld = day < earliestSelectable;
            const r = ratio(day);
            const sel = day === selected;
            return (
              <button
                key={day}
                disabled={future || tooOld}
                onClick={() => setSelected(day)}
                aria-label={t("dayAria", { date: fmt.dateLong(day), percent: fmt.percent(Math.round(r * 100)) })}
                aria-pressed={sel}
                className={cn(
                  "relative flex aspect-square items-center justify-center rounded-xl text-sm font-medium tabular-nums transition disabled:opacity-30",
                  sel && "ring-2 ring-text",
                  day === today && !sel && "ring-2 ring-accent",
                )}
                style={
                  r > 0
                    ? {
                        backgroundColor: `color-mix(in srgb, var(--accent) ${Math.round(20 + r * 80)}%, transparent)`,
                        color: r > 0.5 ? "white" : undefined,
                      }
                    : { backgroundColor: "var(--surface-2)" }
                }
              >
                {fmt.num(fromKey(day).getDate())}
              </button>
            );
          })}
        </div>
        <p className="mt-3 text-xs text-muted">{t("backfillHint")}</p>
      </div>

      <section className="mt-6">
        <div className="mb-3 flex items-baseline justify-between gap-2">
          <h2 className="text-lg font-semibold">{selectedLabel}</h2>
          {dueSelected.length > 0 && (
            <span className="shrink-0 text-sm text-muted tabular-nums">
              {t("doneOf", { done: fmt.numHalf(selectedDone), total: fmt.num(dueSelected.length) })}
            </span>
          )}
        </div>
        {habits.length === 0 ? (
          <p className="text-muted">{t("noHabits")}</p>
        ) : dueSelected.length === 0 ? (
          <p className="text-muted">{t("nothingPlanned", { weekday: weekdayName })}</p>
        ) : (
          <ul className="space-y-2.5">
            {dueSelected.map((h) => (
              <HabitRow
                key={h.id}
                habit={h}
                value={valueOf(h.id, selected)}
                note={noteFor(h, selected)}
                noteLabel={weekdayName}
                dateLabel={selectedLabel}
                onTap={() => toggle(h.id, selected)}
                onSelect={(v) => setValue(h.id, selected, v)}
              />
            ))}
          </ul>
        )}
      </section>
    </>
  );
}

/** "zurück"/"vor" – zeigt bei RTL automatisch in die andere Richtung */
function Chevron({ dir }: { dir: "back" | "forward" }) {
  return (
    <svg viewBox="0 0 24 24" className="size-5 rtl:-scale-x-100" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={dir === "back" ? "M15 6l-6 6 6 6" : "M9 6l6 6-6 6"} />
    </svg>
  );
}
