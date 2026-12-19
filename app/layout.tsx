import type { Metadata, Viewport } from "next";
import { Instrument_Sans, Marcellus } from "next/font/google";
import { site } from "@/lib/content";
import "./globals.css";

/* Marcellus (titulares): capitales de inspiración romana, como las letras
   grabadas en una placa de trofeo. Instrument Sans para lectura y rótulos. */
const marcellus = Marcellus({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-marcellus",
  display: "swap",
});

const instrument = Instrument_Sans({
  subsets: ["latin"],
  axes: ["wdth"],
  variable: "--font-instrument",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: {
    default: `${site.fullName} · Clases, torneos y comunidad`,
    template: `%s · ${site.fullName}`,
  },
  description: site.description,
  keywords: [
    "club de ajedrez",
    "clases de ajedrez",
    "torneos de ajedrez",
    "ajedrez para niños",
    "escuela de ajedrez",
    "ajedrez Santiago",
    "FIDE",
    site.name,
  ],
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    locale: "es_CL",
    url: "/",
    siteName: site.fullName,
    title: "Todo comienza con un movimiento.",
    description: site.description,
  },
  twitter: {
    card: "summary_large_image",
    title: `${site.fullName}`,
    description: "Todo comienza con un movimiento. Clases, talleres, torneos y comunidad.",
  },
  robots: { index: true, follow: true },
  category: "sports",
};

export const viewport: Viewport = {
  themeColor: "#0b0a09",
  colorScheme: "dark",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es-CL" className={`${marcellus.variable} ${instrument.variable}`} suppressHydrationWarning>
      <head>
        {/* Marca el documento antes del primer pintado: los textos animados se ocultan solo si hay JS. */}
        <script
          dangerouslySetInnerHTML={{
            __html: `document.documentElement.classList.add('js');if(matchMedia('(prefers-reduced-motion: reduce)').matches)document.documentElement.dataset.motion='reduced';else document.documentElement.classList.add('intro');`,
          }}
        />
      </head>
      <body className="bg-ink text-ivory">{children}</body>
    </html>
  );
}
