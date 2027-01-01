"use client";
import { useState, useRef, useEffect, type PointerEvent } from "react";
import { ShieldCheck, Undo2 } from "lucide-react";
import type { FoundAccount, Scan } from "./match";

type Rect = { x: number; y: number; w: number; h: number };
export type Screen = { balance: number | null; accounts: FoundAccount[]; rows: Scan[] };
type Photo = { url: string; masks: Rect[]; result?: Screen };
export type Input = Scan & { source: number };
function point(e: PointerEvent<HTMLDivElement>) {
  const box = e.currentTarget.getBoundingClientRect();
  const fraction = (v: number) => Math.max(0, Math.min(1, v));
  return {
    x: fraction((e.clientX - box.x) / box.width),
    y: fraction((e.clientY - box.y) / box.height),
  };
}

async function send(photo: Photo, signal: AbortSignal): Promise<Screen> {
  const image = new Image();
  image.src = photo.url;
  await image.decode();
  if (image.width * image.height > 24000000)
    throw Error("Snijd deze afbeelding eerst bij.");
  const canvas = document.createElement("canvas");
  const scale = Math.min(1, 2400 / Math.max(image.width, image.height));
  const w = (canvas.width = Math.round(image.width * scale));
  const h = (canvas.height = Math.round(image.height * scale));
  const pen = canvas.getContext("2d");
  if (!pen) throw Error("Afbeelding kon niet worden verwerkt.");
  pen.drawImage(image, 0, 0, w, h);
  pen.fillStyle = "black";
  for (const r of photo.masks)
    pen.fillRect(r.x * w - 2, r.y * h - 2, r.w * w + 4, r.h * h + 4);
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/jpeg", 0.92),
  );
  if (!blob || blob.size > 3000000)
    throw Error("Snijd de screenshot bij en probeer opnieuw.");
  signal.throwIfAborted();
  const res = await fetch("/api/bank-scan", {
    method: "POST",
    body: blob,
    signal,
    headers: { "X-Bank-Scan": "1" },
  });
  const data = await res.json();
  if (!res.ok) throw Error(data.error);
  return data;
}

export function Pictures({
  onReady,
}: {
  onReady: (rows: Input[], screens: Screen[]) => void;
}) {
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [error, setError] = useState("");
  const [current, setCurrent] = useState(-1);
  const [drawing, setDrawing] = useState(false);
  const [drag, setDrag] = useState<{
    index: number;
    start: { x: number; y: number };
    rect: Rect;
  } | null>(null);
  const active = useRef<AbortController | null>(null);
  const urls = useRef(new Set<string>());
  useEffect(() => {
    const list = urls.current;
    return () => {
      active.current?.abort();
      list.forEach((u) => URL.revokeObjectURL(u));
    };
  }, []);
  const busy = current >= 0;
  function change(i: number, masks: Rect[]) {
    setPhotos(photos.map((p, j) => (j === i ? { url: p.url, masks } : p)));
  }
  async function scan() {
    if (active.current || !photos.length) return;
    const controller = (active.current = new AbortController());
    const results: Screen[] = [];
    setError("");
    try {
      for (const [i, p] of photos.entries()) {
        setCurrent(i);
        const result = p.result || (await send(p, controller.signal));
        if (controller.signal.aborted) return;
        results.push(result);
        setPhotos((old) => old.map((v, j) => (j === i ? { ...v, result } : v)));
      }
      onReady(
        results.flatMap((s, i) => s.rows.map((r) => ({ ...r, source: i + 1 }))),
        results,
      );
    } catch (e) {
      setError(
        controller.signal.aborted
          ? "Scan gestopt."
          : e instanceof Error && e.name === "Error"
            ? e.message
            : "Afbeelding of verbinding niet beschikbaar.",
      );
    } finally {
      active.current = null;
      setCurrent(-1);
    }
  }
  return (
    <fieldset disabled={busy} className="min-w-0 space-y-4">
      <label className="block rounded-2xl border border-dashed bg-background p-4 text-sm font-medium">
        Screenshots kiezen · maximaal 5
        <input
          className="mt-2 block w-full min-w-0 text-xs file:mr-2 file:rounded-xl file:border-0 file:bg-accent file:p-3 file:text-primary"
          type="file"
          multiple
          accept="image/png,image/jpeg,image/webp"
          onChange={(e) => {
            const files = Array.from(e.target.files || []);
            e.target.value = "";
            if (
              files.length + photos.length > 5 ||
              files.some(
                (f) =>
                  !["image/png", "image/jpeg", "image/webp"].includes(f.type) ||
                  f.size > 10000000,
              )
            )
              return setError(
                "Gebruik maximaal 5 PNG-, JPG- of WebP-bestanden van elk maximaal 10 MB.",
              );
            setError("");
            setPhotos([
              ...photos,
              ...files.map((f) => {
                const url = URL.createObjectURL(f);
                urls.current.add(url);
                return { url, masks: [] };
              }),
            ]);
          }}
        />
      </label>
      {!!photos.length && (
        <>
          <button
            type="button"
            className="rounded-xl border p-3 font-medium aria-pressed:bg-accent"
            aria-pressed={drawing}
            onClick={() => setDrawing(!drawing)}
          >
            <ShieldCheck size={17} className="mr-2 inline" />
            {drawing ? "Klaar met afdekken" : "Gegevens afdekken"}
          </button>
          <p className="text-sm text-muted-foreground">
            {drawing
              ? "Sleep over namen, IBAN en kaartnummers. Tik daarna op ‘Klaar met afdekken’."
              : "Dek gevoelige gegevens af. Alleen de bewerkte beelden gaan bij het scannen via de server naar OpenAI. Dit kost API-tegoed. Geldtracker bewaart de screenshots niet. OpenAI kan gegevens tijdelijk bewaren voor misbruikcontrole."}
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            {photos.map((p, i) => (
              <div key={p.url} className="min-w-0 space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <strong>
                    Beeld {i + 1} {p.result ? "✓" : ""}
                  </strong>
                  <button
                    type="button"
                    disabled={!p.masks.length}
                    className="p-2 disabled:opacity-30"
                    aria-label="Laatste afdekking wissen"
                    onClick={() => change(i, p.masks.slice(0, -1))}
                  >
                    <Undo2 size={17} />
                  </button>
                  <button
                    type="button"
                    className="py-2 underline"
                    onClick={() => {
                      URL.revokeObjectURL(p.url);
                      urls.current.delete(p.url);
                      setPhotos(photos.filter((v) => v !== p));
                    }}
                  >
                    Verwijder
                  </button>
                </div>
                <div
                  className={
                    "relative select-none overflow-hidden " +
                    (drawing ? "touch-none cursor-crosshair" : "")
                  }
                  onPointerDown={(e) => {
                    if (!drawing || busy || !e.isPrimary) return;
                    e.currentTarget.setPointerCapture(e.pointerId);
                    const start = point(e);
                    setDrag({
                      index: i,
                      start,
                      rect: { ...start, w: 0, h: 0 },
                    });
                  }}
                  onPointerMove={(e) => {
                    if (drag?.index !== i || !e.isPrimary) return;
                    const a = drag.start,
                      b = point(e);
                    setDrag({
                      ...drag,
                      rect: {
                        x: Math.min(a.x, b.x),
                        y: Math.min(a.y, b.y),
                        w: Math.abs(a.x - b.x),
                        h: Math.abs(a.y - b.y),
                      },
                    });
                  }}
                  onPointerCancel={() => setDrag(null)}
                  onPointerUp={(e) => {
                    if (!e.isPrimary || drag?.index !== i) return;
                    if (drag.rect.w && drag.rect.h)
                      change(i, [...p.masks, drag.rect]);
                    setDrag(null);
                  }}
                >
                  {/* Local object URLs must stay on the device until explicit submission. */}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={p.url}
                    alt={"Bankoverzicht " + (i + 1)}
                    draggable={false}
                    className="pointer-events-none block w-full"
                  />
                  {[...p.masks, ...(drag?.index === i ? [drag.rect] : [])].map(
                    (r, k) => (
                      <span
                        key={k}
                        className="pointer-events-none absolute bg-black"
                        style={{
                          left: r.x * 100 + "%",
                          top: r.y * 100 + "%",
                          width: r.w * 100 + "%",
                          height: r.h * 100 + "%",
                        }}
                      />
                    ),
                  )}
                </div>
              </div>
            ))}
          </div>
          {!busy && (
            <button
              className="w-full rounded-xl bg-primary p-3 font-semibold text-primary-foreground disabled:opacity-50"
              disabled={drawing}
              onClick={scan}
            >
              Scannen met OpenAI
            </button>
          )}
        </>
      )}
      {error && <p role="alert">{error}</p>}
      {busy && (
        <p role="status">
          Beeld {current + 1} van {photos.length} wordt gelezen…
        </p>
      )}
    </fieldset>
  );
}
