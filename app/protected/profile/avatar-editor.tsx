"use client";

import Image from "next/image";
import { Camera, Trash2 } from "lucide-react";
import { useEffect, useRef, useState, useTransition } from "react";
import { removeAvatar, saveAvatar } from "./actions";
import { avatarLimit, avatarSize } from "./profile-options";

async function compressPhoto(source: File) {
  const url = URL.createObjectURL(source);
  try {
    const image = new window.Image();
    image.src = url;
    await image.decode();
    const crop = Math.min(image.naturalWidth, image.naturalHeight);
    if (!crop) throw new Error("Deze foto kon niet worden geopend.");
    const size = Math.min(crop, avatarSize);
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext("2d", { alpha: false });
    if (!ctx) throw new Error("Deze foto kon niet worden verkleind.");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, size, size);
    ctx.drawImage(image, (image.naturalWidth - crop) / 2, (image.naturalHeight - crop) / 2, crop, crop, 0, 0, size, size);
    const photo = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.78));
    if (!photo || photo.type !== "image/jpeg" || photo.size > avatarLimit) {
      throw new Error("Kies een kleinere profielfoto.");
    }
    return new File([photo], "avatar.jpg", { type: "image/jpeg" });
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function AvatarEditor({ avatarUrl, initials }: { avatarUrl?: string; initials: string }) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [selected, setSelected] = useState<{ file: File; url: string } | null>(null);
  const [preparing, setPreparing] = useState(false);
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  const shownUrl = selected?.url ?? avatarUrl;

  useEffect(() => {
    const url = selected?.url;
    return () => { if (url) URL.revokeObjectURL(url); };
  }, [selected]);

  async function choose(file?: File) {
    if (!file) return;
    setError("");
    if (file.size > 20 * 1024 * 1024) {
      setError("Kies een foto kleiner dan 20 MB.");
      return;
    }
    setPreparing(true);
    try {
      const photo = await compressPhoto(file);
      setSelected({ file: photo, url: URL.createObjectURL(photo) });
    } catch (problem) {
      setError(problem instanceof DOMException ? "Deze foto kon niet worden geopend. Probeer een JPG- of PNG-bestand." :
        problem instanceof Error ? problem.message : "Deze foto kon niet worden geopend.");
    } finally {
      setPreparing(false);
    }
  }

  function upload() {
    if (!selected || pending || preparing) return;
    const data = new FormData();
    data.set("photo", selected.file);
    setError("");
    startTransition(async () => {
      await saveAvatar(data);
    });
  }

  return (
    <div className="flex flex-wrap items-center gap-4">
      <div className="grid size-24 shrink-0 place-items-center overflow-hidden rounded-full border-4 border-card bg-muted text-2xl font-semibold text-foreground shadow-sm">
        {shownUrl ? <Image src={shownUrl} alt="Profielfoto" width={96} height={96} unoptimized className="size-full object-cover" /> : initials}
      </div>
      <div className="min-w-0 flex-1 space-y-2">
        <input ref={fileInput} hidden type="file" accept="image/*" disabled={preparing || pending}
          onChange={(event) => {
            const file = event.currentTarget.files?.[0];
            event.currentTarget.value = "";
            void choose(file);
          }} />
        <div className="flex flex-wrap gap-2">
          <button type="button" disabled={preparing || pending} onClick={() => fileInput.current?.click()}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl border bg-card px-3 text-sm font-medium hover:bg-accent disabled:opacity-60">
            <Camera aria-hidden="true" size={16} /> {preparing ? "Foto voorbereiden…" : "Kies een foto"}
          </button>
          {selected ? (
            <>
              <button type="button" onClick={upload} disabled={preparing || pending}
                className="min-h-11 rounded-xl bg-primary px-3 text-sm font-medium text-primary-foreground disabled:opacity-60">
                {pending ? "Opslaan…" : "Foto opslaan"}
              </button>
              <button type="button" onClick={() => setSelected(null)} disabled={pending || preparing}
                className="min-h-11 rounded-xl px-2 text-sm hover:bg-accent">Annuleren</button>
            </>
          ) : avatarUrl && (
            <form action={removeAvatar}>
              <button type="submit" disabled={preparing}
                className="inline-flex min-h-11 items-center gap-2 rounded-xl px-2 text-sm text-destructive hover:bg-accent">
                <Trash2 aria-hidden="true" size={16} /> Verwijderen
              </button>
            </form>
          )}
        </div>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      </div>
    </div>
  );
}
