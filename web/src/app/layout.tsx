import type { Metadata } from "next";
import { Archivo, Inter } from "next/font/google";
import { HeaderAccount } from "@/components/header-account";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { ThemeProvider } from "@/components/theme-provider";
import { Toaster } from "@/components/ui/sonner";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
const archivo = Archivo({ variable: "--font-archivo", subsets: ["latin"], weight: ["600", "700"] });

export const metadata: Metadata = {
  title: { default: "ReelRate", template: "%s · ReelRate" },
  description: "See how Members rate every Movie, then add your own Score.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // suppressHydrationWarning: next-themes sets the class before React hydrates.
    <html lang="en" className={`${inter.variable} ${archivo.variable} dark`} suppressHydrationWarning>
      <body className="flex min-h-dvh flex-col">
        <ThemeProvider>
          <a
            href="#main"
            className="sr-only z-50 rounded-md bg-primary px-4 py-2 text-primary-foreground focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
          >
            Skip to content
          </a>
          <SiteHeader account={<HeaderAccount />} />
          <main id="main" className="flex-1">
            {children}
          </main>
          <SiteFooter />
          <Toaster position="bottom-center" />
        </ThemeProvider>
      </body>
    </html>
  );
}
