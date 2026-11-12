import type { Metadata, Viewport } from "next";
import { Nunito } from "next/font/google";
import "./globals.css";
import { StoreProvider } from "@/lib/store/StoreProvider";
import { ToastProvider } from "@/components/Toast";
import { LocalAiBoot } from "@/components/LocalAi";

const nunito = Nunito({ variable: "--font-nunito", subsets: ["latin"], weight: ["500", "600", "700", "800", "900"], display: "swap" });

export const metadata: Metadata = {
  title: { default: "Linkly: study by connecting ideas", template: "%s · Linkly" },
  description: "Lin and Ky turn your notes into a map of how ideas connect, explain it with pictures, then ask you why each link holds until it clicks.",
  applicationName: "Linkly",
};

const THEME_SCRIPT = `try{var t=localStorage.getItem("linkly-theme");if(t==="dark"||t==="system")document.documentElement.dataset.theme=t}catch(e){}`;

export const viewport: Viewport = {
  themeColor: "#ffffff",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" data-theme="light" suppressHydrationWarning className={`${nunito.variable} h-full`}>
      <head>
        {/* Apply the saved theme before paint so there's no flash. Light unless the user picked otherwise. */}
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="flex min-h-full flex-col">
        <StoreProvider>
          <ToastProvider>
            <LocalAiBoot />
            {children}
          </ToastProvider>
        </StoreProvider>
      </body>
    </html>
  );
}
