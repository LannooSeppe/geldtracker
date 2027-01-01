// The model transcribes the printed date. Decide the year here, before matching.
export function bankDate(raw: string | null, today: string): string | null {
  const text = raw
    ?.trim()
    .toLowerCase()
    .replace(/\s*([./-])\s*/g, "$1");
  if (!text) return null;
  if (text === "vandaag" || text === "aujourd'hui") return today;
  if (text === "gisteren" || text === "hier") {
    const date = new Date(today + "T00:00:00Z");
    date.setUTCDate(date.getUTCDate() - 1);
    return date.toISOString().slice(0, 10);
  }

  let iso = text;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) {
    const parts = /^(\d{1,2})([./-])(\d{1,2})(?:\2(\d{4}|\d{2}))?$/.exec(text);
    if (!parts) return null;
    const [, day, , month, printed] = parts;
    const year = !printed
      ? today.slice(0, 4)
      : printed.length === 2
        ? "20" + printed
        : printed;
    iso = [year, month.padStart(2, "0"), day.padStart(2, "0")].join("-");
  }
  const check = new Date(iso + "T00:00:00Z");
  return iso >= "0001-01-01" &&
    Number.isFinite(check.getTime()) &&
    check.toISOString().slice(0, 10) === iso
    ? iso
    : null;
}

export function displayDate(iso: string | null) {
  return iso ? iso.split("-").reverse().join("/") : "Kies datum";
}
