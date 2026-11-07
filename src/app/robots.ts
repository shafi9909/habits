import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: ["/", "/login", "/registrieren", "/impressum", "/datenschutz"],
      disallow: ["/kalender", "/statistik", "/habits", "/profil", "/api"],
    },
  };
}
