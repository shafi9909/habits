export type Habit = {
  id: string;
  user_id: string;
  name: string;
  description: string | null;
  color: string;
  icon: string;
  sort_order: number;
  /** Fällige Wochentage: 0 = Montag … 6 = Sonntag */
  days: number[];
  /** Plan pro Wochentag, z. B. { "2": "Rücken" } */
  day_notes: Record<string, string>;
  created_at: string;
};

export type HabitInput = {
  name: string;
  description: string | null;
  color: string;
  icon: string;
  days: number[];
  day_notes: Record<string, string>;
};

/** Erledigungsgrad eines Tages: 0 = nicht erledigt, 50 = halb, 100 = erledigt */
export type DayValue = 0 | 50 | 100;

/** Pro Habit: Tag "YYYY-MM-DD" -> 50 oder 100 (fehlend = 0). */
export type Entries = Record<string, Map<string, number>>;

/** Gespeichertes Format im localStorage: { habitId: { "YYYY-MM-DD": 50|100 } } */
export type EntryRecord = Record<string, Record<string, number>>;

export const FREE_HABIT_LIMIT = 3;
export const PREMIUM_PRICE_EUR = 2;

/** PayPal.me-Link für Premium (Betrag im Link muss zu PREMIUM_PRICE_EUR passen). Öffnet in neuem Tab. */
export const PAYPAL_ME_URL = "https://paypal.me/MohammadShafiAmiry/2EUR";

/** Stripe-Checkout-Button auf /premium anzeigen. false = nur PayPal.me + Aktivierungscode. */
export const STRIPE_CHECKOUT_ENABLED = false;

export const HABIT_COLORS = [
  "#10b981", // Smaragd
  "#3b82f6", // Blau
  "#8b5cf6", // Violett
  "#ec4899", // Pink
  "#f43f5e", // Rot
  "#f97316", // Orange
  "#eab308", // Gelb
  "#14b8a6", // Türkis
];

export const HABIT_ICONS = [
  "✅", "💧", "🏃", "🧘", "📚", "🥗", "😴", "💪",
  "🚶", "🦷", "💊", "🧠", "✍️", "🎸", "🌱", "🚭",
  "☀️", "🧹", "💰", "📵", "🧃", "🏋️", "🍎", "🚴", "🏊",
];
