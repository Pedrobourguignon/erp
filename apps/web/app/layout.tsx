import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";

import "./globals.css";
import { Providers } from "./providers";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  // `--font-sans` é o token do Tailwind 4 (@theme); o next/font usa outro nome para
  // o tema poder apontar para ele sem referência circular.
  variable: "--font-jakarta",
  display: "swap",
});

export const metadata: Metadata = {
  title: "ERP System",
  description: "Sistema de Gestão Empresarial",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <body className={`${plusJakarta.className} ${plusJakarta.variable}`}>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
