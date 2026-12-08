import type { MetadataRoute } from "next";

/** Web App Manifest: permite instalar a aplicação (desktop e mobile) e abri-la sem internet. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "SLN-CAF · Lançamento de notas",
    short_name: "SLN-CAF",
    description:
      "Sistema de lançamento de notas do Colégio Árvore da Felicidade. Funciona sem internet e sincroniza quando a ligação volta.",
    lang: "pt",
    start_url: "/",
    scope: "/",
    display: "standalone",
    display_override: ["window-controls-overlay", "standalone"],
    background_color: "#ffffff",
    theme_color: "#1b7a34",
    icons: [
      { src: "/icons/pwa/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/pwa/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/pwa/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
