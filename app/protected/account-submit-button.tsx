"use client";

import { useFormStatus } from "react-dom";

export function AccountSubmitButton() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className="min-h-11 rounded-xl bg-rose-700 px-4 font-medium text-white hover:bg-rose-800 disabled:opacity-60 dark:bg-rose-300 dark:text-rose-950 dark:hover:bg-rose-200">
      {pending ? "Rekening opslaan…" : "Rekening opslaan"}
    </button>
  );
}
