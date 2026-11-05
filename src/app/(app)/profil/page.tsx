import { ProfileView } from "./profile-view";

export default function ProfilePage() {
  return <ProfileView />;
}

// Inhalt wird bewusst erst im Browser gerendert (Login-Prüfung + Offline-Cache),
// daher keine Instant-Navigation-Prüfung für diese Seite.
export const instant = false;
