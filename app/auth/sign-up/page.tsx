import { AuthScreen } from "@/components/auth/auth-screen";
import { SignUpForm } from "@/components/auth/sign-up-form";

export default function Page() {
  return (
    <AuthScreen>
      <SignUpForm />
    </AuthScreen>
  );
}
