"use client";

import { useFormStatus } from "react-dom";

export function BookingButton() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending}
      className="min-h-11 w-full rounded-xl bg-primary px-4 py-2 font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-60 sm:w-auto">
      {pending ? "Bezig met opslaan…" : "Transactie opslaan"}
    </button>
  );
}
