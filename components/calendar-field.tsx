"use client";

import { CalendarDays } from "lucide-react";
import { useEffect, useRef, useState } from "react";

const months = [
  "januari", "februari", "maart", "april", "mei", "juni",
  "juli", "augustus", "september", "oktober", "november", "december",
];

function calendarText(value: string) {
  const [year, month, day] = value.split("-");
  const monthName = months[Number(month) - 1];
  if (!monthName) return value;
  return day ? `${Number(day)} ${monthName} ${year}` : `${monthName} ${year}`;
}

type Props = {
  type: "date" | "month";
  name: string;
  defaultValue?: string;
  value?: string;
  min?: string;
  max?: string;
  required?: boolean;
  onValueChange?: (value: string) => void;
};

export function CalendarField({ type, name, defaultValue = "", value, min, max, required, onValueChange }: Props) {
  const [entered, setEntered] = useState(defaultValue);
  const inputRef = useRef<HTMLInputElement>(null);
  const frameRef = useRef<HTMLSpanElement>(null);
  const selected = value ?? entered;

  useEffect(() => {
    const input = inputRef.current;
    const form = input?.form;
    const frame = frameRef.current;
    if (frame) frame.dataset.calendarFallback = String(input?.type === "text");
    if (!form || value !== undefined) return;

    function reset(event: Event) {
      queueMicrotask(() => {
        if (!event.defaultPrevented) setEntered(defaultValue);
      });
    }

    form.addEventListener("reset", reset);
    return () => form.removeEventListener("reset", reset);
  }, [defaultValue, type, value]);

  return (
    <span ref={frameRef} className="calendar-field relative mt-1 flex h-11 w-full min-w-0 max-w-full items-center overflow-hidden rounded-lg border bg-background focus-within:ring-2 focus-within:ring-current">
      <span aria-hidden="true" className="calendar-field-display pointer-events-none flex w-full min-w-0 items-center gap-2 px-3 text-base">
        <CalendarDays className="h-4 w-4 shrink-0 text-muted-foreground" />
        <span className={"min-w-0 truncate" + (selected ? "" : " text-muted-foreground")}>
          {selected ? calendarText(selected) : type === "month" ? "Kies een maand" : "Kies een datum"}
        </span>
      </span>
      <input ref={inputRef} className="calendar-field-input" type={type} name={name}
        min={min} max={max} required={required} value={selected}
        placeholder={type === "month" ? "JJJJ-MM" : "JJJJ-MM-DD"}
        pattern={type === "month" ? "[0-9]{4}-[0-9]{2}" : "[0-9]{4}-[0-9]{2}-[0-9]{2}"}
        onChange={(event) => {
          const next = event.currentTarget.value;
          if (value === undefined) setEntered(next);
          onValueChange?.(next);
        }}
      />
    </span>
  );
}
