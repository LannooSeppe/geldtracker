import { field } from "./draft";

// Choose one of your labels. Without any saved labels you can still type one.
export function LabelChoice({ labels, value, onChange, empty = "Kies een label", ...attributes }: {
  labels: string[];
  value: string;
  onChange: (value: string) => void;
  empty?: string;
  disabled?: boolean;
  "aria-label"?: string;
  "aria-invalid"?: boolean;
  "aria-describedby"?: string;
}) {
  if (!labels.length)
    return <input {...attributes} className={field} value={value} maxLength={100} onChange={(event) => onChange(event.target.value)} />;
  return (
    <select {...attributes} className={field} value={value} onChange={(event) => onChange(event.target.value)}>
      <option value="">{empty}</option>
      {value && !labels.includes(value) && <option>{value}</option>}
      {labels.map((label) => <option key={label}>{label}</option>)}
    </select>
  );
}
