import { useLocalSearchParams } from "expo-router";
import { ForgotPassword } from "@/components/forgot-password";

export default function ForgotPasswordScreen() {
  const { email } = useLocalSearchParams<{ email?: string }>();
  return <ForgotPassword email={email} fallback="/sign-in" />;
}
