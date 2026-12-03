"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** The Android app opens straight into Stickwell (Home, or the age check the first time), not the website's landing page. */
export function AppStart() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/home");
  }, [router]);
  return <div className="min-h-dvh bg-bg" aria-busy="true" />;
}
