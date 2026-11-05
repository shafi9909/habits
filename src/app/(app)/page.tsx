import { TodayView } from "./today-view";

export default function TodayPage() {
  return <TodayView />;
}

// Inhalt wird bewusst erst im Browser gerendert (Login-Prüfung + Offline-Cache),
// daher keine Instant-Navigation-Prüfung für diese Seite.
export const instant = false;
