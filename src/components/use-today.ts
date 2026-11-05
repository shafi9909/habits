"use client";

import { useEffect, useState } from "react";
import { todayKey } from "@/lib/dates";

/** Heutiges Datum als "YYYY-MM-DD"; springt um Mitternacht automatisch weiter. */
export function useToday(): string {
  const [today, setToday] = useState(todayKey);
  useEffect(() => {
    const id = setInterval(() => setToday(todayKey()), 60_000);
    const onVisible = () => setToday(todayKey());
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);
  return today;
}
