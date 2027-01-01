export function parseAmountCents(
  value: FormDataEntryValue | null,
  { allowNegative = true } = {},
) {
  const match = /^(-?)(\d{1,12})(?:[,.](\d{1,2}))?$/.exec(
    String(value ?? "").trim(),
  );

  if (!match) return null;

  const [, sign, euros, cents = ""] = match;
  if (sign === "-" && !allowNegative) return null;

  const amount = Number(euros) * 100 + Number(cents.padEnd(2, "0"));
  return sign === "-" ? -amount : amount;
}
