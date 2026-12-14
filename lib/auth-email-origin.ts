const productionOrigin = "https://geldtracker.vercel.app";

export function authEmailUrl(path: "/auth/confirm") {
  const configured = process.env.NEXT_PUBLIC_SITE_URL;
  if (configured) {
    try {
      const url = new URL(configured);
      if (url.protocol === "https:" && !url.username && !url.password) return new URL(path, url.origin).href;
    } catch {
      // Use the canonical production site when no valid public URL was configured.
    }
  }
  return productionOrigin + path;
}
