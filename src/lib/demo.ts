import type { User } from "@supabase/supabase-js";
import { addDays, todayKey } from "./dates";
import { ALL_DAYS, isScheduled } from "./schedule";
import type { EntryRecord, Habit } from "./types";

/** Demo-Modus zum Anschauen ohne Supabase: NEXT_PUBLIC_DEMO=1 setzen. Daten bleiben nur im Browser. */
export const isDemo = () => process.env.NEXT_PUBLIC_DEMO === "1";

// Version in der ID: Bei neuen Demo-Daten wird ein alter Browser-Cache automatisch ignoriert.
export const demoUser = {
  id: "demo-v2",
  email: "demo@beispiel.de",
  app_metadata: { provider: "email" },
  user_metadata: { full_name: "Demo-Nutzer" },
  aud: "authenticated",
  created_at: new Date(0).toISOString(),
} as unknown as User;

type Def = {
  name: string;
  icon: string;
  color: string;
  description: string | null;
  days: number[];
  notes?: Record<string, string>;
  p: number; // Wahrscheinlichkeit, dass ein fälliger Tag erledigt wurde
};

const DEFS: Def[] = [
  { name: "Wasser trinken", icon: "💧", color: "#3b82f6", description: "2 Liter über den Tag", days: ALL_DAYS, p: 0.9 },
  {
    name: "Sport",
    icon: "🏋️",
    color: "#f97316",
    description: "Mindestens 45 Minuten",
    days: [0, 2, 4],
    notes: { "0": "Beine", "2": "Rücken", "4": "Brust & Schultern" },
    p: 0.75,
  },
  { name: "Glas Naturalsaft", icon: "🧃", color: "#eab308", description: "Frisch gepresst", days: [3], p: 0.8 },
  { name: "Lesen", icon: "📚", color: "#8b5cf6", description: "10 Seiten", days: ALL_DAYS, p: 0.7 },
  { name: "Meditieren", icon: "🧘", color: "#10b981", description: null, days: [0, 1, 2, 3, 4], p: 0.6 },
];

/** Beispiel-Habits mit ca. 10 Wochen Verlauf. */
export function demoData(): { habits: Habit[]; entries: EntryRecord } {
  const today = todayKey();
  const start = addDays(today, -70);
  const created = new Date(`${start}T08:00:00`).toISOString();
  // Fester Zufallsgenerator, damit die Demo bei jedem Laden gleich aussieht
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  const habits: Habit[] = [];
  const entries: EntryRecord = {};
  DEFS.forEach((def, i) => {
    const id = `demo-${i}`;
    const habit: Habit = {
      id,
      user_id: demoUser.id,
      name: def.name,
      icon: def.icon,
      color: def.color,
      description: def.description,
      days: def.days,
      day_notes: def.notes ?? {},
      sort_order: i,
      created_at: created,
    };
    habits.push(habit);
    const days: Record<string, number> = {};
    for (let d = start; d < today; d = addDays(d, 1)) {
      if (!isScheduled(habit, d)) continue;
      const progress = (Date.parse(d) - Date.parse(start)) / (70 * 864e5); // leicht steigende Quote
      // etwa jeder sechste erledigte Tag nur halb geschafft
      if (rnd() < def.p * (0.75 + 0.35 * progress)) days[d] = rnd() < 0.17 ? 50 : 100;
    }
    if (i === 0 && isScheduled(habit, today)) days[today] = 100; // eins ist heute schon erledigt
    entries[id] = days;
  });
  return { habits, entries };
}
