import "./globals.css";
import "tailwindcss-animate";
import "leaflet/dist/leaflet.css";
import { Metadata, Viewport } from "next";
import { Providers } from "../components/providers";
import localFont from "next/font/local";

// DM Sans is stored in the repo (variable font, Latin) instead of loaded with
// next/font/google, so builds don't depend on downloading it from Google.
const dmSans = localFont({
  src: "./fonts/dm-sans-latin.woff2",
  weight: "400 700",
  style: "normal",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Jehostarter - Your Migration Companion",
  description:
    "Settle into your new country with confidence. Jehostarter connects you with shops, services, communities, and everything you need to make your transition smooth.",
  keywords: [
    "migration",
    "relocation",
    "new country",
    "settlement",
    "expat services",
    "community",
    "marketplace",
  ],
  authors: [{ name: "Jehostarter" }],
  openGraph: {
    title: "Jehostarter - Your Migration Companion",
    description:
      "Settle into your new country with confidence. Shops, services, and community — all in one place.",
    url: "https://jehostarter.com",
    siteName: "Jehostarter",
    locale: "en_US",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Jehostarter - Your Migration Companion",
    description:
      "Settle into your new country with confidence.",
  },
  robots: {
    index: true,
    follow: true,
  },
  manifest: "/manifest.json",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  themeColor: "#ffffff",
};

export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store';

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${dmSans.className} antialiased`}>
        <Providers>
          {children}
        </Providers>
      </body>
    </html>
  );
}