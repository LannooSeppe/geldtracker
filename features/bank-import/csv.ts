import { bankDate } from "./bank-date.ts";
import type { Scan } from "./match.ts";

export type Table = { headers: string[]; rows: string[][] };
// Every number is a column. -1 means the file does not have it.
export type Columns = {
  date: number; amount: number; debit: number; credit: number; sign: number; name: number; text: number;
  balance: number; currency: number; status: number; account: number; otherAccount: number;
};
export const maxCsvRows = 500;

export function decodeCsv(bytes: ArrayBuffer) {
  const head = new Uint8Array(bytes.slice(0, 2));
  if (head[0] === 0xff && head[1] === 0xfe) return new TextDecoder("utf-16le").decode(bytes);
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    // Belgian banks often still use the old Windows encoding.
    return new TextDecoder("windows-1252").decode(bytes);
  }
}

function split(text: string, separator: string) {
  const rows: string[][] = [];
  let row: string[] = [], cell = "", quoted = false;
  const endCell = () => { row.push(cell.replace(/\s+/g, " ").trim()); cell = ""; };
  const endRow = () => { endCell(); if (row.some(Boolean)) rows.push(row); row = []; };
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (quoted) {
      if (char !== '"') cell += char;
      else if (text[i + 1] === '"') { cell += '"'; i++; }
      else quoted = false;
    } else if (char === '"' && !cell.trim()) quoted = true;
    else if (char === separator) endCell();
    else if (char === "\n") endRow();
    else if (char !== "\r") cell += char;
  }
  endRow();
  return rows;
}

const plain = (text: string) => text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z/ ]+/g, " ").replace(/\s+/g, " ").trim();
const isDate = /\b(dat(um|e)|uitvoeringsdatum|boek(ings)?datum|valutadatum|verrichtingsdatum|started date|completed date)\b/;
const isAmount = /\b(bedrag|montant|amount)\b/;
const isDebit = /^(debet|debit|af|uitgaven?|retrait)\b/;
const isCredit = /^(credit|bij|inkomsten?|depot)\b/;

// Banks put account details above the real table, so the header is the first line that names a date and an amount.
export function readCsv(text: string): Table | null {
  const clean = text.replace(/^\ufeff/, "").replace(/^sep=.\r?\n/i, "");
  let best: string[][] = [];
  for (const separator of [";", ",", "\t"]) {
    const rows = split(clean, separator);
    const width = (list: string[][]) => list.slice(0, 60).filter((row) => row.length >= 3).reduce((n, row) => n + row.length, 0);
    if (width(rows) > width(best)) best = rows;
  }
  const names = best.slice(0, 40).map((row) => row.map(plain));
  let start = names.findIndex((row) => row.length >= 3 && row.some((cell) => isDate.test(cell)) &&
    row.some((cell) => isAmount.test(cell) || isDebit.test(cell) || isCredit.test(cell)));
  if (start < 0) start = names.findIndex((row) => row.length >= 3);
  if (start < 0) return null;
  const headers = best[start].map((header, index) => header || "Kolom " + (index + 1));
  const rows = best.slice(start + 1).filter((row) => row.length >= Math.min(3, headers.length))
    .map((row) => headers.map((_, index) => row[index] ?? ""));
  return rows.length ? { headers, rows } : null;
}

// Reads 1.234,56 and 1,234.56 and -12,5 and 12.50 EUR. Returns null when it is not clearly an amount.
export function csvCents(raw: string) {
  const text = raw.replace(/[\s\u00a0'’]|eur|€/gi, "").replace(/[−–]/g, "-");
  const parts = /^([+-]?)(\d[\d.,]*?)([+-]?)$/.exec(text);
  if (!parts) return null;
  let number = parts[2];
  const last = Math.max(number.lastIndexOf(","), number.lastIndexOf("."));
  const decimals = last < 0 ? 0 : number.length - last - 1;
  const marks = new Set(number.replace(/\d/g, ""));
  const count = number.replace(/\d/g, "").length;
  // A single kind of mark with three digits behind it separates thousands.
  const thousandsOnly = last >= 0 && marks.size === 1 && (count > 1 || decimals === 3);
  let cents = "00";
  if (last >= 0 && !thousandsOnly) {
    if (/[1-9]/.test(number.slice(last + 3))) return null;
    cents = number.slice(last + 1, last + 3).padEnd(2, "0");
    number = number.slice(0, last);
  }
  const groups = number.split(/[.,]/);
  if (groups.length > 1 && groups.slice(1).some((group) => group.length !== 3)) return null;
  const value = Number(groups.join("")) * 100 + Number(cents);
  if (!Number.isSafeInteger(value)) return null;
  return parts[1] === "-" || parts[3] === "-" ? -value : value;
}

export function csvDate(raw: string, today: string) {
  const text = raw.trim().split(/[ T]/)[0];
  const compact = /^(\d{4})(\d{2})(\d{2})$/.exec(text);
  return bankDate(compact ? compact.slice(1).join("-") : text.replace(/^(\d{4})[/.](\d{2})[/.](\d{2})$/, "$1-$2-$3"), today);
}

export function guessColumns({ headers, rows }: Table, today: string): Columns {
  const names = headers.map(plain);
  const sample = rows.slice(0, 50);
  const values = (index: number) => sample.map((row) => row[index]).filter(Boolean);
  const mostly = (index: number, test: (value: string) => boolean) => {
    const list = values(index);
    return list.length > 0 && list.filter(test).length >= list.length * 0.6;
  };
  const dates = (index: number) => mostly(index, (value) => csvDate(value, today) !== null);
  const cents = (index: number) => mostly(index, (value) => csvCents(value) !== null);
  const find = (patterns: RegExp[], fits: (index: number) => boolean = () => true) => {
    for (const pattern of patterns) {
      const index = names.findIndex((name, i) => pattern.test(name) && fits(i));
      if (index >= 0) return index;
    }
    return -1;
  };
  const filled = (index: number) => values(index).length > 0;
  const wordy = (index: number) => filled(index) && !dates(index) && !cents(index);
  const amount = find([/^(bedrag|montant|amount)$/, isAmount], cents);
  return {
    date: find([/boek(ings)?datum|date (de )?compta/, /uitvoeringsdatum|date d execution/, /^(datum|date)\b/, /completed date/, isDate], dates),
    amount,
    debit: amount < 0 ? find([isDebit], cents) : -1,
    credit: amount < 0 ? find([isCredit], cents) : -1,
    sign: find([/^(af ?\/? ?bij|debet ?\/? ?credit|debit ?\/? ?credit|d\/c|c\/d)$/], filled),
    name: find([/naam.*tegenpartij|nom.*contrepartie|counterparty name/, /^(tegenpartij|contrepartie|begunstigde|counterparty|naam ?\/ ?omschrijving)$/, /^description$/], wordy),
    text: find([/omschrijving|beschrijving|libelle|description/, /mededeling|communication|bericht/, /details?/, /type verrichting|transactie|type/], wordy),
    balance: find([/^(saldo|solde|balance)/], cents),
    currency: headers.findIndex((_, index) => mostly(index, (value) => /^[A-Z]{3}$/.test(value)) && values(index).includes("EUR")),
    status: find([/^(status|statut|state)$/], filled),
    account: find([/^(rekening|rekeningnummer|compte|numero de compte|account)$/], filled),
    otherAccount: find([/(rekening|rekeningnummer|compte|iban).*(tegenpartij|contrepartie)|tegenrekening/], filled),
  };
}

export const columnsReady = (columns: Columns) =>
  columns.date >= 0 && (columns.amount >= 0 || columns.debit >= 0 || columns.credit >= 0) && (columns.name >= 0 || columns.text >= 0);

const iban = /\b[A-Z]{2}\d{2}(?: ?[A-Z0-9]{4}){2,7}(?: ?[A-Z0-9]{1,3})?\b/g;
function tidy(text: string) {
  const short = text.replace(iban, " ").replace(/\b\d{4}[\dxX* ]{8,}\d{3,4}\b/g, " ")
    .replace(/\bmet (kbc-|crelan-|argenta-)?(debet|bank|krediet)?kaart\b.*$/i, " ")
    .replace(/^(betaling|aankoop|achat|paiement)\b.{0,40}?\d{1,2}[-/.]\d{1,2}([-/.]\d{2,4})?( ?(om|-|a|à)? ?\d{1,2}[.:u]\d{2}( uur)?)?/i, " ")
    .replace(/\s+/g, " ").replace(/^[\s,;:-]+|[\s,;:-]+$/g, "");
  return (short || text.replace(/\s+/g, " ").trim()).slice(0, 180).trim();
}

export type CsvRows = { rows: Scan[]; balance: number | null; unread: number; refused: number; first: string; last: string };

// ownDigits are the last four digits of your other accounts, used to recognise your own transfers.
export function csvToRows(table: Table, columns: Columns, today: string, options: {
  account?: string; ownDigits?: string[]; from?: string;
} = {}): CsvRows {
  const cell = (row: string[], index: number) => (index >= 0 ? row[index] ?? "" : "");
  const result: CsvRows = { rows: [], balance: null, unread: 0, refused: 0, first: "", last: "" };
  const balances: { date: string; cents: number }[] = [];
  for (const row of table.rows) {
    if (options.account && cell(row, columns.account) !== options.account) continue;
    const status = plain(cell(row, columns.status));
    if (/geweigerd|refus|revert|declin|fail|geannuleerd|annul/.test(status)) { result.refused++; continue; }
    const date = csvDate(cell(row, columns.date), today);
    let cents = columns.amount >= 0 ? csvCents(cell(row, columns.amount)) : null;
    if (columns.amount < 0) {
      const out = csvCents(cell(row, columns.debit)), into = csvCents(cell(row, columns.credit));
      if (out !== null || into !== null) cents = Math.abs(into ?? 0) - Math.abs(out ?? 0);
    }
    if (cents !== null && /^(af|d|debet|debit)$/.test(plain(cell(row, columns.sign)))) cents = -Math.abs(cents);
    if (!date || !cents) { result.unread++; continue; }
    if (!result.first || date < result.first) result.first = date;
    if (date > result.last) result.last = date;
    const balance = csvCents(cell(row, columns.balance));
    if (balance !== null) balances.push({ date, cents: balance });
    if (options.from && date < options.from) continue;
    const name = tidy(cell(row, columns.name)), text = tidy(cell(row, columns.text));
    const other = cell(row, columns.otherAccount).replace(/\W/g, "");
    const currency = cell(row, columns.currency);
    result.rows.push({
      date, cents, description: (/[a-z]{2}/i.test(name) ? name : "") || text || "Onbekend", category: "",
      status: currency && currency !== "EUR" ? "foreign" : /pending|behandeling|wacht|reserv|attente/.test(status) ? "pending" : "booked",
      internal: other.length > 8 && Boolean(options.ownDigits?.includes(other.slice(-4))), ref: null,
    });
  }
  // The newest line holds the balance. Files run from new to old or the other way round.
  if (balances.length) {
    const descending = balances[0].date > balances[balances.length - 1].date;
    const newest = balances.filter((entry) => entry.date === result.last);
    const single = balances[0].date === balances[balances.length - 1].date && balances.length > 1;
    if (!single) result.balance = (descending ? newest[0] : newest[newest.length - 1]).cents;
  }
  return result;
}
