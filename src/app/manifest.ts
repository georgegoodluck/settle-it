import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Settle It",
    short_name: "Settle It",
    description: "Swipe to settle petty arguments.",
    start_url: "/",
    display: "standalone",
    background_color: "#a3b4ff",
    theme_color: "#17143a",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }],
  };
}
