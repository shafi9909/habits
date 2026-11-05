import { CalendarView } from "./calendar-view";

export default function CalendarPage() {
  return <CalendarView />;
}

// Inhalt wird bewusst erst im Browser gerendert (Login-Prüfung + Offline-Cache),
// daher keine Instant-Navigation-Prüfung für diese Seite.
export const instant = false;
