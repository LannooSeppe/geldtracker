"use client";

import { accountCaption } from "./account-caption";
import { useId, useState } from "react";

type Props = {
  accounts: { id: string; name: string; type: string }[];
  name?: string;
  label?: string;
  defaultValue?: string;
};

export function AccountPicker({ accounts, name = "account_id", label = "Rekening", defaultValue = "" }: Props) {
  const id = useId();
  const [missing, setMissing] = useState(false);
  const warning = "Kies eerst een rekening.";
  const selected = accounts.some((account) => account.id === defaultValue) ? defaultValue : "";

  return (
    <div className="min-w-0 text-sm font-medium">
      <label htmlFor={id}>{label}</label>
      <select
        id={id}
        name={name}
        required
        autoComplete="off"
        defaultValue={selected}
        aria-invalid={missing}
        aria-describedby={missing ? id + "-error" : undefined}
        onInvalid={() => setMissing(true)}
        onChange={() => setMissing(false)}
        className="mt-1 block h-11 w-full min-w-0 max-w-full rounded-lg border bg-background px-3 text-base invalid:text-muted-foreground aria-invalid:border-red-500"
      >
        <option value="" disabled>Kies een rekening</option>
        {["checking", "savings"].map((type) => {
          const group = accounts.filter((account) => account.type === type);
          return group.length > 0 && (
            <optgroup key={type} label={type === "checking" ? "Zichtrekeningen" : "Spaarrekeningen"}>
              {group.map((account) => (
                <option key={account.id} value={account.id}>{accountCaption(account, accounts)}</option>
              ))}
            </optgroup>
          );
        })}
      </select>
      {missing && <p id={id + "-error"} role="alert" className="mt-1 text-red-700 dark:text-red-300">{warning}</p>}
    </div>
  );
}
