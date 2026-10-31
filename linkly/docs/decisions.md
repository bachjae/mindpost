# Linkly: decisions log

Decisions made while building v1, especially legal and compliance calls. Revisit them before charging money, showing ads, or opening to under-18s.

## Legal & compliance

| # | Decision | Why | Revisit when |
|---|---|---|---|
| L1 | **Beta is 18+ only.** Neutral age screen (birth month + year, no hints) at the start of onboarding. Under-18 → blocked, with a device flag so changing the answer doesn't work. We store only "age confirmed", never the birth date. | Gemini API terms require adult users (and historically barred apps "likely to be accessed" by under-18s). This also avoids COPPA (under 13) and teen-privacy laws for now. College-first focus means little loss. | Opening to 13–17: switch the AI provider to one that permits minors with safeguards (the model layer is one file, `src/lib/ai/run.ts`), add parental-consent flows for under-13 or keep 13+, and get legal review. |
| L2 | **Gemini free tier = disclosed honestly.** Privacy page says free-tier content may be used by Google to improve products and tells users not to upload sensitive personal info. The promise "notes never used to train AI" requires a **paid Gemini tier** before public launch. | Google's unpaid-tier terms allow product-improvement use. We shouldn't promise more than is true. | Before public launch: enable billing on the Gemini key (paid tier), then update the privacy page. |
| L3 | **Uploaded files and photos aren't stored.** Only the extracted text is saved in the notebook. | Data minimization (GDPR principle); fewer copyright and privacy risks. | If we add "view original file", we'd need storage + retention rules. |
| L4 | **No ads, no analytics, no trackers, no cookie banner.** Only essential storage (sign-in session, on-device data). | Essential-only storage doesn't need consent under ePrivacy/GDPR. Ads need a consent tool and COPPA/teen rules. | When adding ads or analytics: add a consent manager, update privacy page, get legal review. |
| L5 | **Export + delete everything, self-serve.** Settings → Export (JSON) and Delete all data. Account deletion uses `delete_my_account()` which removes the auth user and cascades. | GDPR/CCPA access, portability and deletion rights. | — |
| L6 | **Email reminders are opt-in, max 1/day, with one-click unsubscribe** (link + `List-Unsubscribe` header). Off by default. | CAN-SPAM / GDPR consent. | Before enabling: set a real sender domain in Resend. |
| L7 | **Sharing requires sign-in** and shares only maps + notes text (no progress, answers, myths). The share dialog says this explicitly. | Prevents anonymous abuse; clear consent for what's shared. | Add "revoke share" UI (today: delete notebook/account removes shares). |
| L8 | **Terms/Privacy are drafts** marked "beta draft, will be reviewed by a lawyer". Contact email is a placeholder (`privacy@linkly.app`). Governing law is a placeholder. | Can't pick jurisdiction/contact for the owner. | Before public launch: set a real inbox, governing law, and have a lawyer review. |
| L9 | **Anti-cheating line in Terms and AI prompt:** Lin won't help cheat on live graded exams. | Academic integrity; reduces misuse. | — |
| L10 | **Quizlet import uses the user's own copy-paste export** (no scraping, no API). Anki import reads the user's own export file. | Respects those services' terms; user brings their own data. | — |

## Product & tech

| # | Decision | Why |
|---|---|---|
| T1 | **Local-first guest mode** (IndexedDB) → data moves to Supabase automatically on sign-in. | "Try without signup" per spec; no account needed for the demo. |
| T2 | **One JSON document per notebook** (Supabase `notebooks.data jsonb`, RLS per user). | Simple sync for a single-user app; easy export. A 2 MB size cap per notebook. |
| T3 | **FSRS** (`ts-fsrs`) for spaced repetition on links (open question in spec → resolved). Ratings come from the tutor exchange: correct first try = Good (Easy if excellent), correct after hints = Hard, revealed = Again. | Modern, well-tested scheduler. |
| T4 | **Star brightness = mastery × memory now**; a concept is "lit" at ≥ 50% mastery. Stars fade as links come due. | Makes forgetting visible (the "fading stars" hook). |
| T5 | **Hint ladder = 3 real attempts.** "idk"/empty answers don't count. "Show me the answer" appears after 2 attempts (escape hatch so students don't rage-quit). | Spec + UX research (Khanmigo complaint: stuck students quit). |
| T6 | **Ask Lin is Socratic-only**: the answer is revealed only after 3 real attempts, followed by a check question. Chats aren't saved. | Spec decision; privacy. |
| T7 | **Myths need 2 correct explanations on different days** to be busted. | Spacing beats cramming. |
| T8 | **Demo AI mode**: with no `GEMINI_API_KEY`, a heuristic, notes-grounded fallback runs (great for tests and local dev). Handwriting OCR needs the real key. | App works and is testable without secrets. |
| T9 | **Gemini model = `gemini-flash-latest`** by default (override with `GEMINI_MODEL`). JSON-schema structured output, validated with zod, 1 retry. | Free tier, fast; aliases avoid deprecations. |
| T10 | **Rate limit**: in-memory per-IP limits on AI routes (heavy: 6/min, light: 30/min). Inputs size-capped by zod. | Protects the free AI quota. Upgrade to Vercel Firewall / Upstash for real traffic. |
| T11 | **Files ≤ 4 MB**, parsed server-side (PDF via unpdf, PPTX/DOCX via JSZip). Photos downscaled to 1600 px in the browser before upload. | Vercel request body limit. |
| T12 | **Speech-to-text = browser Web Speech API** (free). Hidden when unsupported (e.g. Firefox), typing always works. | Spec. |
| T13 | **Separate Supabase project in the Jae org** (not the Broduction project, which holds business/financial data). | Isolation and security. |
| T14 | **Next.js 16 defaults trimmed**: `cacheComponents` off (the app is client-heavy and local-first). Security headers added (nosniff, frame deny, referrer policy, permissions policy). | Simpler and safer. |
| T15 | **Free local AI for testing = Ollama + Gemma 4 E4B** (`AI_PROVIDER=ollama`). Ollama gets the output JSON schema in `format`, so small models still return valid JSON; output is then repaired (missing fields filled, long lists trimmed) and validated, with one retry that tells the model what was wrong. Gemma on the Gemini API works too (no system prompt or JSON mode there, so the instructions go in the user turn). | Owner wants free, no-login testing before paying for a model. |
