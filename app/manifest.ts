import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Geldtracker",
    short_name: "Geldtracker",
    lang: "nl-BE",
    start_url: "/protected/quick",
    scope: "/",
    display: "standalone",
    background_color: "#102522",
    theme_color: "#102522",
    icons: [
      { src: "/icons/geldtracker-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/geldtracker-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
    ],
    shortcuts: [
      { name: "Transactie boeken", url: "/protected/quick" },
      { name: "Bon scannen", url: "/protected/quick?entry=receipt" },
    ],
  };
}
