import type { Metadata, Viewport } from "next";
import { Inter_Tight, Instrument_Serif, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import "./site.css";
import { LangProvider, SiteEffects } from "../components/Chrome";
import { SitePreloader } from "../components/SitePreloader";
import { getPortfolioContent } from "../lib/content";

const sans = Inter_Tight({ subsets: ["latin"], variable: "--f-sans", display: "swap" });
const serif = Instrument_Serif({ subsets: ["latin"], weight: "400", style: ["normal", "italic"], variable: "--f-serif", display: "swap" });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--f-mono", display: "swap" });

const title = "Bruno Ribeiro — Motion Designer & Web Designer";
const description = "Motion design, identidade visual e web design para marcas que querem ser notadas. Motion design, brand identity and web design for brands that want to stand out.";

export const metadata: Metadata = {
  metadataBase: new URL("https://brunoribeiroport.vercel.app"),
  title,
  description,
  openGraph: { title, description, type: "website", locale: "pt_BR", alternateLocale: ["en_US"], siteName: "Bruno Ribeiro" },
  twitter: { card: "summary_large_image", title, description },
  other: { "codex-preview": "development" },
  icons: { icon: "/favicon.svg", shortcut: "/favicon.svg" },
};

export const viewport: Viewport = { themeColor: "#0b0b0a" };

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const content = await getPortfolioContent();
  const siteAccent = content.hero.trailColor || content.brand.accent || "#ff6b2c";
  return (
    <html lang="pt-BR" className={`${sans.variable} ${serif.variable} ${mono.variable}`} style={{ "--ac": siteAccent } as React.CSSProperties}>
      <body className="antialiased">
        <LangProvider>
          <SitePreloader config={content.preloader} accent={siteAccent} />
          {children}
          <SiteEffects />
        </LangProvider>
      </body>
    </html>
  );
}
