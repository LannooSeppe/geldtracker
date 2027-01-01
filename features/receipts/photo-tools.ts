// Only trim nearly white margins. Keep a safety border and reject aggressive crops.
export async function compress(file: File, trim: boolean) {
  const img = new Image(),
    url = URL.createObjectURL(file);
  try {
    img.src = url;
    await img.decode();
    const canvas = document.createElement("canvas");
    const scale = Math.min(
      1,
      2200 / Math.max(img.naturalWidth, img.naturalHeight),
    );
    const w = (canvas.width = Math.max(
      1,
      Math.round(img.naturalWidth * scale),
    ));
    const h = (canvas.height = Math.max(
      1,
      Math.round(img.naturalHeight * scale),
    ));
    const ctx = canvas.getContext("2d");
    if (!ctx) throw Error();
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);
    let cropped = false;
    if (trim) {
      const data = ctx.getImageData(0, 0, w, h).data;
      let l = w,
        r = 0,
        t = h,
        b = 0;
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          const i = 4 * (y * w + x);
          if (Math.min(data[i], data[i + 1], data[i + 2]) > 228) continue;
          l = Math.min(l, x);
          r = Math.max(r, x);
          t = Math.min(t, y);
          b = Math.max(b, y);
        }
      l = Math.max(0, l - 36);
      t = Math.max(0, t - 36);
      r = Math.min(w, r + 37);
      b = Math.min(h, b + 37);
      if (
        r - l > w * 0.55 &&
        b - t > h * 0.55 &&
        (r - l < w * 0.96 || b - t < h * 0.96)
      ) {
        const region = ctx.getImageData(l, t, r - l, b - t);
        canvas.width = r - l;
        canvas.height = b - t;
        ctx.putImageData(region, 0, 0);
        cropped = true;
      }
    }
    for (const q of [0.88, 0.76, 0.62]) {
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, "image/jpeg", q),
      );
      if (blob?.size && blob.size <= 3 * 1024 * 1024)
        return {
          file: new File([blob], "bon.jpg", { type: "image/jpeg" }),
          cropped,
        };
    }
    throw Error();
  } finally {
    URL.revokeObjectURL(url);
  }
}
