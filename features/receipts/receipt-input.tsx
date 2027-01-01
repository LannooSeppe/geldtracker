"use client";

import { TrayContext } from "./receipt-tray";
import { compress } from "./photo-tools";
import { useContext, useEffect, useRef, useState } from "react";

type CameraSide = "environment" | "user";

type ReceiptInputProps = {
  disabled: boolean;
  onPhotoChange: (photo: File | null) => void;
};

const photoTypes = ["image/jpeg", "image/png", "image/webp"];
const maxPhotoSize = 3 * 1024 * 1024;

export function ReceiptInput({ disabled, onPhotoChange }: ReceiptInputProps) {
  const tray=useContext(TrayContext);
  const [processing,busy]=useState(false);
  const [original,restore]=useState<File|null>(null);
  const [note,announce]=useState("");
  const loading=useRef(false);
  disabled=disabled||processing;
  const videoRef = useRef<HTMLVideoElement>(null);
  const cameraFileRef = useRef<HTMLInputElement>(null);
  const pickerRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<{ stream: MediaStream | null; requestId: number }>({
    stream: null,
    requestId: 0,
  });

  const [cameraOpen, setCameraOpen] = useState(false);
  const [opening, setOpening] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);
  const [facingMode, setFacingMode] = useState<CameraSide>("environment");
  const [previewUrl, setPreviewUrl] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const camera = cameraRef.current;
    return () => {
      camera.requestId++;
      camera.stream?.getTracks().forEach((track) => track.stop());
    };
  }, []);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  useEffect(() => {
    const form = cameraFileRef.current?.form;
    function prevent(e:Event){if(loading.current)e.preventDefault()}
    form?.addEventListener("submit",prevent);
    function resetPhoto(event: Event) {
      queueMicrotask(() => {
        if (!event.defaultPrevented) {
          restore(null);announce("");setPreviewUrl("");
          onPhotoChange(null);
        }
      });
    }
    form?.addEventListener("reset", resetPhoto);
    return () => {form?.removeEventListener("reset", resetPhoto);form?.removeEventListener("submit",prevent)};
  }, [onPhotoChange]);

  function showPhoto(photo: File) {
    setPreviewUrl(URL.createObjectURL(photo));
    onPhotoChange(photo);
    setError("");
    closeCamera();
  }

  function removePhoto() {
    restore(null);announce("");
    if (cameraFileRef.current) cameraFileRef.current.value = "";
    if (pickerRef.current) pickerRef.current.value = "";
    setPreviewUrl("");
    onPhotoChange(null);
    setError("");
  }

  async function prepare(file:File,trim=true) {
    if(loading.current)return;
    loading.current=true;busy(true);
    removePhoto();
    try {
      if(!photoTypes.includes(file.type)||!file.size||file.size>20*1024*1024)throw Error();
      const result=await compress(file,trim);
      const data=new DataTransfer();data.items.add(result.file);
      const input=pickerRef.current;if(!input)return;
      input.files=data.files;
      if(input.files.length!==1)throw Error();
      showPhoto(result.file);
      if(result.cropped)restore(file);
      announce((result.cropped?"Witte randen bijgesneden · ":"")+"Foto klaar · "+Math.ceil(result.file.size/1024)+" kB");
      return true;
    } catch {setError("Kies een leesbare JPG-, PNG- of WebP-foto tot 20 MB.");return false}
    finally{loading.current=false;busy(false)}
  }
  async function choosePhoto(input:HTMLInputElement){
    const files=Array.from(input.files??[]);
    if(!files.length)return;
    if(files.length+(tray?.files.length??0)>10||files.some(f=>f.size>20*1024*1024)){
      input.value="";removePhoto();setError("Kies maximaal tien foto's, elk tot 20 MB.");return;
    }
    if(files.length>1)tray?.setFiles([...tray.files,...files.slice(1)]);
    await prepare(files[0]);
  }

  function closeCamera() {
    cameraRef.current.requestId++;
    cameraRef.current.stream?.getTracks().forEach((track) => track.stop());
    cameraRef.current.stream = null;

    if (videoRef.current) videoRef.current.srcObject = null;

    setOpening(false);
    setCameraOpen(false);
    setCameraReady(false);
  }

  async function openCamera(mode: CameraSide = "environment", switching = false) {
    setError("");

    if (!navigator.mediaDevices?.getUserMedia) {
      setError("Open Geldtracker via HTTPS om de camera te gebruiken.");
      return;
    }

    closeCamera();
    const id = ++cameraRef.current.requestId;
    setOpening(true);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: switching ? { exact: mode } : { ideal: mode } },
        audio: false,
      });

      if (id !== cameraRef.current.requestId || !videoRef.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }

      cameraRef.current.stream = stream;
      videoRef.current.srcObject = stream;

      const activeMode = stream.getVideoTracks()[0]?.getSettings().facingMode;
      setFacingMode(
        activeMode === "user" || activeMode === "environment" ? activeMode : mode,
      );
      setCameraOpen(true);
    } catch {
      if (id === cameraRef.current.requestId) {
        setError(
          switching
            ? "De andere camera kon niet worden geopend. Tik op Camera openen om opnieuw te proberen."
            : "Camera openen is mislukt. Controleer je cameratoestemming.",
        );
      }
    } finally {
      if (id === cameraRef.current.requestId) setOpening(false);
    }
  }

  function takePhoto() {
    const video = videoRef.current;
    if (disabled || !video?.videoWidth || !video.videoHeight) return;

    const canvas = document.createElement("canvas");
    const scale = Math.min(1, 1600 / Math.max(video.videoWidth, video.videoHeight));

    canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
    canvas.height = Math.max(1, Math.round(video.videoHeight * scale));

    const context = canvas.getContext("2d");
    if (!context) {
      setError("De foto kon niet worden vastgelegd.");
      return;
    }

    context.drawImage(video, 0, 0, canvas.width, canvas.height);

    const id = cameraRef.current.requestId;
    canvas.toBlob(
      (blob) => {
        if (id !== cameraRef.current.requestId || !cameraFileRef.current) return;

        if (!blob?.size || blob.size > maxPhotoSize) {
          setError("De foto kon niet worden klaargezet. Probeer opnieuw.");
          return;
        }

        const photo = new File([blob], "bonnetje.jpg", { type: "image/jpeg" });
        try {
          const files = new DataTransfer();
          files.items.add(photo);
          cameraFileRef.current.files = files.files;
        } catch {
          setError("Vastleggen in de app is mislukt. Gebruik de camera van je toestel.");
          return;
        }

        if (pickerRef.current) pickerRef.current.value = "";
        announce("");restore(null);showPhoto(photo);
      },
      "image/jpeg",
      0.85,
    );
  }

  return (
    <fieldset className="min-w-0 space-y-3">
      <legend className="sr-only">Bonfoto</legend>

      <input
        ref={cameraFileRef}
        type="file"
        name="receipt"
        accept={photoTypes.join(",")}
        capture="environment"
        onChange={(event) => choosePhoto(event.currentTarget)}
        hidden
      />

      {!cameraOpen && (
        <button
          type="button"
          onClick={() => openCamera()}
          disabled={opening || disabled}
          className="min-h-11 rounded-xl border px-3 py-2"
        >
          {opening ? "Camera openen…" : "Camera openen"}
        </button>
      )}

      <video
        ref={videoRef}
        autoPlay
        muted
        playsInline
        onPlaying={() => setCameraReady(true)}
        className={cameraOpen ? "w-full rounded-xl" : "hidden"}
      />

      {cameraOpen && (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={takePhoto}
            disabled={!cameraReady || disabled}
            className="min-h-11 rounded-xl border px-3 py-2"
          >
            Foto nemen
          </button>

          <button
            type="button"
            disabled={disabled}
            onClick={() =>
              openCamera(facingMode === "environment" ? "user" : "environment", true)
            }
            className="hidden min-h-11 rounded-xl border px-3 py-2 [@media(pointer:coarse)]:inline-flex"
          >
            {facingMode === "environment" ? "Naar voorkant" : "Naar achterkant"}
          </button>

          <button type="button" onClick={closeCamera} className="px-3 py-2">
            Camera sluiten
          </button>
        </div>
      )}

      {processing&&<p role="status">Foto verkleinen…</p>}
      {note&&<p className="text-sm text-muted-foreground">{note}</p>}
      {original&&<button type="button" disabled={disabled} className="min-h-11 underline" onClick={()=>prepare(original,false)}>Volledige foto gebruiken</button>}
      {tray&&tray.files.length>0&&<div className="space-y-2 rounded-xl border p-3 text-sm">
      <strong>Nog {tray.files.length} {tray.files.length===1?'foto':'foto’s'} in deze sessie</strong>
      <p>Boek elke bon apart. Bij het herladen verdwijnt de lijst.</p>
      <div className="flex flex-wrap gap-3">
      <button type="button" disabled={disabled||!!previewUrl} className="min-h-11 text-primary underline disabled:opacity-50" onClick={async()=>{if(await prepare(tray.files[0]))tray.setFiles(tray.files.slice(1))}}>Volgende foto</button>
      <button type="button" disabled={disabled} className="min-h-11 underline" onClick={()=>tray.setFiles([])}>Lijst leegmaken</button></div></div>}
      {previewUrl && (
        <div className="space-y-2">
          {/* eslint-disable-next-line @next/next/no-img-element -- Local photo preview. */}
          <img
            src={previewUrl}
            alt="Voorbeeld van het bonnetje"
            className="max-h-80 w-full rounded-xl border bg-muted object-contain"
          />
          <button type="button" onClick={removePhoto} disabled={disabled} className="min-h-11 rounded-xl border px-3 py-2">
            Foto verwijderen
          </button>
        </div>
      )}
      {error && (
        <div className="space-y-2">
          <p role="alert">{error}</p>
          <button
            type="button"
            onClick={() => cameraFileRef.current?.click()}
            disabled={disabled}
            className="min-h-11 rounded-xl border px-3 py-2"
          >
            Camera van toestel gebruiken
          </button>
        </div>
      )}

      <input
        ref={pickerRef} multiple
        type="file"
        name="receipt"
        accept={photoTypes.join(",")}
        onChange={(event) => choosePhoto(event.currentTarget)}
        hidden
      />
      <button
        type="button"
        onClick={() => pickerRef.current?.click()}
        disabled={disabled}
        className="block min-h-11 rounded-xl border px-3 py-2"
      >
        Foto’s kiezen (max. 10)
      </button>
    </fieldset>
  );
}