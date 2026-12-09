import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "PaySplit",
    short_name: "PaySplit",
    description: "Automatically split your salary into savings, bills and the people you support.",
    start_url: "/dashboard",
    display: "standalone",
    background_color: "#fbfbfb",
    theme_color: "#33a7f5",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
