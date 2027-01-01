import { AuthScreen } from "@/components/auth/auth-screen";
import { LoginForm } from "@/components/auth/login-form";

export default function Page() {
  return (
    <AuthScreen backToHome showPreview>
      <LoginForm />
    </AuthScreen>
  );
}
