import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Repwise",
    short_name: "Repwise",
    description: "Személyes edzés- és pénzügyi tracker.",
    start_url: "/",
    display: "standalone",
    background_color: "#f5f8f4",
    theme_color: "#183f2c",
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
    ],
  };
}
