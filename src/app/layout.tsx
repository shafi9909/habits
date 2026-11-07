import type { Metadata, Viewport } from "next";
import { Geist, Vazirmatn } from "next/font/google";
import { AuthProvider } from "@/components/auth-provider";
import { InlineScript } from "@/components/inline-script";
import { PwaProvider } from "@/components/pwa";
import { ThemeWatcher, themeScript } from "@/components/theme";
import { localeScript } from "@/i18n/config";
import { LocaleProvider } from "@/i18n/provider";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

// Für Persisch und Arabisch (Geist enthält keine arabische Schrift)
const vazirmatn = Vazirmatn({
  variable: "--font-vazirmatn",
  subsets: ["arabic", "latin"],
});

export const metadata: Metadata = {
  // Kein fester Seitentitel: jede Seite setzt ihren Titel in der gewählten Sprache selbst (useDocumentTitle)
  description: "Gewohnheiten anlegen, täglich abhaken und Fortschritt verfolgen.",
  applicationName: "Habits",
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_SITE_URL ??
      (process.env.VERCEL_PROJECT_PRODUCTION_URL
        ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
        : process.env.VERCEL_URL
          ? `https://${process.env.VERCEL_URL}`
          : "http://localhost:3000"),
  ),
  openGraph: {
    type: "website",
    siteName: "Habits",
    title: "Habits – Gewohnheiten verfolgen",
    description: "Gewohnheiten anlegen, täglich abhaken und Fortschritt verfolgen.",
    images: [{ url: "/opengraph-image", width: 1200, height: 630, alt: "Habits – Gewohnheiten verfolgen" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Habits – Gewohnheiten verfolgen",
    description: "Gewohnheiten anlegen, täglich abhaken und Fortschritt verfolgen.",
    images: ["/opengraph-image"],
  },
  appleWebApp: {
    capable: true,
    title: "Habits",
    statusBarStyle: "default",
  },
  formatDetection: { telephone: false },
  // Ältere iOS-Versionen brauchen diesen Tag für den Vollbildmodus vom Home-Bildschirm.
  other: { "apple-mobile-web-app-capable": "yes" },
  icons: {
    icon: [{ url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180" }],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f6f7f9" },
    { media: "(prefers-color-scheme: dark)", color: "#0b0d10" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="de"
      dir="ltr"
      className={`${geistSans.variable} ${vazirmatn.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        {/* Sprache/Richtung und Theme vor dem ersten Zeichnen setzen (kein Springen, kein Aufblitzen) */}
        <InlineScript html={localeScript} />
        <InlineScript html={themeScript} />
      </head>
      <body className="min-h-full">
        <ThemeWatcher />
        <LocaleProvider>
          <PwaProvider>
            <AuthProvider>{children}</AuthProvider>
          </PwaProvider>
        </LocaleProvider>
      </body>
    </html>
  );
}
