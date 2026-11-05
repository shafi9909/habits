import { addDays, fromKey, keyFromTimestamp, startOfMonth, startOfWeek, toKey } from "./dates";
import { isScheduled, prevScheduled } from "./schedule";
import type { Habit } from "./types";

type Sched = Pick<Habit, "days">;
/** Tag -> 50 | 100 (fehlend = 0) */
type Days = Map<string, number>;

const EMPTY: Days = new Map();

/**
 * Aktuelle Serie in fälligen Tagen.
 * - Nicht fällige Tage (z. B. Dienstag bei einem Mo/Mi/Fr-Habit) unterbrechen nicht.
 * - Halb erledigt (50 %) hält die Serie am Leben, zählt aber nicht als voller Tag.
 * - Ist heute noch offen, zählt die Serie bis zum letzten fälligen Tag.
 */
export function currentStreak(habit: Sched, days: Days, today: string): number {
  let day = isScheduled(habit, today) && (days.get(today) ?? 0) > 0 ? today : prevScheduled(habit, today);
  let n = 0;
  for (let v = days.get(day) ?? 0; v > 0; v = days.get(day) ?? 0) {
    if (v >= 100) n++;
    day = prevScheduled(habit, day);
  }
  return n;
}

/** Längste Serie, die es je gab (gleiche Regeln wie oben). */
export function bestStreak(habit: Sched, days: Days): number {
  const keys = [...days.keys()].filter((d) => isScheduled(habit, d) && (days.get(d) ?? 0) > 0).sort();
  let best = 0;
  let run = 0;
  let prev: string | null = null;
  for (const d of keys) {
    if (!(prev && prevScheduled(habit, d) === prev)) run = 0; // Kette unterbrochen
    if ((days.get(d) ?? 0) >= 100) run++;
    if (run > best) best = run;
    prev = d;
  }
  return best;
}

/**
 * Ab wann ein Habit zählt: Anlegedatum – oder früher, wenn Tage davor nachgetragen wurden.
 * Sonst würden nachgetragene Einträge in der Erfolgsquote einfach ignoriert.
 */
function trackedSince(habit: Pick<Habit, "created_at">, days: Days): string {
  let start = keyFromTimestamp(habit.created_at);
  for (const d of days.keys()) if (d < start) start = d;
  return start;
}

/**
 * Erledigte und geplante Habit-Tage zwischen `from` und `to` (inklusive), nur an fälligen Tagen.
 * Halb erledigt zählt 0,5.
 */
export function countBetween(
  habits: Habit[],
  entries: Record<string, Days>,
  from: string,
  to: string,
): { done: number; possible: number } {
  let possible = 0;
  let done = 0;
  for (const h of habits) {
    const days = entries[h.id] ?? EMPTY;
    const start = trackedSince(h, days);
    for (let d = from > start ? from : start; d <= to; d = addDays(d, 1)) {
      if (!isScheduled(h, d)) continue;
      possible++;
      done += (days.get(d) ?? 0) / 100;
    }
  }
  return { done, possible };
}

export type HabitRate = { quote: number | null; erledigt: number; geplant: number };

export type RatePoint = {
  /** Zeitraum-Beginn "YYYY-MM-DD" (Beschriftung formatiert die Ansicht in der jeweiligen Sprache) */
  start: string;
  /** Gesamtquote in %; null, wenn im Zeitraum kein Habit geplant war */
  quote: number | null;
  erledigt: number;
  moeglich: number;
  /** Quote pro Habit-ID; quote = null, wenn das Habit in diesem Zeitraum keinen geplanten Tag hatte */
  habits: Record<string, HabitRate>;
};

const pct = (done: number, possible: number) => (possible ? Math.round((done / possible) * 100) : null);

/**
 * Erfolgsquote pro Woche oder Monat – gesamt und pro Habit: erledigte ÷ geplante Tage.
 * Es zählen nur fällige Wochentage, ab dem Anlegen des Habits (bzw. dem ersten nachgetragenen Tag)
 * und höchstens bis heute.
 */
export function successRate(
  habits: Habit[],
  entries: Record<string, Days>,
  today: string,
  mode: "week" | "month",
  periods: number,
): RatePoint[] {
  const points: RatePoint[] = [];
  let start = mode === "week" ? startOfWeek(today) : startOfMonth(today);
  const starts: string[] = [];
  for (let i = 0; i < periods; i++) {
    starts.unshift(start);
    if (mode === "week") start = addDays(start, -7);
    else {
      const d = fromKey(start);
      d.setMonth(d.getMonth() - 1);
      start = toKey(d);
    }
  }

  for (const s of starts) {
    let end: string;
    if (mode === "week") end = addDays(s, 6);
    else {
      const d = fromKey(s);
      d.setMonth(d.getMonth() + 1);
      end = addDays(toKey(d), -1);
    }
    if (end > today) end = today;

    let done = 0;
    let possible = 0;
    const perHabit: Record<string, HabitRate> = {};
    for (const h of habits) {
      const r = countBetween([h], entries, s, end);
      perHabit[h.id] = { quote: pct(r.done, r.possible), erledigt: r.done, geplant: r.possible };
      done += r.done;
      possible += r.possible;
    }
    points.push({ start: s, quote: pct(done, possible), erledigt: done, moeglich: possible, habits: perHabit });
  }
  // Zeiträume vor dem ersten Habit weglassen (z. B. leere Monate), mindestens 2 Punkte behalten
  while (points.length > 2 && points[0].moeglich === 0) points.shift();
  return points;
}

/** Erledigte Tage (halb = 0,5) innerhalb der letzten `days` Tage inkl. heute. Ohne Limit: alle. */
export function countInRange(days: Days, today: string, range: number | null): number {
  const from = range === null ? "" : addDays(today, -(range - 1));
  let n = 0;
  for (const [d, v] of days) if (d >= from && d <= today) n += v / 100;
  return n;
}
