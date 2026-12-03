"use client";
// The student's own Gemini key (free from Google AI Studio). It is kept on this device only and sent
// straight to Google with each request: Stickwell's server never sees it.
const KEY = "linkly:gemini-key";

export function geminiKey(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return localStorage.getItem(KEY)?.trim() || null;
  } catch {
    return null;
  }
}

export function setGeminiKey(key: string | null) {
  try {
    if (key?.trim()) localStorage.setItem(KEY, key.trim());
    else localStorage.removeItem(KEY);
  } catch {
    /* private mode: nothing to keep */
  }
}

/** What a Gemini key looks like (so a pasted sentence isn't saved as one). */
export function looksLikeKey(text: string): boolean {
  return /^[A-Za-z0-9_-]{30,80}$/.test(text.trim());
}

/** Gemini's own errors, in plain words. status 429 = wait and try again. */
export function geminiError(e: unknown): { message: string; status: number } {
  const raw = String((e as Error)?.message ?? e);
  if (/API key not valid|API_KEY_INVALID|invalid api key|PERMISSION_DENIED|\b40[13]\b/i.test(raw)) return { message: "Google didn't accept that Gemini key. Check it in Settings.", status: 401 };
  if (/RESOURCE_EXHAUSTED|quota|rate limit|\b429\b/i.test(raw)) return { message: "Gemini's free limit was reached. Wait a minute and try again.", status: 429 };
  if (/fetch|network|Failed to/i.test(raw)) return { message: "You seem to be offline. Check your connection and try again.", status: 0 };
  if (/UNAVAILABLE|overloaded|\b50[03]\b/i.test(raw)) return { message: "Gemini is busy right now. Try again in a moment.", status: 503 };
  return { message: "The AI could not answer that. Please try again.", status: 502 };
}
