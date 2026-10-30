import type { Metadata, Viewport } from "next";
import { Caveat, Kalam, Nunito } from "next/font/google";
import "./globals.css";
import { StoreProvider } from "@/lib/store/StoreProvider";
import { ToastProvider } from "@/components/Toast";
import { SketchDefs } from "@/components/Doodles";

const nunito = Nunito({ variable: "--font-nunito", subsets: ["latin"], display: "swap" });
const kalam = Kalam({ variable: "--font-kalam", subsets: ["latin"], weight: ["400", "700"], display: "swap" });
const caveat = Caveat({ variable: "--font-caveat", subsets: ["latin"], weight: ["600", "700"], display: "swap" });

export const metadata: Metadata = {
  title: { default: "Linkly: study by connecting ideas", template: "%s · Linkly" },
  description: "Turn your notes into concept maps you build yourself. Lin the owl questions every link until you truly understand it.",
  applicationName: "Linkly",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fbf5e9" },
    { media: "(prefers-color-scheme: dark)", color: "#1c2230" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${nunito.variable} ${kalam.variable} ${caveat.variable} h-full`}>
      <body className="flex min-h-full flex-col">
        <SketchDefs />
        <StoreProvider>
          <ToastProvider>{children}</ToastProvider>
        </StoreProvider>
      </body>
    </html>
  );
}
