"use client";
// Settings → Scrolling: the rules for earned scroll time, today's standing, and the knobs. See lib/earn.ts.
import { useEffect, useState } from "react";
import { Segmented, SettingGroup, SettingRow, Switch } from "@/components/SettingRow";
import { Icon3D } from "@/components/Icon3D";
import { appList } from "@/lib/guard";
import { hasNativeGuard } from "@/lib/guard-native";
import { useLinkly } from "@/lib/store/StoreProvider";
import { DAILY_REVIEW_OPTIONS, FULL_SET, MAX_BANK_MIN, MIN_SET, PASS_MIN, PER_SET_OPTIONS, TIERS, balanceMs, earnSettings, gate, minutesText, tierMinutes, today, type EarnSettings } from "@/lib/earn";
import { cn } from "@/lib/util";

const signed = (n: number) => (n > 0 ? `+${n} min` : n < 0 ? `−${-n} min` : "0 min");

export function EarnSettingsCard() {
  const { notebooks, profile, updateProfile } = useLinkly();
  const s = earnSettings(profile);
  const apps = profile.distractingApps ?? [];
  const [native, setNative] = useState(false);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the Android bridge only exists after mount
    setNative(hasNativeGuard());
  }, []);
  const set = (patch: Partial<EarnSettings>) => updateProfile((p) => ({ ...p, earn: { ...earnSettings(p), ...patch } }));
  const g = gate(profile, notebooks);
  const bank = balanceMs(profile);
  const day = today(profile);

  return (
    <SettingGroup id="earn" title="Earn your scroll time" hue={2} note="Your apps stay locked until today's reviews are done. Then every study set you finish buys minutes, more for a better score.">
      <SettingRow
        icon="lock"
        labelId="earn-on"
        label="Lock my apps until I study"
        note={
          !apps.length
            ? "Pick your distracting apps above first."
            : native
              ? `This phone locks ${appList(apps)} and counts the minutes you spend in them. Needs the scroll guard on below, and “Display over other apps” for a hard lock.`
              : `Mindpost can only lock other apps in the Android app. Here, the lock and your minutes show whenever your phone's automation opens Mindpost before ${appList(apps)}.`
        }
      >
        <Switch labelledBy="earn-on" disabled={!apps.length && !s.on} on={s.on} onChange={(on) => set({ on })} />
      </SettingRow>

      {s.on && (
        <div className="grid grid-cols-3 gap-2 py-4 sm:gap-3 sm:py-5" data-testid="earn-today">
          <Stat label="Today" value={`${Math.min(g.done, g.goal)} of ${g.goal}`} note={g.met ? "Unlocked" : g.waiting ? "answers to unlock" : "Nothing due"}>
            <span className="mt-2 block h-1.5 overflow-hidden rounded-full bg-[var(--track)]">
              <span className="block h-full rounded-full bg-primary" style={{ width: `${Math.min(1, g.goal ? g.done / g.goal : 1) * 100}%` }} />
            </span>
          </Stat>
          <Stat label="Banked" value={minutesText(bank)} note={`of ${MAX_BANK_MIN} min max`} />
          <Stat label="Pass" value={!s.pass ? "Off" : day.passUsed ? "Used" : "Ready"} note={s.pass ? `${PASS_MIN} min, once a day` : "No emergency pass"} />
        </div>
      )}

      <section aria-labelledby="earn-rules" className="py-4 sm:py-5">
        <div className="flex items-center gap-3">
          <Icon3D name="trophy" className="-ml-1 hidden size-9 sm:block" />
          <div>
            <h3 id="earn-rules" className="text-[1rem] font-medium!">
              What a set earns
            </h3>
            <p className="text-[0.875rem] text-text-2">
              A set is {FULL_SET} answers. Shorter ones earn their share, from {MIN_SET} up.
            </p>
          </div>
        </div>
        <table className="ui mt-3 w-full text-[0.9375rem] sm:ml-12 sm:w-[calc(100%-3rem)]">
          <tbody className="divide-y divide-border">
            {TIERS.map((t) => {
              const m = tierMinutes(t.tier, s);
              return (
                <tr key={t.tier}>
                  <th scope="row" className="py-2 text-left font-normal">
                    {t.label}
                  </th>
                  <td className={cn("py-2 text-right font-semibold tabular-nums", m < 0 && "text-miss-text", m === 0 && "font-normal text-text-2")}>{signed(m)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>

      <SettingRow labelId="earn-goal" icon="target" label="Answers before apps open" note="Opens early on days with less than this to review.">
        <Segmented labelledBy="earn-goal" value={String(s.dailyReviews)} options={DAILY_REVIEW_OPTIONS.map((n) => [String(n), String(n)] as const)} onChange={(v) => set({ dailyReviews: Number(v) })} />
      </SettingRow>
      <SettingRow labelId="earn-per" icon="clock" label="Minutes for a solid set" note="The 70 to 89% row. The others scale from it.">
        <Segmented labelledBy="earn-per" value={String(s.perSet)} options={PER_SET_OPTIONS.map((n) => [String(n), `${n} min`] as const)} onChange={(v) => set({ perSet: Number(v) })} />
      </SettingRow>
      <SettingRow labelId="earn-penalty" label="Poor sets cost minutes" note={`A set under 50% takes ${Math.max(1, Math.round(s.perSet * 0.4))} min back. Your bank never goes below zero.`}>
        <Switch labelledBy="earn-penalty" on={s.penalty} onChange={(penalty) => set({ penalty })} />
      </SettingRow>
      <SettingRow labelId="earn-pass" label="Emergency pass" note={`${PASS_MIN} minutes once a day, even while locked.`}>
        <Switch labelledBy="earn-pass" on={s.pass} onChange={(pass) => set({ pass })} />
      </SettingRow>
      <p className="py-4 text-[0.875rem] text-text-2 sm:py-5">Studying is never locked. Minutes reset at midnight.</p>
    </SettingGroup>
  );
}

function Stat({ label, value, note, children }: { label: string; value: string; note: string; children?: React.ReactNode }) {
  return (
    <div className="min-w-0 rounded-2xl bg-[var(--track)] px-3 py-3 sm:px-4">
      <p className="ui text-[0.8125rem] text-text-2">{label}</p>
      <p className="serif mt-0.5 truncate text-[1.375rem] tabular-nums sm:text-[1.5rem]">{value}</p>
      <p className="ui truncate text-[0.75rem] text-text-2">{note}</p>
      {children}
    </div>
  );
}
