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
const day = 86400000;
const key = (s?: string | null) =>
  (s || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]/g, "");
const distance = (a: string, b: string) =>
  Math.abs(Date.parse(a) - Date.parse(b)) / day;

// Words that banks add around the name of a shop.
const noise = new Set(
  (
    "betaling aankoop bancontact payconiq maestro mastercard visa debit kaart kaartbetaling " +
    "overschrijving europese instant domiciliering apple google pay contactloos online " +
    "via met naar van aan bij de het een en nv bv bvba sa srl belgium belgie be www com eur"
  ).split(" "),
);
function words(text?: string | null) {
  const all = (text || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
  const useful = all.filter((w) => !noise.has(w) && !/^\d+$/.test(w));
  return useful.length ? useful : all;
}
// Letter pairs of a text with how often each occurs, kept because texts are compared many times.
const pairCache = new Map<string, Map<number, number>>();
function pairsOf(text: string) {
  let pairs = pairCache.get(text);
  if (!pairs) {
    pairs = new Map();
    for (let i = 1; i < text.length; i++) {
      const pair = text.charCodeAt(i - 1) * 65536 + text.charCodeAt(i);
      pairs.set(pair, (pairs.get(pair) ?? 0) + 1);
    }
    if (pairCache.size > 40000) pairCache.clear();
    pairCache.set(text, pairs);
  }
  return pairs;
}
// How alike two texts are, or 0 when they can never reach the needed score.
function dice(a: string, b: string, needed = 0) {
  if (a.length < 2 || b.length < 2) return a === b ? 1 : 0;
  const total = a.length + b.length - 2;
  if ((2 * (Math.min(a.length, b.length) - 1)) / total < needed) return 0;
  const other = pairsOf(b);
  let shared = 0;
  for (const [pair, count] of pairsOf(a)) shared += Math.min(count, other.get(pair) ?? 0);
  return (2 * shared) / total;
}
// 1 is the same name, 0 has nothing in common. From 0.6 we treat names as the same shop.
export const sameShop = 0.6;
// The same names are compared many times in one import, so the prepared text is kept.
type Name = { key: string; words: string[]; joined: string };
const prepared = new Map<string, Name>();
function nameOf(text: string) {
  let name = prepared.get(text);
  if (!name) {
    const list = words(text);
    name = { key: key(text), words: list, joined: list.join("") };
    if (prepared.size > 20000) prepared.clear();
    prepared.set(text, name);
  }
  return name;
}
export function similarity(a?: string | null, b?: string | null) {
  const first = nameOf(a || ""),
    second = nameOf(b || "");
  if (!first.key || !second.key) return 0;
  if (first.key === second.key) return 1;
  const x = first.words,
    y = second.words;
  const [short, long] = x.length <= y.length ? [x, y] : [y, x];
  const shared = short.filter((w) =>
    long.some((v) => v === w || (w.length >= 5 && v.length >= 5 && dice(v, w, 0.75) >= 0.75)),
  );
  const overlap = shared.some((w) => w.length >= 3)
    ? (0.95 * shared.length) / short.length
    : 0;
  return Math.max(overlap, 0.95 * dice(first.joined, second.joined));
}
const names = (b: Booking) => [b.alias, b.merchant, b.description];

export type Level = "new" | "check" | "known" | "skip";
export type Info = {
  reason: string;
  level: Level;
  blocked: string;
  hit?: Booking;
  candidates: Booking[];
  internal: boolean;
  account?: Context["accounts"][number];
  fixed?: Context["fixed"][number];
};

export function inspectAll(rows: Row[], ctx: Context): Info[] {
  const otherRef = (a: string | null, b: string | null) => !!a && !!b && a !== b;
  const base = rows.map((row, index) => {
    const account = ctx.accounts.find(
      (a) => key(a.name).length >= 4 && key(row.description).includes(key(a.name)),
    );
    const known = row.ref ? ctx.history.find((b) => b.ref === row.ref) : undefined;
    const repeated =
      !!row.ref && rows.slice(0, index).some((b) => b.ref === row.ref);
    return {
      account,
      known,
      internal:
        row.internal ||
        !!account ||
        /eigen rekening|spaarrekening|spaarboek|interne overschrijving/i.test(
          row.description,
        ),
      blocked:
        row.status === "pending"
          ? "Gereserveerd"
          : row.status === "foreign"
            ? "Geen eurobedrag"
            : repeated
              ? "Dezelfde bankreferentie"
              : known
                ? "Referentie al gekoppeld"
                : "",
    };
  });

  // The same line can be visible on two screenshots. Two equal lines on one screenshot are two
  // payments, so every line can explain only one line of each later screenshot.
  const twins = new Map<number, number>();
  const overlaps = new Set<number>();
  const used = new Set<string>();
  rows.forEach((row, i) => {
    if (base[i].blocked || !row.date || !row.cents) return;
    const same = rows
      .map((other, j) => ({ other, j }))
      .filter(
        ({ other, j }) =>
          other.source < row.source &&
          !twins.has(j) &&
          !base[j].blocked &&
          other.date === row.date &&
          other.cents === row.cents &&
          !otherRef(row.ref, other.ref) &&
          !used.has(row.source + ":" + j),
      )
      .map(({ other, j }) => ({ j, score: similarity(row.description, other.description) }))
      .sort((a, b) => b.score - a.score)[0];
    if (!same) return;
    if (same.score >= sameShop) {
      twins.set(i, same.j);
      used.add(row.source + ":" + same.j);
    } else overlaps.add(i);
  });

  const byAmount = new Map<number, Booking[]>();
  const byAlias = new Map<string, Booking[]>();
  const collect = <K,>(map: Map<K, Booking[]>, id: K, booking: Booking) => {
    const list = map.get(id);
    if (list) list.push(booking);
    else map.set(id, [booking]);
  };
  for (const booking of ctx.history) {
    collect(byAmount, booking.cents, booking);
    if (booking.alias) collect(byAlias, nameOf(booking.alias).key, booking);
  }

  // Give every existing booking to the single line that fits best.
  const pairs: { row: number; booking: Booking; score: number; sure: boolean }[] = [];
  rows.forEach((row, i) => {
    if (base[i].blocked || twins.has(i) || !row.date || !row.cents) return;
    // Names you linked before teach us which shop hides behind a bank name.
    const learned = byAlias.get(nameOf(row.description).key) ?? [];
    const mine = [row.description, ...learned.flatMap((b) => [b.merchant, b.description])];
    for (const booking of byAmount.get(row.cents) ?? []) {
      if (otherRef(row.ref, booking.ref)) continue;
      const days = distance(row.date, booking.date);
      if (!(days <= 3)) continue;
      const name = Math.max(
        ...mine.flatMap((a) => names(booking).map((b) => similarity(a, b))),
      );
      const fits =
        name >= sameShop || booking.fixed || (booking.transfer && base[i].internal);
      if (fits)
        pairs.push({
          row: i,
          booking,
          score: 3 + name - days,
          sure: name >= sameShop && days === 0,
        });
    }
  });
  pairs.sort((a, b) => Number(b.sure) - Number(a.sure) || b.score - a.score || a.row - b.row);
  const hits = new Map<number, (typeof pairs)[number]>();
  const taken = new Map<string, number>();
  for (const pair of pairs) {
    if (hits.has(pair.row) || taken.has(pair.booking.id)) continue;
    hits.set(pair.row, pair);
    taken.set(pair.booking.id, pair.row);
  }

  return rows.map((row, i) => {
    const { account, known, internal, blocked } = base[i];
    const pair = hits.get(i);
    const hit = known ?? pair?.booking;
    const free = (byAmount.get(row.cents ?? 0) ?? []).filter(
      (b) =>
        !!row.date &&
        !otherRef(row.ref, b.ref) &&
        (taken.get(b.id) ?? i) === i,
    );
    const candidates = free.filter((b) => distance(row.date!, b.date) <= 3);
    const late = free.some((b) => {
      const days = distance(row.date!, b.date);
      return (
        days > 3 &&
        days <= 5 &&
        names(b).some((name) => similarity(row.description, name) >= sameShop)
      );
    });
    const siblings = rows.filter(
      (b) =>
        b.source === row.source &&
        b.date === row.date &&
        b.cents === row.cents &&
        key(b.description) === key(row.description) &&
        !otherRef(row.ref, b.ref),
    );
    const fixed = ctx.fixed.find(
      (b) =>
        !!row.cents &&
        row.cents < 0 &&
        !!key(b.description) &&
        (key(row.description).includes(key(b.description)) ||
          b.amount_cents === -row.cents),
    );
    const twin = twins.get(i);
    const result = (reason: string, level: Level): Info => ({
      reason, level, blocked, hit, candidates, internal, account, fixed,
    });
    if (blocked) return result(blocked, known ? "known" : "skip");
    if (twin !== undefined)
      return result("Staat al op beeld " + rows[twin].source, "skip");
    if (row.status === "uncertain" || !row.date || !row.cents || !row.description)
      return result("Onzeker gelezen", "check");
    if (pair?.sure) return result("Al geboekt", "known");
    if (pair) return result("Waarschijnlijk al geboekt", "check");
    if (overlaps.has(i)) return result("Mogelijke overlap", "check");
    if (candidates.some((b) => b.transfer))
      return result("Mogelijke overschrijving", "check");
    if (candidates.some((b) => b.receipt)) return result("Mogelijke bon", "check");
    if (candidates.length || late) return result("Mogelijke dubbel", "check");
    if (internal) return result("Eigen rekening?", "check");
    if (fixed) return result("Mogelijke vaste kost", "check");
    if (siblings.length > 1)
      return result("Zelfde betaling meermaals", "check");
    return result("Nieuw", "new");
  });
}

export function inspect(row: Row, rows: Row[], ctx: Context) {
  return inspectAll(rows, ctx)[rows.indexOf(row)];
}

// One entry per name keeps the import fast with thousands of bookings. The newest booking wins.
function labelExamples(history: Booking[]) {
  const seen = new Set<string>();
  const examples: { name: string; booking: Booking }[] = [];
  for (const booking of history) {
    if (booking.transfer || !booking.category) continue;
    for (const name of names(booking)) {
      const id = Math.sign(booking.cents) + key(name);
      if (!name || !key(name) || seen.has(id)) continue;
      seen.add(id);
      examples.push({ name, booking });
    }
  }
  return examples;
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
  const info = inspectAll(rows, ctx);
  const examples = labelExamples(ctx.history);
  const exact = new Map(examples.map(({ name, booking }) => [Math.sign(booking.cents) + key(name), booking]));
  const suggested = new Map<string, Booking | undefined>();
  rows.forEach((row, i) => {
    const { reason, hit, fixed, internal, account } = info[i];
    const id = Math.sign(row.cents || 0) + key(row.description);
    let previous = exact.get(id) ?? suggested.get(id);
    if (!previous && !suggested.has(id)) {
      let best = sameShop - 0.001;
      for (const { name, booking } of examples) {
        if (Math.sign(booking.cents) !== Math.sign(row.cents || 0)) continue;
        const score = similarity(row.description, name);
        if (score > best) {
          best = score;
          previous = booking;
        }
      }
      suggested.set(id, previous);
    }
    const rule = ctx.rules
      ?.filter((v) => row.description.toLowerCase().includes(v.pattern.toLowerCase()))
      .sort((a, b) => b.pattern.length - a.pattern.length)[0];
    row.category =
      rule?.category ||
      previous?.category ||
      (fixed && key(row.description).includes(key(fixed.description))
        ? fixed.category
        : "") ||
      ctx.labels.find((l) => key(l) === key(row.category)) ||
      row.category;
    if (internal)
      row.other =
        account?.id || (ctx.accounts.length === 1 ? ctx.accounts[0].id : "");
    row.choice =
      reason === "Nieuw"
        ? "add"
        : hit && !hit.alias && /al geboekt$/i.test(reason)
          ? "link:" + hit.id
          : "";
  });
  return rows;
}

export type FoundAccount = {
  name: string;
  kind: "checking" | "savings" | "unknown";
  digits: string | null;
  cents: number;
};
type OwnAccount = { id: string; name: string; type: string; digits?: string | null };
// Only answers when a single account fits, so a balance never lands on a guessed account.
export function findAccount(found: FoundAccount, accounts: OwnAccount[]) {
  const byDigits = found.digits
    ? accounts.filter((a) => a.digits === found.digits)
    : [];
  if (byDigits.length === 1) return byDigits[0];
  const byName = accounts.filter(
    (a) =>
      (found.kind === "unknown" || a.type === found.kind) &&
      !(found.digits && a.digits) &&
      similarity(a.name, found.name) >= 0.9,
  );
  return byName.length === 1 ? byName[0] : undefined;
}
