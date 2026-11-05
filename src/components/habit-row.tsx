"use client";

import { useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { useFmt } from "@/i18n/provider";
import type { DayValue, Habit } from "@/lib/types";
import { Sheet, cn } from "./ui";

export function HabitIcon({ habit, size = "md" }: { habit: Pick<Habit, "icon" | "color">; size?: "sm" | "md" }) {
  return (
    <span
      className={cn(
        "flex shrink-0 items-center justify-center rounded-2xl",
        size === "md" ? "size-12 text-2xl" : "size-9 text-lg",
      )}
      style={{ backgroundColor: `${habit.color}22` }}
      aria-hidden
    >
      {habit.icon}
    </span>
  );
}

/** Kreis: leer (0 %), halb gefüllt (50 %), voll mit Haken (100 %). Bei RTL füllt er sich von rechts. */
export function ValueCircle({ value, color, size = 44 }: { value: DayValue; color: string; size?: number }) {
  return (
    // Nur der halbe Kreis wird bei RTL gespiegelt – Haken bleiben wie sie sind (auch in RTL-Sprachen üblich)
    <svg viewBox="0 0 44 44" width={size} height={size} aria-hidden className={value === 50 ? "rtl:-scale-x-100" : undefined}>
      {value === 100 ? (
        <>
          <circle cx="22" cy="22" r="21" fill={color} />
          <path d="M13 22.5l6 6 12-12.5" fill="none" stroke="white" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
        </>
      ) : (
        <>
          {value === 50 && <path d="M22 2 A20 20 0 0 0 22 42 Z" fill={color} />}
          <circle cx="22" cy="22" r="20" fill="none" stroke={value === 50 ? color : "var(--border)"} strokeWidth="2.5" />
        </>
      )}
    </svg>
  );
}

const LONG_PRESS_MS = 450;

/**
 * Antippen → onTap (0/50 → 100, 100 → 0). Lange drücken (oder Rechtsklick) → onLongPress (Auswahl 0/50/100).
 */
export function CheckButton({
  value,
  color,
  onTap,
  onLongPress,
  label,
}: {
  value: DayValue;
  color: string;
  onTap: () => void;
  onLongPress: () => void;
  label: string;
}) {
  const [anim, setAnim] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const longFired = useRef(false);
  const start = useRef<{ x: number; y: number } | null>(null);

  const cancel = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };
  const fireLong = () => {
    cancel();
    if (longFired.current) return;
    longFired.current = true;
    navigator.vibrate?.(25);
    onLongPress();
  };

  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={value === 100 ? true : value === 50 ? "mixed" : false}
      aria-label={label}
      onPointerDown={(e) => {
        longFired.current = false;
        start.current = { x: e.clientX, y: e.clientY };
        cancel();
        timer.current = setTimeout(fireLong, LONG_PRESS_MS);
      }}
      onPointerMove={(e) => {
        // beim Scrollen kein langes Drücken auslösen
        if (start.current && Math.hypot(e.clientX - start.current.x, e.clientY - start.current.y) > 10) cancel();
      }}
      onPointerUp={cancel}
      onTouchEnd={(e) => {
        // Nach langem Drücken keinen "Klick" erzeugen (der würde die Auswahl sofort wieder schließen)
        if (longFired.current) e.preventDefault();
      }}
      onPointerLeave={cancel}
      onPointerCancel={cancel}
      onContextMenu={(e) => {
        e.preventDefault(); // Android/Desktop: Kontextmenü = langes Drücken
        fireLong();
      }}
      onClick={() => {
        if (longFired.current) {
          longFired.current = false;
          return;
        }
        setAnim(true);
        navigator.vibrate?.(10);
        onTap();
      }}
      onAnimationEnd={() => setAnim(false)}
      className={cn("no-callout flex size-11 shrink-0 items-center justify-center rounded-full", anim && "animate-pop")}
    >
      <ValueCircle value={value} color={color} />
    </button>
  );
}

/** Auswahl 0 / 50 / 100 % (nach langem Drücken). */
export function ValueSheet({
  open,
  onClose,
  habit,
  value,
  dateLabel,
  onSelect,
}: {
  open: boolean;
  onClose: () => void;
  habit: Habit;
  value: DayValue;
  dateLabel: string;
  onSelect: (v: DayValue) => void;
}) {
  const t = useTranslations("habit");
  const fmt = useFmt();
  const options: DayValue[] = [0, 50, 100];
  return (
    <Sheet open={open} onClose={onClose} title={t("menuTitle")}>
      <p className="-mt-2 mb-4 text-sm text-muted">
        {habit.icon} {habit.name} · {dateLabel}
      </p>
      <div className="grid grid-cols-3 gap-2">
        {options.map((v) => (
          <button
            key={v}
            type="button"
            aria-pressed={value === v}
            onClick={() => {
              onSelect(v);
              onClose();
            }}
            className={cn(
              "flex flex-col items-center gap-2 rounded-2xl border-2 px-2 py-4 transition",
              value === v ? "border-text bg-surface-2" : "border-border hover:bg-surface-2",
            )}
          >
            <ValueCircle value={v} color={habit.color} size={40} />
            <span className="text-lg font-bold tabular-nums">{fmt.percent(v)}</span>
            <span className="text-xs text-muted">{t(`value${v}`)}</span>
          </button>
        ))}
      </div>
    </Sheet>
  );
}

export function HabitRow({
  habit,
  value,
  streak,
  note,
  noteLabel,
  dateLabel,
  onTap,
  onSelect,
}: {
  habit: Habit;
  value: DayValue;
  streak?: number;
  /** Plan für diesen Wochentag, z. B. "Rücken" */
  note?: string | null;
  noteLabel: string;
  /** Datum für die Auswahl nach langem Drücken, z. B. "Heute" */
  dateLabel: string;
  onTap: () => void;
  onSelect: (v: DayValue) => void;
}) {
  const t = useTranslations("habit");
  const [menu, setMenu] = useState(false);
  const daily = habit.days.length === 7;
  const done = value === 100;
  return (
    <li
      className={cn(
        "flex items-center gap-3 rounded-3xl border border-border bg-surface p-3 pe-4 transition",
        done && "opacity-80",
      )}
    >
      <HabitIcon habit={habit} />
      <div className="min-w-0 flex-1">
        {/* Nutzer-Inhalte (Name, Beschreibung, Plan) werden nicht übersetzt; dir="auto" richtet sie nach ihrer Schrift aus */}
        <p dir="auto" className={cn("truncate text-start font-semibold", done && "text-muted line-through decoration-2")}>
          {habit.name}
        </p>
        {note && (
          <p className="mt-0.5 mb-0.5 inline-flex max-w-full items-center gap-1 rounded-lg px-2 py-0.5 text-xs font-semibold" style={{ backgroundColor: `${habit.color}22` }}>
            <span className="text-muted">{noteLabel}:</span>
            <span dir="auto" className="truncate">{note}</span>
          </p>
        )}
        {value === 50 ? (
          <p className="text-xs font-semibold" style={{ color: habit.color }}>
            ◐ {t("half")}
          </p>
        ) : (
          habit.description && (
            <p dir="auto" className="truncate text-start text-sm text-muted">
              {habit.description}
            </p>
          )
        )}
        {streak !== undefined && streak > 0 && (
          <p className="text-xs font-medium text-orange-500">
            {daily ? t("streakDays", { count: streak }) : t("streakTimes", { count: streak })}
          </p>
        )}
      </div>
      <CheckButton
        value={value}
        color={habit.color}
        onTap={onTap}
        onLongPress={() => setMenu(true)}
        label={done ? t("markUndone", { name: habit.name }) : t("markDone", { name: habit.name })}
      />
      <ValueSheet open={menu} onClose={() => setMenu(false)} habit={habit} value={value} dateLabel={dateLabel} onSelect={onSelect} />
    </li>
  );
}
