import type { Metadata, Viewport } from "next";
import { Inter, Literata, Outfit } from "next/font/google";
import "./globals.css";
import { StoreProvider } from "@/lib/store/StoreProvider";
import { ToastProvider } from "@/components/Toast";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"], display: "swap" });
const outfit = Outfit({ variable: "--font-outfit", subsets: ["latin"], weight: ["400", "500", "600"], display: "swap" });
const literata = Literata({ variable: "--font-literata", subsets: ["latin"], style: ["normal", "italic"], display: "swap" });

export const metadata: Metadata = {
  title: { default: "Linkly: study from your own notes", template: "%s · Linkly" },
  description: "Linkly draws your notes as diagrams, quizzes you until they stick, and lets you talk them through out loud.",
  applicationName: "Linkly",
};

const THEME_SCRIPT = `try{var t=localStorage.getItem("linkly-theme");if(t==="dark"||t==="system")document.documentElement.dataset.theme=t}catch(e){}`;

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#e8e7e2" },
    { media: "(prefers-color-scheme: dark)", color: "#121211" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" data-theme="light" suppressHydrationWarning className={`${inter.variable} ${literata.variable} ${outfit.variable} h-full`}>
      <head>
        {/* Apply the saved theme before paint so there's no flash. Light unless the user picked otherwise. */}
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="flex min-h-full flex-col">
        <StoreProvider>
          <ToastProvider>{children}</ToastProvider>
        </StoreProvider>
      </body>
    </html>
  );
}
