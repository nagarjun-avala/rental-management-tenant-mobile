import { ForgotPassword } from "@/components/forgot-password";
import { useSession } from "@/lib/session";

/** From Settings → Password, when the current password is forgotten: the reset link goes to the signed-in email. */
export default function ForgotFromSettings() {
  const email = useSession((s) => s.user?.email);
  return <ForgotPassword email={email} fallback="/settings/password" />;
}
