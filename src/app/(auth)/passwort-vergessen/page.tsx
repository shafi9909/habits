import { ForgotForm } from "./forgot-form";

export default function ForgotPage() {
  return <ForgotForm />;
}

// Inhalt wird bewusst erst im Browser gerendert (Login-Prüfung + Offline-Cache),
// daher keine Instant-Navigation-Prüfung für diese Seite.
export const instant = false;
