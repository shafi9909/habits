"use client";

import { useEffect, useState } from "react";

export type ThemeChoice = "system" | "light" | "dark";
const KEY = "theme";

/** Läuft vor dem ersten Rendern im <head>, damit es beim Laden nicht hell aufblitzt. */
export const themeScript = `(function(){try{var t=localStorage.getItem("${KEY}")||"system";var d=t==="dark"||(t==="system"&&matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.classList.toggle("dark",d)}catch(e){}})()`;

function apply(choice: ThemeChoice) {
  const dark =
    choice === "dark" ||
    (choice === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.classList.toggle("dark", dark);
}

export function useTheme() {
  const [choice, setChoice] = useState<ThemeChoice>("system");

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- Wert existiert erst im Browser
    setChoice(storedChoice());
  }, []);

  const set = (c: ThemeChoice) => {
    try {
      localStorage.setItem(KEY, c);
    } catch {}
    setChoice(c);
    apply(c);
  };

  return [choice, set] as const;
}

function storedChoice(): ThemeChoice {
  try {
    return (localStorage.getItem(KEY) as ThemeChoice) || "system";
  } catch {
    return "system";
  }
}

/** Folgt der Systemeinstellung, auch während die App offen ist (wenn "System" gewählt ist). */
export function ThemeWatcher() {
  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => apply(storedChoice());
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);
  return null;
}
