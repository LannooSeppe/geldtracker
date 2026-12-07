import { AuthScreen } from "@/components/auth-screen";
import { LoginForm } from "@/components/login-form";

export default function Page() {
  return (
    <AuthScreen backToHome showPreview>
      <LoginForm />
    </AuthScreen>
  );
}
