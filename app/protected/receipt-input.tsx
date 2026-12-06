"use client";

import { useEffect, useRef, useState } from "react";

type CameraSide = "environment" | "user";

export function ReceiptInput() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const cameraFileRef = useRef<HTMLInputElement>(null);
  const pickerRef = useRef<HTMLInputElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const requestId = useRef(0);

  const [cameraOpen, setCameraOpen] = useState(false);
  const [opening, setOpening] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);
  const [facingMode, setFacingMode] = useState<CameraSide>("environment");
  const [photoTaken, setPhotoTaken] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    return () => {
      requestId.current++;
      streamRef.current?.getTracks().forEach((track) => track.stop());
    };
  }, []);

  function closeCamera() {
    requestId.current++;
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;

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
    const id = ++requestId.current;
    setOpening(true);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: switching ? { exact: mode } : { ideal: mode } },
        audio: false,
      });

      if (id !== requestId.current || !videoRef.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }

      streamRef.current = stream;
      videoRef.current.srcObject = stream;

      const activeMode = stream.getVideoTracks()[0]?.getSettings().facingMode;
      setFacingMode(
        activeMode === "user" || activeMode === "environment" ? activeMode : mode,
      );
      setCameraOpen(true);
    } catch {
      if (id === requestId.current) {
        setError(
          switching
            ? "De andere camera kon niet worden geopend. Tik op Camera openen om opnieuw te proberen."
            : "Camera openen is mislukt. Controleer je cameratoestemming.",
        );
      }
    } finally {
      if (id === requestId.current) setOpening(false);
    }
  }

  function takePhoto() {
    const video = videoRef.current;
    if (!video?.videoWidth || !video.videoHeight) return;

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

    const id = requestId.current;
    canvas.toBlob(
      (blob) => {
        if (id !== requestId.current || !cameraFileRef.current) return;

        if (!blob || blob.size > 3 * 1024 * 1024) {
          setError("De foto kon niet worden klaargezet. Probeer opnieuw.");
          return;
        }

        const files = new DataTransfer();
        files.items.add(new File([blob], "bonnetje.jpg", { type: "image/jpeg" }));
        cameraFileRef.current.files = files.files;

        if (pickerRef.current) pickerRef.current.value = "";

        setPhotoTaken(true);
        setError("");
        closeCamera();
      },
      "image/jpeg",
      0.85,
    );
  }

  return (
    <fieldset className="space-y-3">
      <legend className="font-medium">Bonnetje toevoegen (optioneel)</legend>

      <input ref={cameraFileRef} type="file" name="receipt" hidden />

      {!cameraOpen && (
        <button
          type="button"
          onClick={() => openCamera()}
          disabled={opening}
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
            disabled={!cameraReady}
            className="rounded border px-3 py-2"
          >
            Foto nemen
          </button>

          <button
            type="button"
            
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

      {photoTaken && <p role="status">Foto klaar om op te slaan.</p>}
      {error && <p role="alert">{error}</p>}

      <label className="block">
        Of kies een bestaand bestand
        <input
          ref={pickerRef}
          type="file"
          name="receipt"
          accept="image/jpeg,image/png,image/webp"
          className="mt-1 block w-full rounded border p-2"
          onChange={(event) => {
            if (!event.currentTarget.files?.length) return;
            if (cameraFileRef.current) cameraFileRef.current.value = "";
            setPhotoTaken(false);
            setError("");
            closeCamera();
          }}
        />
      </label>
    </fieldset>
  );
}