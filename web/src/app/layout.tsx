import type { Metadata } from "next";
import { Archivo, Inter } from "next/font/google";
import { ThemeProvider } from "@/components/theme-provider";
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
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
