import { AuthScreen } from "@/components/auth-screen";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Suspense } from "react";

async function ErrorContent({
  searchParams,
}: {
  searchParams: Promise<{ error: string }>;
}) {
  const params = await searchParams;

  return (
    <>
      {params?.error ? (
        <p className="text-sm text-muted-foreground">
          Foutcode {params.error}
        </p>
      ) : (
        <p className="text-sm text-muted-foreground">
          De aanvraag kon niet worden afgerond.
        </p>
      )}
    </>
  );
}

export default function Page({
  searchParams,
}: {
  searchParams: Promise<{ error: string }>;
}) {
  return (
    <AuthScreen>
      <Card className="rounded-3xl">
        <CardHeader>
          <CardTitle className="text-2xl">
            Er ging iets mis
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Suspense>
            <ErrorContent searchParams={searchParams} />
          </Suspense>
        </CardContent>
      </Card>
    </AuthScreen>
  );
}
