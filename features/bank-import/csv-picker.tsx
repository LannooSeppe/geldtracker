"use client";

import { useState } from "react";
import { FileSpreadsheet } from "lucide-react";
import { displayDate } from "./bank-date";
import { columnsReady, csvToRows, decodeCsv, guessColumns, maxCsvRows, readCsv, type Columns, type Table } from "./csv";
import { card, field, money, primary } from "./draft";
import type { Input, Screen } from "./pictures";

const choices: { key: keyof Columns; label: string; optional?: boolean }[] = [
  { key: "date", label: "Datum" },
  { key: "amount", label: "Bedrag" },
  { key: "name", label: "Naam van de winkel of persoon", optional: true },
  { key: "text", label: "Omschrijving, als er geen naam is", optional: true },
];

// The file is read on this device. Nothing is sent before you confirm the import.
export function CsvPicker({ today, ownDigits, onReady }: {
  today: string; ownDigits: string[]; onReady: (rows: Input[], screens: Screen[]) => void;
}) {
  const [file, setFile] = useState<{ name: string; table: Table } | null>(null);
  const [columns, setColumns] = useState<Columns | null>(null);
  const [account, setAccount] = useState("");
  const [from, setFrom] = useState("");
  const [error, setError] = useState("");

  async function open(chosen?: File) {
    setFile(null);
    setError("");
    setFrom("");
    setAccount("");
    if (!chosen) return;
    if (chosen.size > 5_000_000) return setError("Dit bestand is te groot. Kies een CSV-bestand van maximaal 5 MB.");
    const bytes = await chosen.arrayBuffer().catch(() => null);
    if (!bytes) return setError("Het bestand kon niet worden geopend.");
    const start = new TextDecoder("latin1").decode(bytes.slice(0, 4));
    if (start.startsWith("PK") || start.startsWith("%PDF") || start.startsWith("\u00d0\u00cf"))
      return setError("Dit is een Excel- of PDF-bestand. Kies bij je bank voor CSV, of bewaar het in Excel als CSV.");
    const table = readCsv(decodeCsv(bytes));
    if (!table) return setError("In dit bestand staan geen verrichtingen die de app kan lezen.");
    const guess = guessColumns(table, today);
    setFile({ name: chosen.name, table });
    setColumns(guess);
    const accounts = new Set(table.rows.map((row) => row[guess.account]).filter(Boolean));
    if (guess.account >= 0 && accounts.size > 1) setAccount([...accounts][0]);
  }

  const ready = columns && columnsReady(columns);
  const accounts = file && columns && columns.account >= 0
    ? [...new Set(file.table.rows.map((row) => row[columns.account]).filter(Boolean))] : [];
  const result = file && columns && ready
    ? csvToRows(file.table, columns, today, { account: account || undefined, ownDigits, from: from || undefined }) : null;
  const tooMany = (result?.rows.length ?? 0) > maxCsvRows;
  const onlyIncome = (result?.rows.length ?? 0) > 3 && result!.rows.every((row) => (row.cents ?? 0) > 0);
  // An old file must not overwrite the balance of today.
  const recent = result?.last && Date.parse(today) - Date.parse(result.last) <= 3 * 86400000;

  return (
    <section className={card}>
      <div>
        <h3 className="flex items-center gap-2 text-lg font-bold"><FileSpreadsheet aria-hidden="true" size={20} className="text-primary" /> CSV-bestand van je bank</h3>
        <p className="mt-1 text-sm text-muted-foreground">Download je verrichtingen als CSV bij je bank. Het bestand wordt op dit toestel gelezen en gaat niet naar OpenAI.</p>
      </div>
      <label className="block rounded-2xl border border-dashed bg-background p-4 text-sm font-medium">
        CSV-bestand kiezen
        <input type="file" accept=".csv,.txt,text/csv,text/plain,application/vnd.ms-excel" onChange={(event) => open(event.target.files?.[0])}
          className="mt-2 block w-full min-w-0 text-xs file:mr-2 file:rounded-xl file:border-0 file:bg-accent file:p-3 file:text-primary" />
      </label>
      {error && <p role="alert" className="text-sm">{error}</p>}
      {file && columns && (
        <>
          {accounts.length > 1 && (
            <label className="block text-sm font-medium">Welke rekening uit het bestand?
              <select value={account} onChange={(event) => setAccount(event.target.value)} className={field}>
                {accounts.map((name) => <option key={name}>{name}</option>)}
              </select>
            </label>
          )}
          <details open={!ready || undefined} className="rounded-2xl border px-3">
            <summary className="flex min-h-11 cursor-pointer items-center text-sm font-medium">
              {ready ? "Kolommen herkend, tik om te wijzigen" : "Duid aan welke kolom wat is"}
            </summary>
            <div className="grid gap-3 pb-3 sm:grid-cols-2">
              {choices.map(({ key, label, optional }) => (
                <label key={key} className="text-sm">{label}
                  <select value={columns[key]} onChange={(event) => setColumns({ ...columns, [key]: Number(event.target.value) })} className={field}>
                    <option value={-1}>{optional ? "Niet gebruiken" : "Kies een kolom"}</option>
                    {file.table.headers.map((header, index) => <option key={index} value={index}>{header}</option>)}
                  </select>
                </label>
              ))}
            </div>
          </details>
          {result && (
            <>
              <label className="block text-sm font-medium">Vanaf welke datum?
                <input type="date" value={from || result.first} min={result.first} max={result.last} onChange={(event) => setFrom(event.target.value)} className={field} />
              </label>
              {result.rows.length > 0 && (
                <ul aria-label="Voorbeeld" className="divide-y rounded-2xl border text-sm">
                  {result.rows.slice(0, 3).map((row, index) => (
                    <li key={index} className="flex justify-between gap-3 p-3">
                      <span className="min-w-0 break-words">{row.description}<small className="block text-muted-foreground">{displayDate(row.date)}</small></span>
                      <strong className="shrink-0 tabular-nums">{money(row.cents ?? 0)}</strong>
                    </li>
                  ))}
                </ul>
              )}
              {result.unread > 0 && <p role="status" className="text-sm">{result.unread === 1 ? "1 regel heeft geen leesbare datum of geen bedrag en doet niet mee." : result.unread + " regels hebben geen leesbare datum of geen bedrag en doen niet mee."}</p>}
              {onlyIncome && <p role="alert" className="text-sm">Alle bedragen zijn inkomsten. Klopt dat niet, kies dan een andere kolom voor het bedrag.</p>}
              {tooMany && <p role="alert" className="text-sm">Dit zijn {result.rows.length} regels. De app verwerkt er maximaal {maxCsvRows} tegelijk. Kies een latere datum.</p>}
            </>
          )}
          <button type="button" className={primary} disabled={!result?.rows.length || tooMany}
            onClick={() => result && onReady(result.rows.map((row) => ({ ...row, source: 1 })), [{ balance: recent ? result.balance : null, accounts: [], rows: result.rows }])}>
            {result?.rows.length === 1 ? "1 regel nakijken" : (result?.rows.length ?? 0) + " regels nakijken"}
          </button>
        </>
      )}
    </section>
  );
}
