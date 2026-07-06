import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "NPM-77 HMI — Yakıt Termal Analiz",
  description:
    "NuScale Power Module 77 — Yakıt Merkez Sıcaklığı Analizi · SCADA/HMI Arayüzü",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="tr" suppressHydrationWarning>
      <body>{children}</body>
    </html>
  );
}
