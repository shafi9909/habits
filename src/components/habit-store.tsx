"use client";

import type { PostgrestError } from "@supabase/supabase-js";
import {
  createContext,
  use,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { demoData, isDemo } from "@/lib/demo";
import { AppError } from "@/lib/errors";
import { normalizeHabit } from "@/lib/schedule";
import { getSupabase } from "@/lib/supabase";
import { FREE_HABIT_LIMIT, type DayValue, type Entries, type EntryRecord, type Habit, type HabitInput } from "@/lib/types";

/** "habitId|YYYY-MM-DD" -> neuer Wert (0 = Eintrag löschen) */
type Pending = Record<string, number>;

type Store = {
  habits: Habit[];
  /** habitId -> (Tag -> 50 | 100) */
  entries: Entries;
  /** Erste Ladung (ohne Cache) läuft noch */
  loading: boolean;
  syncing: boolean;
  pendingCount: number;
  /** Übersetzungsschlüssel aus "status"/"errors" oder null */
  error: "syncFailed" | "migration" | null;
  valueOf: (habitId: string, date: string) => DayValue;
  /** Antippen: 0 % / 50 % → 100 %, 100 % → 0 % */
  toggle: (habitId: string, date: string) => void;
  setValue: (habitId: string, date: string, value: DayValue) => void;
  createHabit: (input: HabitInput) => Promise<void>;
  updateHabit: (id: string, input: HabitInput) => Promise<void>;
  deleteHabit: (id: string) => Promise<void>;
  refresh: () => Promise<void>;
};

const StoreContext = createContext<Store | null>(null);

const cacheKey = (uid: string) => `habit-cache:${uid}`;
const pendingKey = (uid: string) => `habit-pending:${uid}`;

function readJSON<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function writeJSON(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Speicher voll oder gesperrt – App funktioniert weiter, nur ohne Offline-Cache.
  }
}

/** Fehler mit Datenbank-Code sind endgültig (z. B. Habit gelöscht); alles andere gilt als Netzwerkproblem. */
function isPermanent(error: PostgrestError): boolean {
  return Boolean(error.code) && /^([0-9A-Z]{5}|PGRST\d+)$/.test(error.code);
}

/** Fehlende Spalte = schema.sql wurde nach einem Update noch nicht erneut ausgeführt. */
const isMissingColumn = (e: PostgrestError | null) => e?.code === "PGRST204" || e?.code === "42703";

function toAppError(error: PostgrestError, fallback: AppError["code"]): AppError {
  if (isMissingColumn(error)) return new AppError("migration");
  if (error.message?.includes("HABIT_LIMIT")) return new AppError("habitLimit", { limit: FREE_HABIT_LIMIT });
  return new AppError(fallback);
}

const clampValue = (v: unknown): DayValue => (v === 50 ? 50 : v === 0 ? 0 : 100);

/**
 * Cache lesen – auch im alten Format von vor "halb erledigt":
 * alt: { habitId: ["2026-11-01", …] }  →  neu: { habitId: { "2026-11-01": 100 } }
 */
function toEntries(raw: unknown): Entries {
  const out: Entries = {};
  if (!raw || typeof raw !== "object") return out;
  for (const [id, days] of Object.entries(raw as Record<string, unknown>)) {
    const map = new Map<string, number>();
    if (Array.isArray(days)) {
      for (const d of days) if (typeof d === "string") map.set(d, 100);
    } else if (days && typeof days === "object") {
      for (const [d, v] of Object.entries(days as Record<string, unknown>)) {
        const val = clampValue(v);
        if (val > 0) map.set(d, val);
      }
    }
    out[id] = map;
  }
  return out;
}

function toRecord(entries: Entries): EntryRecord {
  const out: EntryRecord = {};
  for (const [id, map] of Object.entries(entries)) out[id] = Object.fromEntries(map);
  return out;
}

/** Offene Änderungen lesen – alte Werte (true/false) werden zu 100/0. */
function readPending(uid: string): Pending {
  const raw = readJSON<Record<string, unknown>>(pendingKey(uid)) ?? {};
  const out: Pending = {};
  for (const [k, v] of Object.entries(raw)) out[k] = v === true ? 100 : v === false ? 0 : clampValue(v);
  return out;
}

function applyPending(entries: Entries, pending: Pending) {
  for (const [k, value] of Object.entries(pending)) {
    const [habitId, date] = k.split("|");
    const map = (entries[habitId] ??= new Map());
    if (value > 0) map.set(date, value);
    else map.delete(date);
  }
  return entries;
}

export function HabitStoreProvider({ userId, children }: { userId: string; children: ReactNode }) {
  const [habits, setHabits] = useState<Habit[]>([]);
  const [entries, setEntries] = useState<Entries>({});
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [pendingCount, setPendingCount] = useState(0);
  const [error, setError] = useState<Store["error"]>(null);

  const pendingRef = useRef<Pending>({});
  const habitsRef = useRef<Habit[]>([]);
  const entriesRef = useRef<Entries>({});
  const flushing = useRef(false);

  const persist = useCallback(() => {
    writeJSON(cacheKey(userId), { v: 2, habits: habitsRef.current, entries: toRecord(entriesRef.current) });
  }, [userId]);

  const setAll = useCallback(
    (h: Habit[], e: Entries) => {
      habitsRef.current = h;
      entriesRef.current = e;
      setHabits(h);
      setEntries(e);
      persist();
    },
    [persist],
  );

  const savePending = useCallback(() => {
    writeJSON(pendingKey(userId), pendingRef.current);
    setPendingCount(Object.keys(pendingRef.current).length);
  }, [userId]);

  /** Offene Änderungen zum Server schicken. */
  const flush = useCallback(async () => {
    if (isDemo()) {
      pendingRef.current = {}; // Demo: nichts zu synchronisieren
      savePending();
      return;
    }
    // Läuft schon? Die laufende Schleife nimmt neue Änderungen automatisch mit.
    if (flushing.current) return;
    flushing.current = true;
    const supabase = getSupabase();
    try {
      let stop = false;
      // Schleife, solange es offene Änderungen gibt (auch solche, die während des Sendens dazukamen).
      while (!stop && Object.keys(pendingRef.current).length > 0) {
        for (const [k, value] of Object.entries(pendingRef.current)) {
          const [habitId, date] = k.split("|");
          const { error } =
            value > 0
              ? await supabase
                  .from("habit_entries")
                  .upsert({ habit_id: habitId, date, value }, { onConflict: "habit_id,date" })
              : await supabase.from("habit_entries").delete().eq("habit_id", habitId).eq("date", date);
          if (isMissingColumn(error)) {
            // Datenbank noch ohne Spalte "value": Änderung behalten, bis schema.sql aktualisiert ist.
            setError("migration");
            stop = true;
            break;
          }
          if (error && !isPermanent(error)) {
            stop = true; // Netzwerkproblem – später erneut versuchen
            break;
          }
          // Nur entfernen, wenn sich der Wert seit dem Senden nicht geändert hat.
          if (pendingRef.current[k] === value) delete pendingRef.current[k];
        }
        savePending();
      }
    } finally {
      flushing.current = false;
      savePending();
    }
  }, [savePending]);

  /** Alles frisch vom Server laden (vorher offene Änderungen hochladen). */
  const refresh = useCallback(async () => {
    if (isDemo()) {
      await flush();
      if (habitsRef.current.length === 0 && !readJSON(cacheKey(userId))) {
        const d = demoData();
        setAll(d.habits, toEntries(d.entries));
      }
      setLoading(false);
      return;
    }
    if (typeof navigator !== "undefined" && !navigator.onLine) return;
    setSyncing(true);
    try {
      await flush();
      const supabase = getSupabase();
      const { data: habitRows, error: hErr } = await supabase
        .from("habits")
        .select("*")
        .order("sort_order")
        .order("created_at");
      if (hErr) throw hErr;

      // Supabase liefert maximal 1000 Zeilen pro Abfrage – daher seitenweise laden.
      const map: Entries = {};
      const page = 1000;
      let withValue = true;
      const fetchPage = (cols: string, from: number) =>
        supabase.from("habit_entries").select(cols).order("date").order("habit_id").range(from, from + page - 1);
      for (let from = 0; ; from += page) {
        let res = await fetchPage(withValue ? "habit_id,date,value" : "habit_id,date", from);
        if (isMissingColumn(res.error) && withValue) {
          // Alte Datenbank ohne "value": alle Einträge zählen als 100 %
          withValue = false;
          setError("migration");
          res = await fetchPage("habit_id,date", from);
        }
        if (res.error) throw res.error;
        const rows = res.data as unknown as { habit_id: string; date: string; value?: number }[];
        for (const row of rows) (map[row.habit_id] ??= new Map()).set(row.date, clampValue(row.value ?? 100));
        if (rows.length < page) break;
      }
      setAll((habitRows as Habit[]).map(normalizeHabit), applyPending(map, pendingRef.current));
      if (withValue) setError((e) => (e === "migration" ? e : null));
    } catch {
      setError("syncFailed");
    } finally {
      setSyncing(false);
      setLoading(false);
    }
  }, [flush, setAll, userId]);

  // Start: zuerst den lokalen Cache anzeigen, dann im Hintergrund synchronisieren.
  useEffect(() => {
    pendingRef.current = readPending(userId);
    setPendingCount(Object.keys(pendingRef.current).length);
    const cached = readJSON<{ habits: Habit[]; entries: unknown }>(cacheKey(userId));
    if (cached) {
      habitsRef.current = cached.habits.map(normalizeHabit);
      entriesRef.current = applyPending(toEntries(cached.entries), pendingRef.current);
      setHabits(habitsRef.current);
      setEntries(entriesRef.current);
      persist(); // gleich im neuen Format speichern
      setLoading(false);
    } else if (!navigator.onLine) {
      setLoading(false);
    }
    refresh();

    const onOnline = () => refresh();
    const onVisible = () => {
      if (document.visibilityState === "visible") refresh();
    };
    window.addEventListener("online", onOnline);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.removeEventListener("online", onOnline);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [userId, refresh, persist]);

  const setValue = useCallback(
    (habitId: string, date: string, value: DayValue) => {
      const next = { ...entriesRef.current };
      const map = new Map(next[habitId] ?? []);
      if (value > 0) map.set(date, value);
      else map.delete(date);
      next[habitId] = map;
      setAll(habitsRef.current, next);
      pendingRef.current[`${habitId}|${date}`] = value;
      savePending();
      void flush();
    },
    [flush, savePending, setAll],
  );

  const toggle = useCallback(
    (habitId: string, date: string) => {
      const cur = entriesRef.current[habitId]?.get(date) ?? 0;
      setValue(habitId, date, cur >= 100 ? 0 : 100);
    },
    [setValue],
  );

  const requireOnline = () => {
    if (!navigator.onLine) throw new AppError("offline");
  };

  const createHabit = useCallback(
    async (input: HabitInput) => {
      const sort = habitsRef.current.reduce((m, h) => Math.max(m, h.sort_order), -1) + 1;
      if (isDemo()) {
        const h: Habit = { ...input, id: crypto.randomUUID(), user_id: userId, sort_order: sort, created_at: new Date().toISOString() };
        setAll([...habitsRef.current, h], entriesRef.current);
        return;
      }
      requireOnline();
      const { data, error } = await getSupabase()
        .from("habits")
        .insert({ ...input, sort_order: sort })
        .select()
        .single();
      if (error) throw toAppError(error, "saveHabit");
      setAll([...habitsRef.current, normalizeHabit(data as Habit)], entriesRef.current);
    },
    [setAll, userId],
  );

  const updateHabit = useCallback(
    async (id: string, input: HabitInput) => {
      if (isDemo()) {
        setAll(habitsRef.current.map((h) => (h.id === id ? { ...h, ...input } : h)), entriesRef.current);
        return;
      }
      requireOnline();
      const { data, error } = await getSupabase()
        .from("habits")
        .update(input)
        .eq("id", id)
        .select()
        .single();
      if (error) throw toAppError(error, "saveChanges");
      setAll(
        habitsRef.current.map((h) => (h.id === id ? normalizeHabit(data as Habit) : h)),
        entriesRef.current,
      );
    },
    [setAll],
  );

  const deleteHabit = useCallback(
    async (id: string) => {
      if (!isDemo()) {
        requireOnline();
        const { error } = await getSupabase().from("habits").delete().eq("id", id);
        if (error) throw new AppError("deleteHabit");
      }
      const next = { ...entriesRef.current };
      delete next[id];
      for (const k of Object.keys(pendingRef.current)) {
        if (k.startsWith(`${id}|`)) delete pendingRef.current[k];
      }
      savePending();
      setAll(
        habitsRef.current.filter((h) => h.id !== id),
        next,
      );
    },
    [savePending, setAll],
  );

  const value = useMemo<Store>(
    () => ({
      habits,
      entries,
      loading,
      syncing,
      pendingCount,
      error,
      valueOf: (habitId, date) => clampValue(entries[habitId]?.get(date) ?? 0),
      toggle,
      setValue,
      createHabit,
      updateHabit,
      deleteHabit,
      refresh,
    }),
    [habits, entries, loading, syncing, pendingCount, error, toggle, setValue, createHabit, updateHabit, deleteHabit, refresh],
  );

  return <StoreContext value={value}>{children}</StoreContext>;
}

export function useHabits(): Store {
  const store = use(StoreContext);
  if (!store) throw new Error("useHabits muss innerhalb von HabitStoreProvider verwendet werden");
  return store;
}
