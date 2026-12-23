export type Booking = {
  id: string;
  date: string;
  description: string;
  cents: number;
  category: string;
  merchant: string | null;
  ref: string | null;
  alias: string | null;
  receipt: boolean;
  transfer: boolean;
  fixed: boolean;
};
export type Snapshot = { balance: number; version: string; history: Booking[] };
export type Scan = {
  date: string | null;
  description: string;
  cents: number | null;
  category: string;
  status: "booked" | "pending" | "uncertain" | "foreign";
  internal: boolean;
  ref: string | null;
};
export type Row = Scan & {
  source: number;
  original: string;
  choice: string;
  other: string;
};
export type Context = {
  rules?: {pattern:string;category:string}[];
  history: Booking[];
  labels: string[];
  fixed: { description: string; amount_cents: number; category: string }[];
  accounts: { id: string; name: string; type: string }[];
};
const key = (s?: string | null) =>
  (s || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]/g, "");
const near = (a: string | null, b: string) =>
  !!a && Math.abs(Date.parse(a) - Date.parse(b)) <= 3 * 86400000;
function sameName(row: Scan, b: Booking) {
  const name = key(row.description);
  return (
    !!name && [b.alias, b.merchant, b.description].some((s) => key(s) === name)
  );
}

export function inspect(row: Row, rows: Row[], ctx: Context) {
  const index = rows.indexOf(row);
  const known = row.ref && ctx.history.find((b) => b.ref === row.ref);
  const repeated =
    row.ref && rows.slice(0, index).some((b) => b.ref === row.ref);
  const candidates = ctx.history.filter(
    (b) =>
      row.cents === b.cents &&
      near(row.date, b.date) &&
      !(row.ref && b.ref && row.ref !== b.ref),
  );
  const exact = candidates.filter(
    (b) => row.date === b.date && sameName(row, b),
  );
  // Consume each existing occurrence once. Overlapping screenshots remain reviewable.
  const siblings = rows.filter(
    (b) =>
      b.date === row.date &&
      b.cents === row.cents &&
      key(b.description) === key(row.description) &&
      !(row.ref && b.ref && row.ref !== b.ref),
  );
  const hit = known || exact[siblings.indexOf(row)];
  const fixed = ctx.fixed.find(
    (b) =>
      row.cents &&
      row.cents < 0 &&
      key(b.description) &&
      (key(row.description).includes(key(b.description)) ||
        b.amount_cents === -row.cents),
  );
  const account = ctx.accounts.find(
    (a) =>
      key(a.name).length >= 4 && key(row.description).includes(key(a.name)),
  );
  const internal =
    row.internal ||
    !!account ||
    /eigen rekening|spaarrekening|spaarboek|interne overschrijving/i.test(
      row.description,
    );
  const blocked =
    row.status === "pending"
      ? "Gereserveerd"
      : row.status === "foreign"
        ? "Geen eurobedrag"
        : repeated
          ? "Dezelfde bankreferentie"
          : known
            ? "Referentie al gekoppeld"
            : "";
  // Different crops can change the spelling of a merchant.
  const overlap = rows.some(
    (b) =>
      b.source !== row.source &&
      b.cents === row.cents &&
      b.date === row.date &&
      !(row.ref && b.ref && row.ref !== b.ref),
  );
  const reason =
    blocked ||
    (row.status === "uncertain" || !row.date || !row.cents || !row.description
      ? "Onzeker gelezen"
      : hit
        ? "Al geboekt"
        : overlap
          ? "Mogelijke overlap"
          : candidates.some((b) => b.transfer)
            ? "Mogelijke overschrijving"
            : candidates.some((b) => b.receipt)
              ? "Mogelijke bon"
              : candidates.length
                ? "Mogelijke dubbel"
                : internal
                  ? "Eigen rekening?"
                  : fixed
                    ? "Mogelijke vaste kost"
                    : siblings.length > 1
                      ? "Zelfde betaling meermaals"
                      : "Nieuw");
  return { reason, blocked, hit, candidates, internal, account, fixed };
}

export function prepare(
  scans: (Scan & { source: number })[],
  ctx: Context,
): Row[] {
  const rows = scans.map((s) => ({
    ...s,
    original: s.description,
    choice: "",
    other: "",
  }));
  for (const row of rows) {
    const info = inspect(row, rows, ctx);
    const past = ctx.history.filter(
      (b) =>
        !b.transfer &&
        b.category &&
        Math.sign(b.cents) === Math.sign(row.cents || 0),
    );
    const previous =
      past.find((b) => sameName(row, b)) ||
      past.find((b) =>
        [b.merchant, b.alias, b.description].some(
          (name) =>
            key(name).length >= 5 && key(row.description).startsWith(key(name)),
        ),
      );
    const rule=ctx.rules?.filter(v=>row.description.toLowerCase().includes(v.pattern.toLowerCase())).sort((a,b)=>b.pattern.length-a.pattern.length)[0];
    row.category = rule?.category ||
      previous?.category ||
      (info.fixed && key(row.description).includes(key(info.fixed.description))
        ? info.fixed.category
        : "") ||
      ctx.labels.find((l) => key(l) === key(row.category)) ||
      row.category;
    if (info.internal)
      row.other =
        info.account?.id ||
        (ctx.accounts.length === 1 ? ctx.accounts[0].id : "");
    row.choice = info.reason === "Nieuw" ? "add" : "";
  }
  return rows;
}
