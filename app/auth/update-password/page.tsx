import { AuthScreen } from "@/components/auth/auth-screen";
import { UpdatePasswordForm } from "@/components/auth/update-password-form";

export default function Page() {
  return (
    <AuthScreen>
      <UpdatePasswordForm />
    </AuthScreen>
  );
}
