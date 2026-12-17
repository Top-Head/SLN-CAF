import type { Metadata, Viewport } from "next";
import { Geist_Mono, Inter, Poppins } from "next/font/google";
import { BrandRuntime } from "@/components/shared/brand/brand-runtime";
import { OfflineRuntime } from "@/components/shared/offline/offline-runtime";
import { InstallAppDialog } from "@/components/shared/pwa/install-app-dialog";
import { PullToRefresh } from "@/components/shared/pull-to-refresh";
import { Toaster } from "@/components/ui/toaster";
import { THEME_BOOT_SCRIPT } from "@/lib/brand/theme";

import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

const poppins = Poppins({
  variable: "--font-poppins",
  subsets: ["latin"],
  weight: ["400", "600", "700"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "SLN-CAF",
  description:
    "Sistema de lançamento de notas do Colégio Árvore da Felicidade. Funciona sem internet.",
  applicationName: "SLN-CAF",
  appleWebApp: { capable: true, title: "SLN-CAF", statusBarStyle: "default" },
  icons: { apple: "/icons/pwa/apple-touch-icon.png" },
};

export const viewport: Viewport = {
  themeColor: "#1b7a34",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="pt"
      className={`${inter.variable} ${poppins.variable} ${geistMono.variable} h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT }} />
      </head>
      <body className="min-h-full flex flex-col">
        <a
          href="#conteudo"
          className="sr-only z-[100] rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
        >
          Saltar para o conteúdo
        </a>
        {children}
        <Toaster />
        <OfflineRuntime />
        <BrandRuntime />
        <InstallAppDialog />
        <PullToRefresh />
      </body>
    </html>
  );
}
