import { RegisterForm } from "./register-form";

export default function RegisterPage() {
  return <RegisterForm />;
}

// Inhalt wird bewusst erst im Browser gerendert (Login-Prüfung + Offline-Cache),
// daher keine Instant-Navigation-Prüfung für diese Seite.
export const instant = false;
