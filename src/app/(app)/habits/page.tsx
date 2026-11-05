import { HabitsView } from "./habits-view";

export default function HabitsPage() {
  return <HabitsView />;
}

// Inhalt wird bewusst erst im Browser gerendert (Login-Prüfung + Offline-Cache),
// daher keine Instant-Navigation-Prüfung für diese Seite.
export const instant = false;
