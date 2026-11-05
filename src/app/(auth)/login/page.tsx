import { LoginForm } from "./login-form";

export default function LoginPage() {
  return <LoginForm />;
}

// Inhalt wird bewusst erst im Browser gerendert (Login-Prüfung + Offline-Cache),
// daher keine Instant-Navigation-Prüfung für diese Seite.
export const instant = false;
