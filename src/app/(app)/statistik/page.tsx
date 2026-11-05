import { StatsView } from "./stats-view";

export default function StatsPage() {
  return <StatsView />;
}

// Inhalt wird bewusst erst im Browser gerendert (Login-Prüfung + Offline-Cache),
// daher keine Instant-Navigation-Prüfung für diese Seite.
export const instant = false;
