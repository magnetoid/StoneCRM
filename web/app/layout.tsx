import type { Metadata } from "next";
import { Barlow, Barlow_Semi_Condensed } from "next/font/google";
import "./globals.css";

const barlow = Barlow({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--font-text" });
const barlowSemi = Barlow_Semi_Condensed({ subsets: ["latin"], weight: ["500", "600"], variable: "--font-title" });

export const metadata: Metadata = {
  title: "Monument preview",
  description: "Adjust a monument spec, check it, and send it to SketchUp.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${barlow.variable} ${barlowSemi.variable}`}>
      <body>{children}</body>
    </html>
  );
}
