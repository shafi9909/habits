/** Fehler mit Übersetzungsschlüssel aus dem Namespace "errors". */
export class AppError extends Error {
  constructor(
    public code: "offline" | "saveHabit" | "saveChanges" | "deleteHabit" | "migration",
    public values?: Record<string, string | number>,
  ) {
    super(code);
  }
}
