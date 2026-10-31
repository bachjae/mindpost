import type { Metadata, Viewport } from "next";
import { Overpass, Overpass_Mono } from "next/font/google";
import "./globals.css";
import { StoreProvider } from "@/lib/store/StoreProvider";
import { ToastProvider } from "@/components/Toast";

const overpass = Overpass({ variable: "--font-overpass", subsets: ["latin"], weight: ["400", "600", "700", "800", "900"], display: "swap" });
const overpassMono = Overpass_Mono({ variable: "--font-overpass-mono", subsets: ["latin"], weight: ["600", "700"], display: "swap" });

export const metadata: Metadata = {
  title: { default: "Linkly: study by connecting ideas", template: "%s · Linkly" },
  description: "Lin the owl turns your notes into a map of how ideas connect, explains it with pictures, then asks you why each link holds until it clicks.",
  applicationName: "Linkly",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#101216" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${overpass.variable} ${overpassMono.variable} h-full`}>
      <body className="flex min-h-full flex-col">
        <StoreProvider>
          <ToastProvider>{children}</ToastProvider>
        </StoreProvider>
      </body>
    </html>
  );
}
