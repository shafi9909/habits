import { PremiumView } from "./premium-view";

export default function PremiumPage() {
  return <PremiumView />;
}

// Inhalt wird bewusst erst im Browser gerendert (Login-Prüfung + Offline-Cache),
// daher keine Instant-Navigation-Prüfung für diese Seite.
export const instant = false;
