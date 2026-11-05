"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Bar, BarChart, Cell, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { PageHeader, Splash } from "@/components/app-shell";
import { useHabits } from "@/components/habit-store";
import { HabitIcon } from "@/components/habit-row";
import { usePremium } from "@/components/premium-provider";
import { Card, cn } from "@/components/ui";
import { useToday } from "@/components/use-today";
import { useLocaleState } from "@/i18n/provider";
import { addDays } from "@/lib/dates";
import { bestStreak, countBetween, countInRange, currentStreak, successRate } from "@/lib/stats";
import { RateChart } from "./rate-chart";

const RANGES = [
  { key: "range30", days: 30 },
  { key: "range90", days: 90 },
  { key: "rangeAll", days: null },
] as const;

export function StatsView() {
  const { habits, entries, loading } = useHabits();
  const { isPremium, ready } = usePremium();
  const t = useTranslations("stats");
  const today = useToday();
  const [mode, setMode] = useState<"week" | "month">("week");
  const [range, setRange] = useState<(typeof RANGES)[number]>(RANGES[0]);

  const rate = useMemo(
    () => successRate(habits, entries, today, mode, mode === "week" ? 8 : 6),
    [habits, entries, today, mode],
  );

  // Quote der letzten 30 Tage über alle Habits
  const last30 = useMemo(() => {
    const { done, possible } = countBetween(habits, entries, addDays(today, -29), today);
    return possible ? Math.round((done / possible) * 100) : 0;
  }, [habits, entries, today]);

  const perHabit = useMemo(
    () =>
      habits.map((h) => {
        const days = entries[h.id] ?? new Map<string, number>();
        return {
          id: h.id,
          habit: h,
          name: `${h.icon} ${h.name}`,
          tage: countInRange(days, today, range.days),
          color: h.color,
          current: currentStreak(h, days, today),
          best: bestStreak(h, days),
        };
      }),
    [habits, entries, today, range],
  );

  if (loading || !ready) return <Splash />;

  if (!isPremium) return <Locked />;

  if (habits.length === 0) {
    return (
      <>
        <PageHeader title={t("title")} />
        <p className="mt-8 text-center text-muted">{t("empty")}</p>
      </>
    );
  }

  const topCurrent = Math.max(0, ...perHabit.map((p) => p.current));
  const topBest = Math.max(0, ...perHabit.map((p) => p.best));
  const sortedBars = [...perHabit].sort((a, b) => b.tage - a.tage);

  return <Stats {...{ mode, setMode, range, setRange, rate, last30, perHabit, topCurrent, topBest, sortedBars, habits }} />;
}

function Stats({
  mode,
  setMode,
  range,
  setRange,
  rate,
  last30,
  perHabit,
  topCurrent,
  topBest,
  sortedBars,
  habits,
}: {
  mode: "week" | "month";
  setMode: (m: "week" | "month") => void;
  range: (typeof RANGES)[number];
  setRange: (r: (typeof RANGES)[number]) => void;
  rate: ReturnType<typeof successRate>;
  last30: number;
  perHabit: { id: string; habit: import("@/lib/types").Habit; name: string; tage: number; color: string; current: number; best: number }[];
  topCurrent: number;
  topBest: number;
  sortedBars: { id: string; name: string; tage: number; color: string }[];
  habits: import("@/lib/types").Habit[];
}) {
  const t = useTranslations("stats");
  const { fmt, dir } = useLocaleState();
  const rtl = dir === "rtl";
  const rangeLabel = t(range.key);

  return (
    <>
      <PageHeader title={t("title")} subtitle={t("subtitle")} />

      <div className="grid grid-cols-3 gap-2.5">
        <StatTile value={fmt.percent(last30)} label={t("rate30")} />
        <StatTile value={`🔥 ${fmt.num(topCurrent)}`} label={t("currentStreak")} />
        <StatTile value={`🏆 ${fmt.num(topBest)}`} label={t("bestStreak")} />
      </div>

      <Card className="mt-4">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="font-semibold">{t("rateTitle")}</h2>
          <Segmented
            value={mode}
            onChange={setMode}
            options={[
              { value: "week", label: t("week") },
              { value: "month", label: t("month") },
            ]}
          />
        </div>
        <RateChart data={rate} habits={habits} mode={mode} />
      </Card>

      <Card className="mt-4">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="font-semibold">{t("doneTitle")}</h2>
          <Segmented
            value={range.key}
            onChange={(k) => setRange(RANGES.find((r) => r.key === k)!)}
            options={RANGES.map((r) => ({ value: r.key, label: t(r.key) }))}
          />
        </div>
        {/* SVG in LTR rendern; bei RTL stehen Namen rechts und Balken wachsen nach links */}
        <div dir="ltr" style={{ height: Math.max(120, sortedBars.length * 40 + 16) }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={sortedBars}
              layout="vertical"
              margin={rtl ? { top: 0, right: 0, bottom: 0, left: 36 } : { top: 0, right: 36, bottom: 0, left: 0 }}
              barCategoryGap={8}
            >
              <XAxis type="number" hide domain={[0, "dataMax"]} allowDecimals={false} reversed={rtl} />
              <YAxis
                type="category"
                dataKey="name"
                width={120}
                orientation={rtl ? "right" : "left"}
                tickLine={false}
                axisLine={false}
                tick={{ fill: "var(--text)", fontSize: 12 }}
                tickFormatter={(v: string) => (v.length > 16 ? `${v.slice(0, 15)}…` : v)}
              />
              <Tooltip content={<BarTooltip range={rangeLabel} />} cursor={{ fill: "var(--surface-2)" }} />
              {/* Ecken: bei gespiegelter Achse (RTL) vertauscht Recharts sie selbst */}
              <Bar dataKey="tage" radius={[0, 4, 4, 0]} isAnimationActive={false} minPointSize={2}>
                {sortedBars.map((b) => (
                  <Cell key={b.id} fill={b.color} />
                ))}
                {/* Wert immer am freien Balkenende – auch bei gespiegelter Achse (RTL) */}
                <LabelList
                  dataKey="tage"
                  content={(p) => {
                    const x = Number(p.x), w = Number(p.width), y = Number(p.y), h = Number(p.height);
                    const end = rtl ? Math.min(x, x + w) - 6 : Math.max(x, x + w) + 6;
                    return (
                      <text x={end} y={y + h / 2} dy="0.35em" textAnchor={rtl ? "end" : "start"} fill="var(--muted)" fontSize={12}>
                        {fmt.num(Number(p.value))}
                      </text>
                    );
                  }}
                />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>

      <Card className="mt-4">
        <h2 className="mb-3 font-semibold">{t("streaks")}</h2>
        <table className="w-full table-fixed text-sm">
          <thead>
            <tr className="text-start text-xs text-muted">
              <th className="pb-2 text-start font-medium">{t("colHabit")}</th>
              <th className="w-20 pb-2 text-end font-medium">{t("colCurrent")}</th>
              <th className="w-16 pb-2 text-end font-medium">{t("colBest")}</th>
            </tr>
          </thead>
          <tbody>
            {perHabit.map((p) => (
              <tr key={p.id} className="border-t border-border">
                <td className="py-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <HabitIcon habit={p.habit} size="sm" />
                    <span dir="auto" className="truncate font-medium">
                      {p.habit.name}
                    </span>
                  </div>
                </td>
                <td className="py-2 text-end font-semibold tabular-nums">{p.current > 0 ? `🔥 ${fmt.num(p.current)}` : "–"}</td>
                <td className="py-2 text-end tabular-nums text-muted">{fmt.num(p.best)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </>
  );
}

/** Statistik ist Premium: Hinweis mit Vorschau-Kacheln und Link */
function Locked() {
  const t = useTranslations("stats");
  return (
    <>
      <PageHeader title={t("title")} subtitle={t("subtitle")} />
      <Card className="relative overflow-hidden">
        <div aria-hidden className="pointer-events-none select-none opacity-40 blur-[3px]">
          <div className="grid grid-cols-3 gap-2.5">
            {["72 %", "🔥 9", "🏆 17"].map((v) => (
              <div key={v} className="rounded-2xl border border-border p-3 text-xl font-bold">
                {v}
              </div>
            ))}
          </div>
          <svg viewBox="0 0 300 110" className="mt-4 w-full">
            <polyline points="0,80 50,60 100,70 150,35 200,45 250,20 300,30" fill="none" stroke="var(--accent)" strokeWidth="3" />
            <polyline points="0,95 50,85 100,50 150,60 200,30 250,40 300,15" fill="none" stroke="#8b5cf6" strokeWidth="3" />
          </svg>
        </div>
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-surface/60 p-4 text-center">
          <span className="text-3xl">🔒</span>
          <h2 className="mt-1 font-semibold">{t("lockedTitle")}</h2>
        </div>
      </Card>
      <p className="mt-4 text-[15px] text-muted">{t("lockedText")}</p>
      <Link href="/premium" className="mt-5 flex h-12 w-full items-center justify-center rounded-2xl bg-accent-strong font-semibold text-white">
        {t("lockedCta")}
      </Link>
    </>
  );
}

function StatTile({ value, label }: { value: string; label: string }) {
  return (
    <div className="min-w-0 rounded-3xl border border-border bg-surface p-3">
      <p className="truncate text-xl font-bold tabular-nums">{value}</p>
      <p className="mt-0.5 text-xs text-muted">{label}</p>
    </div>
  );
}

function Segmented<T extends string>({
  value,
  onChange,
  options,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string }[];
}) {
  return (
    <div className="flex shrink-0 rounded-xl bg-surface-2 p-0.5 text-xs font-medium">
      {options.map((o) => (
        <button
          key={o.value}
          onClick={() => onChange(o.value)}
          aria-pressed={value === o.value}
          className={cn("rounded-[10px] px-2.5 py-1.5 transition", value === o.value ? "bg-surface text-text shadow-sm" : "text-muted")}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

type TipProps<T> = { active?: boolean; payload?: { payload: T }[] };

function BarTooltip({ active, payload, range }: TipProps<{ name: string; tage: number }> & { range: string }) {
  const t = useTranslations("stats");
  const { fmt, dir } = useLocaleState();
  if (!active || !payload?.length) return null;
  const p = payload[0].payload;
  return (
    <div dir={dir} className="rounded-xl border border-border bg-surface px-3 py-2 text-xs shadow-lg">
      <p dir="auto" className="font-semibold">
        {p.name}
      </p>
      <p className="mt-0.5 text-muted">{t("barTooltip", { count: fmt.num(p.tage), range })}</p>
    </div>
  );
}
