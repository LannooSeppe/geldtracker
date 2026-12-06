export function receiptPhotoExtension(path: unknown, userId: string) {
  const prefix = userId + "/";
  if (typeof path !== "string" || !path.startsWith(prefix)) return null;

  const filename = path.slice(prefix.length);
  return /^[a-z0-9_-]+\.(jpe?g|png|webp)$/i.exec(filename)?.[1]?.toLowerCase() ?? null;
}
