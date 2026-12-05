"use client";
// Earned scroll time on the finish screens: the set's minutes go into today's bank once, and the line says
// what the set earned (or cost) and what's banked. See lib/earn.ts.
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useLinkly } from "@/lib/store/StoreProvider";
import { MAX_BANK_MIN, MIN_SET, awardSet, balanceMs, earnSettings, gate, minutesText, previewSet, type Award, type SetResult } from "@/lib/earn";
import { cn } from "@/lib/util";
import { Tally } from "./practice/Stage";

/** Adds a finished set's minutes to the bank, once. Null while earned time is off. */
export function useSetReward(result: SetResult | null): Award | null {
  const { profile, updateProfile } = useLinkly();
  const given = useRef(false);
  const [award, setAward] = useState<Award | null>(null);
  const key = result ? `${result.kind}:${result.right}/${result.of}:${result.cleared ? 1 : 0}` : "";
  useEffect(() => {
    if (!result || given.current || !earnSettings(profile).on) return;
    given.current = true;
    const a = previewSet(profile, result);
    setAward(a);
    if (a && !a.tooShort && a.ms !== 0) updateProfile((p) => awardSet(p, result).profile);
    // Only the finished set matters; later profile changes must not award again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return award;
}

/** One line under a finish screen's score: "+8 min scroll time · 23 min banked". */
export function SetReward({ result, className }: { result: SetResult | null; className?: string }) {
  const { profile, notebooks } = useLinkly();
  const award = useSetReward(result);
  if (!award) return null;
  const bank = minutesText(balanceMs(profile));
  const g = gate(profile, notebooks);
  const lockLeft = g.met ? 0 : Math.max(0, g.goal - g.done);
  let main: string;
  if (award.tooShort) main = `Answer ${MIN_SET} or more in a set to earn scroll time`;
  else if (award.minutes > 0) main = `+${award.minutes} min scroll time`;
  else if (award.minutes < 0) main = `${award.minutes} min for a set under 50%`.replace("-", "−");
  else if (award.capped) main = `Your ${MAX_BANK_MIN} min bank is full`;
  else main = "No minutes for a set under 50%";
  return (
    <div className={cn("mt-4 flex flex-col items-center gap-1", className)} data-testid="set-reward">
      <Tally icon={award.minutes < 0 ? "clock" : "lock"}>
        <span className={cn("font-semibold", award.minutes < 0 && "text-miss-text")}>{main}</span>
      </Tally>
      <p className="text-[0.875rem] text-text-2">
        {lockLeft > 0 ? (
          <>
            {bank} banked. Your apps open after {lockLeft} more {lockLeft === 1 ? "answer" : "answers"} today.
          </>
        ) : (
          <>{bank} banked for today.</>
        )}{" "}
        <Link href="/settings#scroll-guard" className="underline decoration-border-strong underline-offset-4 hover:decoration-text">
          How it works
        </Link>
      </p>
    </div>
  );
}
