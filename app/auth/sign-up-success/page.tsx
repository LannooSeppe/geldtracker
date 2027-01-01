import { AuthScreen } from "@/components/auth/auth-screen";
import { ResendSignUpConfirmation } from "@/components/auth/resend-sign-up-confirmation";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default function Page() {
  return (
    <AuthScreen>
      <Card className="rounded-3xl">
        <CardHeader>
          <CardTitle className="text-2xl">
            Je account is aangemaakt
          </CardTitle>
          <CardDescription>Bevestig je e-mailadres</CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            Open de link in je bevestigingsmail. Daarna kun je inloggen.
          </p>
          <ResendSignUpConfirmation />
        </CardContent>
      </Card>
    </AuthScreen>
  );
}
