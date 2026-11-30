import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { StoreProvider } from "@/lib/store/StoreProvider";
import { ToastProvider } from "@/components/Toast";

// One friendly, bold-capable sans for everything: titles, notes and controls.
const sans = Plus_Jakarta_Sans({ variable: "--font-jakarta", subsets: ["latin"], style: ["normal", "italic"], display: "swap" });

export const metadata: Metadata = {
  title: { default: "Linkly: study from your own notes", template: "%s · Linkly" },
  description: "Linkly turns your notes into clear study notes, then quizzes you a few minutes a day until they stick.",
  applicationName: "Linkly",
};

const THEME_SCRIPT = `try{var t=localStorage.getItem("linkly-theme");if(t==="dark"||t==="system")document.documentElement.dataset.theme=t}catch(e){}`;

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f1f0f6" },
    { media: "(prefers-color-scheme: dark)", color: "#131218" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" data-theme="light" suppressHydrationWarning className={`${sans.variable} h-full`}>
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
