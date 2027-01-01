"use client";

import { useFormStatus } from "react-dom";

export function AccountSubmitButton() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className="min-h-11 rounded-xl bg-primary px-4 font-medium text-primary-foreground hover:opacity-90 disabled:opacity-60">
      {pending ? "Rekening opslaan…" : "Rekening opslaan"}
    </button>
  );
}
