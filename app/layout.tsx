import type { Metadata } from "next";
import { Hanken_Grotesk } from "next/font/google";
import Script from "next/script";
import "@/styles/styles.css";
import "katex/dist/katex.min.css";
import "./globals.css";

const hanken = Hanken_Grotesk({ subsets: ["latin"], variable: "--font-hanken" });

export const metadata: Metadata = {
  title: "Strix: practice for the SAT",
  description: "Mac-native digital-SAT practice with real questions, adaptive modules, and live tutoring.",
  icons: { icon: "/assets/app-icon.svg" },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={hanken.variable} suppressHydrationWarning>
      <body>
        {children}
        {/* Cookieless, anonymous page-view counts (see /privacy). */}
        <Script src="https://analytics.n3el.dev/p.js" strategy="afterInteractive" />
      </body>
    </html>
  );
}
