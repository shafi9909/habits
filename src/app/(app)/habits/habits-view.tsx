"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";
import { useEffect, useState } from "react";
import { PageHeader, Splash, useOnline } from "@/components/app-shell";
import { useHabits } from "@/components/habit-store";
import { HabitIcon } from "@/components/habit-row";
import { usePremium } from "@/components/premium-provider";
import { Alert, Button, Field, Sheet, cn } from "@/components/ui";
import { useDescribeDays } from "@/i18n/hooks";
import { useFmt } from "@/i18n/provider";
import { AppError } from "@/lib/errors";
import { ALL_DAYS } from "@/lib/schedule";
import {
  FREE_HABIT_LIMIT,
  HABIT_COLORS,
  HABIT_ICONS,
  PREMIUM_PRICE_EUR,
  type Habit,
  type HabitInput,
} from "@/lib/types";

type Editing = { mode: "new" } | { mode: "edit"; habit: Habit } | null;

const b = (chunks: React.ReactNode) => <b dir="auto">{chunks}</b>;

/** Fehler → übersetzter Text */
function useErrorText() {
  const t = useTranslations();
  return (err: unknown) =>
    err instanceof AppError ? t(`errors.${err.code}`, err.values ?? {}) : t("common.unknownError");
}

export function HabitsView() {
  const { habits, loading, entries } = useHabits();
  const { isPremium } = usePremium();
  const t = useTranslations("habits");
  const fmt = useFmt();
  const describe = useDescribeDays();
  const [editing, setEditing] = useState<Editing>(null);
  const [deleting, setDeleting] = useState<Habit | null>(null);
  const [limitInfo, setLimitInfo] = useState(false);

  const atLimit = !isPremium && habits.length >= FREE_HABIT_LIMIT;
  const openNew = () => (atLimit ? setLimitInfo(true) : setEditing({ mode: "new" }));

  // Link "/habits?neu=1" öffnet direkt das Formular.
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("neu") === "1") {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- URL ist erst im Browser bekannt
      setEditing({ mode: "new" });
      window.history.replaceState(null, "", "/habits");
    }
  }, []);

  if (loading) return <Splash />;

  const doneTotal = (id: string) => {
    let n = 0;
    for (const v of entries[id]?.values() ?? []) n += v / 100;
    return n;
  };

  return (
    <>
      <PageHeader
        title={t("title")}
        subtitle={t("count", { count: habits.length })}
        action={
          <Button className="h-11 shrink-0" onClick={openNew}>
            {t("new")}
          </Button>
        }
      />

      {habits.length === 0 ? (
        <p className="mt-8 text-center text-muted">{t("empty")}</p>
      ) : (
        <ul className="space-y-2.5">
          {habits.map((h) => (
            <li key={h.id} className="flex items-center gap-3 rounded-3xl border border-border bg-surface p-3">
              <HabitIcon habit={h} />
              <div className="min-w-0 flex-1">
                <p dir="auto" className="truncate text-start font-semibold">
                  {h.name}
                </p>
                <p className="truncate text-sm text-muted">
                  {describe(h.days)} · {t("doneCount", { count: fmt.num(doneTotal(h.id)) })}
                </p>
                {Object.values(h.day_notes).some((n) => n?.trim()) && (
                  <p dir="auto" className="truncate text-start text-xs text-muted">
                    {h.days
                      .filter((d) => h.day_notes[String(d)]?.trim())
                      .map((d) => `${fmt.weekdayShort(d)}: ${h.day_notes[String(d)].trim()}`)
                      .join(" · ")}
                  </p>
                )}
              </div>
              <button
                className="shrink-0 rounded-xl px-3 py-2 text-sm font-medium text-muted hover:bg-surface-2 hover:text-text"
                onClick={() => setEditing({ mode: "edit", habit: h })}
              >
                {t("edit")}
              </button>
              <button
                aria-label={t("deleteAria", { name: h.name })}
                className="shrink-0 rounded-xl p-2 text-muted hover:bg-danger/10 hover:text-danger"
                onClick={() => setDeleting(h)}
              >
                <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 002 2h6a2 2 0 002-2l1-12M9 7V4h6v3" />
                </svg>
              </button>
            </li>
          ))}
        </ul>
      )}

      {!isPremium && habits.length > 0 && (
        <p className="mt-4 text-center text-xs text-muted tabular-nums">
          {fmt.num(Math.min(habits.length, FREE_HABIT_LIMIT))}/{fmt.num(FREE_HABIT_LIMIT)} ·{" "}
          <Link href="/premium" className="font-medium text-accent-strong dark:text-accent">
            {t("limitCta")}
          </Link>
        </p>
      )}

      <Sheet open={editing !== null} onClose={() => setEditing(null)} title={editing?.mode === "edit" ? t("editTitle") : t("newTitle")}>
        {editing && (
          <HabitForm
            key={editing.mode === "edit" ? editing.habit.id : "new"}
            habit={editing.mode === "edit" ? editing.habit : undefined}
            onDone={() => setEditing(null)}
          />
        )}
      </Sheet>

      <Sheet open={deleting !== null} onClose={() => setDeleting(null)} title={t("deleteTitle")}>
        {deleting && <DeleteConfirm habit={deleting} onDone={() => setDeleting(null)} />}
      </Sheet>

      <Sheet open={limitInfo} onClose={() => setLimitInfo(false)} title={t("limitTitle")}>
        <p className="text-[15px]">{t("limitText", { limit: fmt.num(FREE_HABIT_LIMIT), price: fmt.price(PREMIUM_PRICE_EUR) })}</p>
        <Link href="/premium" className="mt-5 flex h-12 w-full items-center justify-center rounded-2xl bg-accent-strong font-semibold text-white">
          {t("limitCta")}
        </Link>
      </Sheet>
    </>
  );
}

function HabitForm({ habit, onDone }: { habit?: Habit; onDone: () => void }) {
  const { createHabit, updateHabit } = useHabits();
  const online = useOnline();
  const t = useTranslations("form");
  const tc = useTranslations("common");
  const fmt = useFmt();
  const describe = useDescribeDays();
  const errorText = useErrorText();
  const [name, setName] = useState(habit?.name ?? "");
  const [description, setDescription] = useState(habit?.description ?? "");
  const [color, setColor] = useState(habit?.color ?? HABIT_COLORS[0]);
  const [icon, setIcon] = useState(habit?.icon ?? HABIT_ICONS[0]);
  const [days, setDays] = useState<number[]>(habit?.days ?? ALL_DAYS);
  const [notes, setNotes] = useState<Record<string, string>>(habit?.day_notes ?? {});
  const [showPlan, setShowPlan] = useState(() => Object.values(habit?.day_notes ?? {}).some((n) => n.trim()));
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const toggleDay = (d: number) =>
    setDays((cur) => (cur.includes(d) ? cur.filter((x) => x !== d) : [...cur, d].sort((a, b) => a - b)));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    // Nur Notizen für ausgewählte Tage speichern, leere weglassen
    const day_notes: Record<string, string> = {};
    for (const d of days) {
      const n = notes[String(d)]?.trim();
      if (n) day_notes[String(d)] = n.slice(0, 60);
    }
    const input: HabitInput = {
      name: name.trim(),
      description: description.trim() || null,
      color,
      icon,
      days,
      day_notes,
    };
    if (!input.name) return setError(t("errorName"));
    if (days.length === 0) return setError(t("errorDays"));
    setSaving(true);
    setError(null);
    try {
      if (habit) await updateHabit(habit.id, input);
      else await createHabit(input);
      onDone();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setSaving(false);
    }
  }

  const presets = [
    { label: t("presetDaily"), value: ALL_DAYS },
    { label: t("presetWeekdays"), value: [0, 1, 2, 3, 4] },
    { label: t("presetWeekend"), value: [5, 6] },
  ];

  return (
    <form onSubmit={submit} className="space-y-5">
      <div className="flex items-center gap-3 rounded-2xl bg-surface-2 p-3">
        <HabitIcon habit={{ icon, color }} />
        <span dir="auto" className="truncate font-semibold">
          {name || t("preview")}
        </span>
      </div>

      <Field label={t("name")} dir="auto" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} placeholder={t("namePlaceholder")} autoFocus={!habit} required />
      <Field label={t("description")} dir="auto" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={200} placeholder={t("descriptionPlaceholder")} />

      <fieldset>
        <legend className="mb-2 text-sm font-medium">{t("days")}</legend>
        <div className="grid grid-cols-7 gap-1.5">
          {Array.from({ length: 7 }, (_, d) => {
            const on = days.includes(d);
            return (
              <button
                key={d}
                type="button"
                aria-pressed={on}
                aria-label={fmt.weekdayLong(d)}
                onClick={() => toggleDay(d)}
                className={cn("h-11 truncate rounded-xl px-0.5 text-sm font-semibold transition", on ? "text-white" : "bg-surface-2 text-muted")}
                style={on ? { backgroundColor: color } : undefined}
              >
                {fmt.weekdayGrid(d)}
              </button>
            );
          })}
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          {presets.map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => setDays(p.value)}
              className={cn(
                "rounded-lg border px-2.5 py-1 text-xs font-medium transition",
                days.join() === p.value.join() ? "border-text text-text" : "border-border text-muted hover:text-text",
              )}
            >
              {p.label}
            </button>
          ))}
          <span className="ms-auto text-xs text-muted">{days.length ? describe(days) : t("noDay")}</span>
        </div>
      </fieldset>

      <div>
        {!showPlan ? (
          <button type="button" onClick={() => setShowPlan(true)} className="text-start text-sm font-medium text-accent-strong dark:text-accent">
            {t("planAdd")}
          </button>
        ) : (
          <fieldset>
            <legend className="mb-1 text-sm font-medium">{t("planTitle")}</legend>
            <p className="mb-2 text-xs text-muted">{t("planHint")}</p>
            <div className="space-y-2">
              {days.map((d) => (
                <label key={d} className="flex items-center gap-2">
                  <span className="w-24 shrink-0 truncate text-sm text-muted">{fmt.weekdayLong(d)}</span>
                  <input
                    dir="auto"
                    value={notes[String(d)] ?? ""}
                    onChange={(e) => setNotes((n) => ({ ...n, [String(d)]: e.target.value }))}
                    maxLength={60}
                    placeholder={t(`plan${d}`)}
                    className="h-10 min-w-0 flex-1 rounded-xl border border-border bg-surface px-3 text-[16px] outline-none placeholder:text-muted/60 focus:border-accent focus:ring-4 focus:ring-accent/15"
                  />
                </label>
              ))}
            </div>
          </fieldset>
        )}
      </div>

      <fieldset>
        <legend className="mb-2 text-sm font-medium">{t("color")}</legend>
        <div className="flex flex-wrap gap-2.5">
          {HABIT_COLORS.map((c, i) => (
            <button
              key={c}
              type="button"
              aria-label={t("colorAria", { n: fmt.num(i + 1) })}
              aria-pressed={color === c}
              onClick={() => setColor(c)}
              className={cn("size-9 rounded-full transition", color === c && "ring-4 ring-offset-2 ring-offset-surface")}
              style={{ backgroundColor: c, ["--tw-ring-color" as string]: `${c}66` }}
            />
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="mb-2 text-sm font-medium">{t("icon")}</legend>
        <div className="grid grid-cols-5 gap-2">
          {HABIT_ICONS.map((i) => (
            <button
              key={i}
              type="button"
              aria-pressed={icon === i}
              onClick={() => setIcon(i)}
              className={cn("flex h-12 items-center justify-center rounded-2xl text-2xl transition", icon === i ? "bg-surface-2 ring-2" : "hover:bg-surface-2")}
              style={icon === i ? { ["--tw-ring-color" as string]: color } : undefined}
            >
              {i}
            </button>
          ))}
        </div>
      </fieldset>

      {!online && <Alert kind="info">{tc("offlineSaveHint")}</Alert>}
      {error && <Alert>{error}</Alert>}

      <div className="flex gap-3">
        <Button type="button" variant="secondary" className="flex-1" onClick={onDone}>
          {tc("cancel")}
        </Button>
        <Button type="submit" className="flex-1" loading={saving} disabled={!online}>
          {habit ? tc("save") : tc("create")}
        </Button>
      </div>
    </form>
  );
}

function DeleteConfirm({ habit, onDone }: { habit: Habit; onDone: () => void }) {
  const { deleteHabit } = useHabits();
  const online = useOnline();
  const t = useTranslations("habits");
  const tc = useTranslations("common");
  const errorText = useErrorText();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  return (
    <div className="space-y-4">
      <p className="text-[15px]">
        {habit.icon} {t.rich("deleteText", { name: habit.name, b })}
      </p>
      {!online && <Alert kind="info">{tc("offlineDeleteHint")}</Alert>}
      {error && <Alert>{error}</Alert>}
      <div className="flex gap-3">
        <Button variant="secondary" className="flex-1" onClick={onDone}>
          {tc("cancel")}
        </Button>
        <Button
          variant="danger"
          className="flex-1"
          loading={busy}
          disabled={!online}
          onClick={async () => {
            setBusy(true);
            try {
              await deleteHabit(habit.id);
              onDone();
            } catch (err) {
              setError(errorText(err));
              setBusy(false);
            }
          }}
        >
          {tc("delete")}
        </Button>
      </div>
    </div>
  );
}
