"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { cn } from "@/components/ui";
import { useLocaleState } from "@/i18n/provider";
import { fromKey } from "@/lib/dates";
import type { RatePoint, TrendRange } from "@/lib/stats";
import type { Habit } from "@/lib/types";

const TOTAL = "__gesamt";
const TOTAL_COLOR = "var(--muted)";

/**
 * Erfolgsquote pro Zeitraum: standardmäßig die Gesamtquote; Habit-Linien lassen sich
 * über die Chips zuschalten.
 * Die Zeitachse läuft auch bei RTL von links nach rechts (wie in Diagrammen üblich);
 * Tooltip und Legende folgen der Leserichtung.
 */
export function RateChart({ data, habits, period }: { data: RatePoint[]; habits: Habit[]; period: TrendRange }) {
  const t = useTranslations("stats");
  const { fmt } = useLocaleState();
  const granularity = period === "week" ? "day" : period === "year" ? "month" : "week";
  const [hidden, setHidden] = useState<Set<string>>(() => new Set(habits.map((habit) => habit.id)));
  const toggle = (id: string) =>
    setHidden((cur) => {
      const next = new Set(cur);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const visibleHabits = habits.filter((h) => !hidden.has(h.id));
  const showTotal = !hidden.has(TOTAL);
  const nothingVisible = visibleHabits.length === 0 && !showTotal;
  const singlePoint = data.filter((point) => point.quote !== null).length === 1;
  const label = (start: string) =>
    granularity === "day" ? fmt.dayMonth(start) : granularity === "week" ? t("weekNumber", { week: fmt.num(isoWeek(start)) }) : fmt.monthShort(start);

  if (data.length === 0) {
    return <p className="py-12 text-center text-sm text-muted">{t("chartNoData")}</p>;
  }

  return (
    <>
      <div dir="ltr" className="relative h-56 w-full min-w-0" role="img" aria-label={t("chartAria")}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
            <CartesianGrid vertical={false} stroke="var(--border)" />
            <XAxis
              dataKey="start"
              tickFormatter={label}
              tickLine={false}
              axisLine={false}
              tick={{ fill: "var(--muted)", fontSize: 11 }}
              interval="preserveStartEnd"
              minTickGap={8}
            />
            <YAxis
              domain={[0, 100]}
              ticks={[0, 50, 100]}
              tickFormatter={(v: number) => fmt.percent(v)}
              tickLine={false}
              axisLine={false}
              width={54}
              tick={{ fill: "var(--muted)", fontSize: 11 }}
            />
            <Tooltip
              content={<RateTooltip habits={habits} hidden={hidden} period={period} />}
              cursor={false}
              allowEscapeViewBox={{ x: false, y: true }}
              wrapperStyle={{ zIndex: 20, outline: "none" }}
            />

            {visibleHabits.map((h) => (
              <Line
                key={h.id}
                type="monotone"
                dataKey={(p: RatePoint) => p.habits[h.id]?.quote ?? null}
                name={h.name}
                stroke={h.color}
                strokeWidth={2}
                dot={{ r: 2.5, fill: h.color, stroke: h.color, strokeWidth: 0 }}
                activeDot={{ r: 4.5, fill: h.color, stroke: "var(--surface)", strokeWidth: 2 }}
                isAnimationActive={false}
              />
            ))}

            {/* Gesamtquote zuletzt, damit sie über den Habit-Linien liegt */}
            {showTotal && (
              <Line
                type="monotone"
                dataKey="quote"
                name={t("total")}
                stroke={TOTAL_COLOR}
                strokeWidth={2.5}
                strokeDasharray="6 4"
                connectNulls
                dot={singlePoint ? { r: 3, fill: TOTAL_COLOR, stroke: TOTAL_COLOR, strokeWidth: 0 } : false}
                activeDot={{ r: 4.5, fill: TOTAL_COLOR, stroke: "var(--surface)", strokeWidth: 2 }}
                isAnimationActive={false}
              />
            )}
          </LineChart>
        </ResponsiveContainer>
        {nothingVisible && (
          <p className="absolute inset-0 flex items-center justify-center text-sm text-muted">{t("nothingVisible")}</p>
        )}
      </div>

      {/* Legende = Schalter */}
      {singlePoint && <p className="mt-2 text-xs text-muted">{t("chartOnePoint")}</p>}
      <ul className="mt-3 flex flex-wrap gap-1.5" aria-label={t("legendAria")}>
        <li>
          <LegendChip
            active={showTotal}
            onClick={() => toggle(TOTAL)}
            label={t("total")}
            swatch={
              <svg width="16" height="8" aria-hidden className="shrink-0">
                <line x1="0" y1="4" x2="16" y2="4" stroke={TOTAL_COLOR} strokeWidth="2.5" strokeDasharray="4 3" />
              </svg>
            }
          />
        </li>
        {habits.map((h) => (
          <li key={h.id}>
            <LegendChip
              active={!hidden.has(h.id)}
              onClick={() => toggle(h.id)}
              label={h.name}
              icon={h.icon}
              swatch={<span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: h.color }} aria-hidden />}
            />
          </li>
        ))}
      </ul>

      <p className="mt-3 text-xs text-muted">{t("rateFootnote")}</p>
    </>
  );
}

function LegendChip({
  active,
  onClick,
  label,
  icon,
  swatch,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  icon?: string;
  swatch: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "flex h-8 max-w-[11rem] items-center gap-1.5 rounded-full border px-2.5 text-xs font-medium transition",
        active ? "border-border bg-surface text-text" : "border-dashed border-border bg-transparent text-muted opacity-60",
      )}
    >
      {swatch}
      {icon && <span aria-hidden>{icon}</span>}
      <span dir="auto" className={cn("truncate", !active && "line-through")}>
        {label}
      </span>
    </button>
  );
}

type TipProps = { active?: boolean; payload?: { payload: RatePoint }[] };

function RateTooltip({
  active,
  payload,
  habits,
  hidden,
  period,
}: TipProps & { habits: Habit[]; hidden: Set<string>; period: TrendRange }) {
  const t = useTranslations("stats");
  const { fmt, dir } = useLocaleState();
  if (!active || !payload?.length) return null;
  const p = payload[0].payload;
  const title =
    period === "week"
      ? fmt.dateLong(p.start)
      : period === "year"
        ? fmt.monthYear(fromKey(p.start))
        : t("weekOf", { week: t("weekNumber", { week: fmt.num(isoWeek(p.start)) }) });
  // Höchste Quote zuerst, nicht geplante ans Ende
  const rows = [...habits].sort((a, b) => (p.habits[b.id]?.quote ?? -1) - (p.habits[a.id]?.quote ?? -1));

  return (
    <div dir={dir} className="w-56 max-w-[calc(100vw-3rem)] rounded-xl border border-border bg-surface px-3 py-2 text-xs shadow-lg">
      <p className="font-semibold">{title}</p>
      <div className="mt-1 flex items-center gap-2 border-b border-border pb-1.5">
        <svg width="12" height="6" aria-hidden className="shrink-0">
          <line x1="0" y1="3" x2="12" y2="3" stroke={TOTAL_COLOR} strokeWidth="2.5" strokeDasharray="3 2" />
        </svg>
        <span className="flex-1">{t("total")}</span>
        <span className="font-semibold tabular-nums">{p.quote === null ? "–" : fmt.percent(p.quote)}</span>
      </div>
      <ul className="mt-1.5 space-y-1">
        {rows.map((h) => {
          const r = p.habits[h.id];
          return (
            <li key={h.id} className={cn("flex items-center gap-2", hidden.has(h.id) && "opacity-50")}>
              <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: h.color }} aria-hidden />
              <span dir="auto" className="min-w-0 flex-1 truncate text-start">
                {h.icon} {h.name}
              </span>
              <span className="shrink-0 tabular-nums">
                {r?.quote === null || r === undefined ? (
                  <span className="text-muted">{t("notPlanned")}</span>
                ) : (
                  <>
                    <b>{fmt.percent(r.quote)}</b>
                    <span className="text-muted">
                      {" "}
                      · {fmt.numHalf(r.erledigt)}/{fmt.num(r.geplant)}
                    </span>
                  </>
                )}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function isoWeek(key: string): number {
  const date = new Date(`${key}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + 3 - ((date.getUTCDay() + 6) % 7));
  const firstThursday = new Date(Date.UTC(date.getUTCFullYear(), 0, 4));
  firstThursday.setUTCDate(firstThursday.getUTCDate() + 3 - ((firstThursday.getUTCDay() + 6) % 7));
  return 1 + Math.round((date.getTime() - firstThursday.getTime()) / 604_800_000);
}
