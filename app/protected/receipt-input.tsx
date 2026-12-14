"use client";

import { useEffect, useRef, useState } from "react";

type CameraSide = "environment" | "user";

type ReceiptInputProps = {
  disabled: boolean;
  onPhotoChange: (photo: File | null) => void;
};

const photoTypes = ["image/jpeg", "image/png", "image/webp"];
const maxPhotoSize = 3 * 1024 * 1024;

export function ReceiptInput({ disabled, onPhotoChange }: ReceiptInputProps) {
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
    function resetPhoto(event: Event) {
      queueMicrotask(() => {
        if (!event.defaultPrevented) {
          setPreviewUrl("");
          onPhotoChange(null);
        }
      });
    }
    form?.addEventListener("reset", resetPhoto);
    return () => form?.removeEventListener("reset", resetPhoto);
  }, [onPhotoChange]);

  function showPhoto(photo: File) {
    setPreviewUrl(URL.createObjectURL(photo));
    onPhotoChange(photo);
    setError("");
    closeCamera();
  }

  function removePhoto() {
    if (cameraFileRef.current) cameraFileRef.current.value = "";
    if (pickerRef.current) pickerRef.current.value = "";
    setPreviewUrl("");
    onPhotoChange(null);
    setError("");
  }

  function choosePhoto(input: HTMLInputElement, otherInput: HTMLInputElement | null) {
    const photo = input.files?.[0];
    if (!photo) return;

    if (!photoTypes.includes(photo.type) || photo.size === 0 || photo.size > maxPhotoSize) {
      input.value = "";
      if (!otherInput?.files?.length) {
        setPreviewUrl("");
        onPhotoChange(null);
      }
      setError("Kies een JPG-, PNG- of WebP-foto van maximaal 3 MB.");
      return;
    }

    if (otherInput) otherInput.value = "";
    showPhoto(photo);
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
        showPhoto(photo);
      },
      "image/jpeg",
      0.85,
    );
  }

  return (
    <fieldset className="space-y-3">
      <legend className="font-medium">Bonnetje toevoegen (optioneel)</legend>

      <input
        ref={cameraFileRef}
        type="file"
        name="receipt"
        accept={photoTypes.join(",")}
        capture="environment"
        onChange={(event) => choosePhoto(event.currentTarget, pickerRef.current)}
        hidden
      />

      {!cameraOpen && (
        <button
          type="button"
          onClick={() => openCamera()}
          disabled={opening || disabled}
          className="rounded border px-3 py-2"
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
        className={cameraOpen ? "w-full rounded-lg" : "hidden"}
      />

      {cameraOpen && (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={takePhoto}
            disabled={!cameraReady || disabled}
            className="rounded border px-3 py-2"
          >
            Foto nemen
          </button>

          <button
            type="button"
            disabled={disabled}
            onClick={() =>
              openCamera(facingMode === "environment" ? "user" : "environment", true)
            }
            className="hidden rounded border px-3 py-2 [@media(pointer:coarse)]:inline-flex"
          >
            {facingMode === "environment" ? "Naar voorkant" : "Naar achterkant"}
          </button>

          <button type="button" onClick={closeCamera} className="px-3 py-2">
            Camera sluiten
          </button>
        </div>
      )}

      {previewUrl && (
        <div className="space-y-2">
          {/* eslint-disable-next-line @next/next/no-img-element -- Local photo preview. */}
          <img
            src={previewUrl}
            alt="Voorbeeld van het bonnetje"
            className="max-h-80 w-full rounded-lg border bg-muted object-contain"
          />
          <button type="button" onClick={removePhoto} disabled={disabled} className="rounded border px-3 py-2">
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
            className="rounded border px-3 py-2"
          >
            Camera van toestel gebruiken
          </button>
        </div>
      )}

      <input
        ref={pickerRef}
        type="file"
        name="receipt"
        accept={photoTypes.join(",")}
        onChange={(event) => choosePhoto(event.currentTarget, cameraFileRef.current)}
        hidden
      />
      <button
        type="button"
        onClick={() => pickerRef.current?.click()}
        disabled={disabled}
        className="block rounded border px-3 py-2"
      >
        Bestaande foto kiezen
      </button>
    </fieldset>
  );
}