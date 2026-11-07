"use client";

import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { Bar, BarChart, Cell, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { PageHeader, Splash } from "@/components/app-shell";
import { useAuth } from "@/components/auth-provider";
import { useHabits } from "@/components/habit-store";
import { HabitIcon } from "@/components/habit-row";
import { Card, cn } from "@/components/ui";
import { useToday } from "@/components/use-today";
import { useLocaleState } from "@/i18n/provider";
import { addDays } from "@/lib/dates";
import { bestStreak, countBetween, countInRange, currentStreak, trendRate, type TrendRange } from "@/lib/stats";
import { RateChart } from "./rate-chart";

const RANGES = [
  { key: "week", label: "periodWeek" },
  { key: "month", label: "periodMonth" },
  { key: "quarter", label: "periodQuarter" },
  { key: "halfYear", label: "periodHalfYear" },
  { key: "year", label: "periodYear" },
] as const;
const BAR_RANGES = [
  { key: "range30", days: 30 },
  { key: "range90", days: 90 },
  { key: "rangeAll", days: null },
] as const;
const isTrendRange = (value: string): value is TrendRange => RANGES.some((range) => range.key === value);

export function StatsView() {
  const { habits, entries, loading } = useHabits();
  const { user } = useAuth();
  const t = useTranslations("stats");
  const today = useToday();
  const [period, setPeriod] = useState<TrendRange>(() => {
    try {
      const saved = localStorage.getItem(`stats-period:${user?.id ?? "guest"}`);
      return saved && isTrendRange(saved) ? saved : "month";
    } catch {
      return "month";
    }
  });
  const [barRange, setBarRange] = useState<(typeof BAR_RANGES)[number]>(BAR_RANGES[0]);

  const rate = useMemo(
    () => trendRate(habits, entries, today, period),
    [habits, entries, today, period],
  );

  const changePeriod = (value: TrendRange) => {
    setPeriod(value);
    try {
      localStorage.setItem(`stats-period:${user?.id ?? "guest"}`, value);
    } catch {}
  };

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
          tage: countInRange(h, days, today, barRange.days),
          color: h.color,
          current: currentStreak(h, days, today),
          best: bestStreak(h, days, today),
        };
      }),
    [habits, entries, today, barRange],
  );

  if (loading) return <Splash />;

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

  return <Stats {...{ period, changePeriod, barRange, setBarRange, rate, last30, perHabit, topCurrent, topBest, sortedBars, habits }} />;
}

function Stats({
  period,
  changePeriod,
  barRange,
  setBarRange,
  rate,
  last30,
  perHabit,
  topCurrent,
  topBest,
  sortedBars,
  habits,
}: {
  period: TrendRange;
  changePeriod: (period: TrendRange) => void;
  barRange: (typeof BAR_RANGES)[number];
  setBarRange: (range: (typeof BAR_RANGES)[number]) => void;
  rate: ReturnType<typeof trendRate>;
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
  const rangeLabel = t(barRange.key);

  return (
    <>
      <PageHeader title={t("title")} subtitle={t("subtitle")} />

      <div className="grid grid-cols-3 gap-2.5">
        <StatTile value={fmt.percent(last30)} label={t("rate30")} />
        <StatTile value={`🔥 ${fmt.num(topCurrent)}`} label={t("currentStreak")} />
        <StatTile value={`🏆 ${fmt.num(topBest)}`} label={t("bestStreak")} />
      </div>

      <Card className="mt-4 min-w-0">
        <div className="mb-3 flex min-w-0 flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold">{t("rateTitle")}</h2>
          <Segmented
            value={period}
            onChange={changePeriod}
            options={RANGES.map((r) => ({ value: r.key, label: t(r.label) }))}
          />
        </div>
        <RateChart data={rate} habits={habits} period={period} />
      </Card>

      <Card className="mt-4 min-w-0">
        <div className="mb-3 flex min-w-0 flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold">{t("doneTitle")}</h2>
          <Segmented
            value={barRange.key}
            onChange={(key) => setBarRange(BAR_RANGES.find((r) => r.key === key)!)}
            options={BAR_RANGES.map((r) => ({ value: r.key, label: t(r.key) }))}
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
                        {fmt.numHalf(Number(p.value))}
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
    <div className="flex max-w-full flex-wrap rounded-xl bg-surface-2 p-0.5 text-xs font-medium">
      {options.map((o) => (
        <button
          key={o.value}
          onClick={() => onChange(o.value)}
          aria-pressed={value === o.value}
          className={cn("whitespace-nowrap rounded-[10px] px-2 py-1.5 transition", value === o.value ? "bg-surface text-text shadow-sm" : "text-muted")}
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
      <p className="mt-0.5 text-muted">{t("barTooltip", { count: fmt.numHalf(p.tage), range })}</p>
    </div>
  );
}
