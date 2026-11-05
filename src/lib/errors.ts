/** Fehler mit Übersetzungsschlüssel aus dem Namespace "errors" (z. B. "offline", "habitLimit"). */
export class AppError extends Error {
  constructor(
    public code: "offline" | "saveHabit" | "saveChanges" | "deleteHabit" | "migration" | "habitLimit",
    public values?: Record<string, string | number>,
  ) {
    super(code);
  }
}
