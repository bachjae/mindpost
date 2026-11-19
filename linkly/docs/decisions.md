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
| T11 | **Files are read on the device**, any size (PDF via unpdf, PPTX/DOCX via JSZip, `src/lib/import/files.ts`); nothing is uploaded. Photos downscaled to 1600 px in the browser before the AI reads them. | Was ≤ 4 MB server-side (Vercel body limit); the unused upload route was removed. |
| T12 | **Speech-to-text = browser Web Speech API** (free). Hidden when unsupported (e.g. Firefox), typing always works. | Spec. |
| T13 | **Separate Supabase project in the Jae org** (not the Broduction project, which holds business/financial data). | Isolation and security. |
| T14 | **Next.js 16 defaults trimmed**: `cacheComponents` off (the app is client-heavy and local-first). Security headers added (nosniff, frame deny, referrer policy, permissions policy). | Simpler and safer. |
| T15 | **Free local AI for testing = Ollama + Gemma 4 E4B** (`AI_PROVIDER=ollama`). Ollama gets the output JSON schema in `format`, so small models still return valid JSON; output is then repaired (missing fields filled, long lists trimmed) and validated, with one retry that tells the model what was wrong. Gemma on the Gemini API works too (no system prompt or JSON mode there, so the instructions go in the user turn). | Owner wants free, no-login testing before paying for a model. |

## Study system v2 (from the Oct 31 planning session)

| # | Decision | Why |
|---|---|---|
| S1 | **Ghost links.** Lin draws links when notes are added (all inputs, including flashcards). They show dashed and don't count toward mastery or stars. Explaining one (or being shown the answer) makes it the student's own link and schedules it. Drawing over a ghost link replaces it. | Removes the setup wall (students had to draw every link before any studying). Explaining keeps the thinking with the student. |
| S2 | **"These aren't related"** on a ghost link: the student argues; the AI (`challenge` task) either removes the link (counts as a correct review) or explains what in the notes supports it and goes back to the question. | Arguing is active thinking, and it protects against AI mistakes. |
| S3 | **Question depth ladder**: explain (new, ghost, or last answer was weak) → apply (learning) → what-if/compare (strong *and* held up at least twice). The last 8 questions per link are stored and sent as "don't repeat". | Repeated "why" questions felt shallow; exams test application. |
| S4 | **One Study button** with 5 / 15 / 25 minutes (remembered). Queue = due links (exam notebooks first) → due myths (max 3) → new links, sized by rough minutes per item (review 1, myth 1.5, new 2). When time runs out, the current item finishes, then the recap. Old `?mode=rescue/deep` links still work. | One clear action; time-boxing matches how students study. |
| S5 | **Daily new-link cap** (default 10, counted from each link's first review today). "Learn 5 more" lifts it for one session. | Stops review pile-ups, the main reason people quit spaced repetition. |
| S6 | **Exam date per notebook.** Pace = unseen links ÷ (days left − 1), which can raise the daily cap. Reviews that would land after the exam move to 6 pm the day before (also applied to existing cards when the date is set). Practice test: weakest learned links first, then unseen ones, one try each. | Smallest change that makes the app feel built for exams. |

## Visual teaching (Learn)

| # | Decision | Why |
|---|---|---|
| V1 | **Diagram templates, not generated images.** The AI picks one of 8 templates (process, cycle, cause and effect, hierarchy, compare, timeline, trend grid, balance) and only fills in data; the app draws it. Boxes are tappable for a one-line explanation. | Reliable even with a small local model; accurate (no made-up pictures); readable on phones. |
| V2 | **Learn → Quiz.** New notes open the first map's lesson: big-picture diagram, then a narrated walkthrough that lights up one link at a time (optional read-aloud), then a quiz on that map. The recap offers "Learn next: …" for the next map. | Many students struggle because the topic was only explained in words. Teach visually first, then test. |
| V3 | **Lessons are saved on the map** (`map.lesson`), with a Redraw button. Hint diagrams are saved on the link (`link.hintDiagram`). | Local AI is slow; don't redraw the same picture. |
| V4 | **Picture hints.** After the first miss on a link, Lin also shows a small diagram of that link and its neighbours. "Show me a picture" is available after any attempt. | A visual step on the hint ladder, not only more words. |
| V5 | **Narrow layouts follow the container, not the screen.** Below ~520 px, cause and effect becomes stacked "A → B" pairs and hierarchy becomes an indented tree. | Readable inside chat bubbles and on phones. |
| V6 | **Baselines: periodic trends and accounting.** New link types `increases` / `decreases` ("more A → more/less B") with prediction questions; a trend grid (shaded by direction, switch between quantities, with the reason) and a balance diagram (A = B + C, with +/− changes). Both are sample notes on "New notebook" and run as tests. | Trends and balance are the core of chemistry trends and accounting; the app couldn't express them before. Positioning for accounting: understand *why the numbers move*, not a homework calculator. |

## Look and feel

| # | Decision | Why |
|---|---|---|
| D1 | ~~Transit-map design (Overpass signage type, ink rules, flat blue buttons).~~ Replaced by D5. | The owner found it harsh: heavy black boxes, ALL CAPS mono labels, flat colors, cramped layout. |
| D2 | **Colors carry meaning.** Each notebook is a line with a distinct color and letter bullet (assigned once, least-used color first). On maps, track color = kind of link: red cause, blue structure, yellow trend, green relation. Lin's guesses are dashed. | Color stops being decoration; you can read a map at a glance. |
| D3 | **The Sky became the Metro map** (`/metro`; `/sky` redirects). Each concept map is a district; stations sit at their map positions on a grid, track runs at 0/45/90 degrees, links are chained into colored lines that branch and cross, and stations with 3+ links are interchanges. Station fill = mastery (filled with the notebook's color = mastered, ring = learning, yellow dashed = fading, grey dashed = not connected). | Ideas connect as a network, not a straight line. |
| D4 | **A study session is a trip.** The session's links are ordered into a route that starts at a random end of a line and rides real links station to station; when the track runs out you "change" to another line. A route card shows the trip (from X to Y, stops, changes) before you board, and the strip tracks the train during the session. The start is random per day and session length, so Home previews the same trip you then ride. Myths come at the end. | Makes each session feel like a journey through your own ideas, and every question follows on from the last. Trade-off: due reviews are no longer strictly first inside a session (the session is still sized to fit them). |
| D5 | **Playful look ("B", chosen from three new mockups; Nov 3).** White ground, soft grey 2px rules, rounded corners (12-24px), Nunito in heavy weights, sentence case everywhere. One green for actions (#188543, dark enough for white text) on chunky buttons with a darker bottom lip that presses in. Bright tints for cards and chips; notebooks are colorful tiles with progress rings. Light and dark. The metro map stays as the progress view. | The owner rejected the transit look and picked B over two other directions (calm, night). |
| D6 | **Lin & Ky replace Lin the owl.** Two linked buddies: Lin (periwinkle) asks the questions, Ky (yellow) cheers. Each is a soft bean with a big low face and a ring growing from its head; side by side the rings hook together, like linked ideas. Flat with one shade, no outlines. Seven moods. Drawn in SVG (`components/Buddy.tsx`) with subtle SMIL motion: breathe, blink, ring sway, cheer hop, thinking dots, drifting z's. Motion stops for reduced-motion users and below 40px. Character sheet: the "Linkly UI directions" design canvas. | An owl was too close to Duolingo. Two characters split the roles (ask vs cheer) and the hooked rings carry the brand idea; the logo is the two rings. |
