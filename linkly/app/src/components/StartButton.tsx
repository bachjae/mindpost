"use client";
import { useLinkly } from "@/lib/store/StoreProvider";
import { ButtonLink } from "./ui";

/** Landing CTA: new visitors go to onboarding, returning ones go home. */
export function StartButton({ children, size = "lg", variant = "primary" }: { children: React.ReactNode; size?: "md" | "lg"; variant?: "primary" | "secondary" }) {
  const { ready, profile } = useLinkly();
  const href = ready && profile.ageConfirmed ? "/home" : "/onboarding";
  return (
    <ButtonLink href={href} size={size} variant={variant}>
      {children}
    </ButtonLink>
  );
}
