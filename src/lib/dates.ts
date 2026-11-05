/** Datumshilfen. Ein Tag wird immer als lokaler String "YYYY-MM-DD" behandelt. */

export function toKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function fromKey(key: string): Date {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function todayKey(): string {
  return toKey(new Date());
}

export function addDays(key: string, n: number): string {
  const d = fromKey(key);
  d.setDate(d.getDate() + n);
  return toKey(d);
}

/** Montag der Woche, in der `key` liegt. */
export function startOfWeek(key: string): string {
  const d = fromKey(key);
  const dow = (d.getDay() + 6) % 7; // Mo = 0
  d.setDate(d.getDate() - dow);
  return toKey(d);
}

export function startOfMonth(key: string): string {
  return key.slice(0, 8) + "01";
}

export function daysInMonth(year: number, month0: number): number {
  return new Date(year, month0 + 1, 0).getDate();
}

/** Lokaler Tag eines ISO-Zeitstempels (z. B. created_at). */
export function keyFromTimestamp(iso: string): string {
  return toKey(new Date(iso));
}
