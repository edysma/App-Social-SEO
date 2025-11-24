import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css"; // <--- QUESTA è la riga che mancava!

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "PED Social App",
  description: "Gestione PED e SEO per Agenzie",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="it">
      <body className={inter.className}>{children}</body>
    </html>
  );
}