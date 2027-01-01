import { isAuthError } from "@supabase/supabase-js";

const messages: Record<string, string> = {
  email_address_invalid: "Dit e-mailadres is niet geldig.",
  email_address_not_authorized: "Naar dit e-mailadres kan geen mail worden verstuurd.",
  email_exists: "Er bestaat al een account met dit e-mailadres.",
  over_email_send_rate_limit: "Er zijn te veel mails aangevraagd. Probeer het straks opnieuw.",
  over_request_rate_limit: "Je hebt te vaak geprobeerd. Wacht even en probeer het opnieuw.",
  same_password: "Kies een ander wachtwoord dan je huidige.",
  signup_disabled: "Nieuwe accounts zijn momenteel uitgeschakeld.",
  user_already_exists: "Er bestaat al een account met dit e-mailadres.",
  weak_password: "Dit wachtwoord is te zwak. Kies een langer wachtwoord met letters en cijfers.",
};

// Supabase answers in English, so translate the codes we know and fall back to our own text.
export function authErrorMessage(error: unknown, fallback: string) {
  if (!isAuthError(error)) return fallback;
  if (error.name === "AuthSessionMissingError") return "Je link is verlopen. Vraag een nieuwe aan.";
  return messages[error.code ?? ""] ?? fallback;
}
