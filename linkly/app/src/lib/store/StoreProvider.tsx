"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { getSupabase } from "../supabase";
import { idb } from "./idb";
import { DEFAULT_PROFILE, type Notebook, type Profile } from "../types";

const NB_KEY = "notebooks";
const PROFILE_KEY = "profile";

export interface LinklyStore {
  ready: boolean;
  mode: "guest" | "cloud";
  email: string | null;
  notebooks: Notebook[];
  profile: Profile;
  getNotebook: (id: string) => Notebook | undefined;
  saveNotebook: (nb: Notebook) => void;
  updateNotebook: (id: string, fn: (nb: Notebook) => Notebook) => void;
  deleteNotebook: (id: string) => Promise<void>;
  updateProfile: (fn: (p: Profile) => Profile) => void;
  signOut: () => Promise<void>;
  deleteAllData: () => Promise<void>;
  syncError: string | null;
}

const Ctx = createContext<LinklyStore | null>(null);

function dueDates(nb: Notebook): string[] {
  const out: string[] = [];
  for (const m of nb.maps) for (const l of m.links) if (l.card) out.push(l.card.due);
  for (const myth of nb.myths) if (myth.status === "active" && myth.card) out.push(myth.card.due);
  return out;
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  const [notebooks, setNotebooks] = useState<Notebook[]>([]);
  const [profile, setProfile] = useState<Profile>(DEFAULT_PROFILE);
  const [syncError, setSyncError] = useState<string | null>(null);
  const nbRef = useRef<Notebook[]>([]);
  const profileRef = useRef<Profile>(DEFAULT_PROFILE);
  const timers = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());
  const mode: "guest" | "cloud" = session ? "cloud" : "guest";
  const modeRef = useRef(mode);
  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  const setNbs = useCallback((next: Notebook[]) => {
    nbRef.current = next;
    setNotebooks(next);
  }, []);

  // ---------- loading ----------
  const loadGuest = useCallback(async () => {
    const [nbs, prof] = await Promise.all([idb.get<Notebook[]>(NB_KEY), idb.get<Profile>(PROFILE_KEY)]);
    setNbs(nbs ?? []);
    const p = { ...DEFAULT_PROFILE, ...(prof ?? {}) };
    profileRef.current = p;
    setProfile(p);
  }, [setNbs]);

  const loadCloud = useCallback(
    async (s: Session) => {
      const sb = getSupabase()!;
      // Merge guest data created before sign-in into the account.
      const [localNbs, localProfile] = await Promise.all([idb.get<Notebook[]>(NB_KEY), idb.get<Profile>(PROFILE_KEY)]);
      if (localNbs?.length) {
        const rows = localNbs.map((nb) => ({ id: nb.id, user_id: s.user.id, data: nb, due_at: dueDates(nb), updated_at: nb.updatedAt }));
        const { error } = await sb.from("notebooks").upsert(rows);
        if (!error) await idb.del(NB_KEY);
        else setSyncError(error.message);
      }
      const [{ data: rows, error: nbErr }, { data: profRow }] = await Promise.all([
        sb.from("notebooks").select("data").order("updated_at", { ascending: false }),
        sb.from("profiles").select("data,email_nudges").maybeSingle(),
      ]);
      if (nbErr) setSyncError(nbErr.message);
      setNbs((rows ?? []).map((r) => r.data as Notebook));
      let p: Profile = { ...DEFAULT_PROFILE, ...((profRow?.data as Profile) ?? {}) };
      if (localProfile) {
        // Keep the better streak and the confirmations from guest mode.
        p = {
          ...p,
          ageConfirmed: p.ageConfirmed || localProfile.ageConfirmed,
          onboarded: p.onboarded || localProfile.onboarded,
          streak: Math.max(p.streak, localProfile.streak),
          longestStreak: Math.max(p.longestStreak, localProfile.longestStreak),
          lastStudyDay: [p.lastStudyDay, localProfile.lastStudyDay].filter(Boolean).sort().pop() ?? null,
          days: { ...localProfile.days, ...p.days },
        };
        await sb.from("profiles").upsert({ user_id: s.user.id, data: p, email_nudges: p.emailNudges });
        await idb.del(PROFILE_KEY);
      }
      profileRef.current = p;
      setProfile(p);
    },
    [setNbs],
  );

  useEffect(() => {
    const sb = getSupabase();
    let cancelled = false;
    (async () => {
      try {
        const s = sb ? (await sb.auth.getSession()).data.session : null;
        if (cancelled) return;
        setSession(s);
        modeRef.current = s ? "cloud" : "guest";
        if (s) await loadCloud(s);
        else await loadGuest();
      } catch (e) {
        setSyncError(String(e));
        await loadGuest().catch(() => {});
      } finally {
        if (!cancelled) setReady(true);
      }
    })();
    if (!sb) return () => { cancelled = true; };
    const { data } = sb.auth.onAuthStateChange((event, s) => {
      if (event === "SIGNED_IN" && s && modeRef.current === "guest") {
        modeRef.current = "cloud";
        setSession(s);
        loadCloud(s).catch((e) => setSyncError(String(e)));
      } else if (event === "SIGNED_OUT") {
        modeRef.current = "guest";
        setSession(null);
        loadGuest();
      }
    });
    return () => {
      cancelled = true;
      data.subscription.unsubscribe();
    };
  }, [loadCloud, loadGuest]);

  // ---------- persistence ----------
  const persistNotebook = useCallback(
    (nb: Notebook) => {
      const key = nb.id;
      const t = timers.current.get(key);
      if (t) clearTimeout(t);
      timers.current.set(
        key,
        setTimeout(async () => {
          timers.current.delete(key);
          if (modeRef.current === "cloud" && session) {
            const { error } = await getSupabase()!
              .from("notebooks")
              .upsert({ id: nb.id, user_id: session.user.id, data: nb, due_at: dueDates(nb), updated_at: nb.updatedAt });
            setSyncError(error ? error.message : null);
          } else {
            await idb.set(NB_KEY, nbRef.current);
          }
        }, 400),
      );
    },
    [session],
  );

  const saveNotebook = useCallback(
    (nb: Notebook) => {
      const updated = { ...nb, updatedAt: new Date().toISOString() };
      const exists = nbRef.current.some((n) => n.id === nb.id);
      setNbs(exists ? nbRef.current.map((n) => (n.id === nb.id ? updated : n)) : [updated, ...nbRef.current]);
      persistNotebook(updated);
    },
    [persistNotebook, setNbs],
  );

  const updateNotebook = useCallback(
    (id: string, fn: (nb: Notebook) => Notebook) => {
      const cur = nbRef.current.find((n) => n.id === id);
      if (cur) saveNotebook(fn(cur));
    },
    [saveNotebook],
  );

  const deleteNotebook = useCallback(
    async (id: string) => {
      setNbs(nbRef.current.filter((n) => n.id !== id));
      if (modeRef.current === "cloud") await getSupabase()!.from("notebooks").delete().eq("id", id);
      else await idb.set(NB_KEY, nbRef.current);
    },
    [setNbs],
  );

  const profileTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const updateProfile = useCallback(
    (fn: (p: Profile) => Profile) => {
      const next = fn(profileRef.current);
      profileRef.current = next;
      setProfile(next);
      if (profileTimer.current) clearTimeout(profileTimer.current);
      profileTimer.current = setTimeout(async () => {
        if (modeRef.current === "cloud" && session) {
          const { error } = await getSupabase()!
            .from("profiles")
            .upsert({ user_id: session.user.id, data: profileRef.current, email_nudges: profileRef.current.emailNudges, updated_at: new Date().toISOString() });
          setSyncError(error ? error.message : null);
        } else {
          await idb.set(PROFILE_KEY, profileRef.current);
        }
      }, 300);
    },
    [session],
  );

  const signOut = useCallback(async () => {
    await getSupabase()?.auth.signOut();
    setSession(null);
    await loadGuest();
  }, [loadGuest]);

  const deleteAllData = useCallback(async () => {
    if (modeRef.current === "cloud") {
      const sb = getSupabase()!;
      const { error } = await sb.rpc("delete_my_account");
      if (error) throw new Error(error.message);
      await sb.auth.signOut();
      setSession(null);
    }
    await idb.del(NB_KEY);
    await idb.del(PROFILE_KEY);
    setNbs([]);
    profileRef.current = DEFAULT_PROFILE;
    setProfile(DEFAULT_PROFILE);
  }, [setNbs]);

  const value = useMemo<LinklyStore>(
    () => ({
      ready,
      mode,
      email: session?.user.email ?? null,
      notebooks,
      profile,
      getNotebook: (id) => notebooks.find((n) => n.id === id),
      saveNotebook,
      updateNotebook,
      deleteNotebook,
      updateProfile,
      signOut,
      deleteAllData,
      syncError,
    }),
    [ready, mode, session, notebooks, profile, saveNotebook, updateNotebook, deleteNotebook, updateProfile, signOut, deleteAllData, syncError],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useLinkly(): LinklyStore {
  const v = useContext(Ctx);
  if (!v) throw new Error("useLinkly must be used inside StoreProvider");
  return v;
}
