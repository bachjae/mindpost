# START HERE (2026-12-04): round 2, "fit to screen", is mid-way

> The rest of this document describes round 1 (Nov/Dec 2026). The design direction in its sections 4 and 5
> is **superseded**: read BOARD.md entry **#28** for the current style (Stickwell, plain cream, glass, 3D art) and rules.

**User request (round 2):** (1) the landing hero must take over the entire screen; (2) app screens that are crowded or make
you scroll for no reason must fit. Rule from #28: a screen that is not a document fits its window (1440x900 and 1366x768 at
most 100%; phones at most 100% for a tool or question, 130% for a list).

**Done** (commit after 6dfb209; details in BOARD #29-#34): all six author slices: landing (hero is exactly one screen at all
30 test sizes, 320x568 to 3840x2160), home + progress, app shell + notebook header + notes + Practice tab, diagrams + learn
stepper + talk, review/session/feed/match/nudge restyle, settings + new notes + onboarding/login.
Partial verification (BOARD #36): tsc, lint, 202 unit tests, build and **Playwright 39 passed / 5 skipped / 0 failed** all green.

**To do, in order:**
1. Fix the 3 MUST-FIX items in BOARD #36 (talk composer covers last message; Enter after clicking an answer; 60-letter one-word title on phones).
2. Run the 3 behaviour checks that did not run (#36: "On this page" jumps, `#weak/#plan/#explain` folds, sidebar with 14 notebooks at 1280x600).
3. Re-run the full suite (code-verifier), then the **visual-verifier**: never ran this round. Measure every screen with the
   fit audit (below) at 1440x900, 1366x768, 390x844 in light and dark, read the PNGs, route issues by owner (Roster in BOARD.md).
   Also look at the hero at 600x960, 768x1024, 912x1368, 1024x1366, 844x390, 2560x1440, 3440x1440, 3840x2160 (landing #29: measured, not re-looked at).
4. Open judgement calls: busy student's Progress Overview is 146% on a 390 phone (target 130); notebook with no guide 141% at 360x740;
   exam plan / takeaways folds scroll when open; cause-and-effect diagrams 161% on phones; `cloud.spec.ts:65` expects
   "Edit ideas and connections" on the Notes page though it lives on the Diagrams tab (pre-existing; spec skipped without cloud env).
5. Commit to `wip/flagship-ui-overhaul`, tell the user (they asked for a phone notification when done). Ask before merging into main.

**Tools:** `HANDOFF/visual/fit.mjs` (every app screen: height %, words, controls, PNGs; usage in its first line) and
`HANDOFF/visual/hero.mjs` (landing hero OK/CUT/PEEK at 30 sizes). Both default to `BASE=http://localhost:3200` (`npx next dev -p 3200`
from linkly/app); use `BASE=http://localhost:3123` with `npm run build; npx next start -p 3123`. Keep their PNG output out of git.
Subagents in the last session hit the 5-hour usage limit when six ran at once: run fewer in parallel.

---

# Linkly flagship UI overhaul — handoff to Claude Code

Last updated: 2026-12-02 11:51 (America/Chicago). Prepared by the Antigravity swarm
coordinator when the session was moved to Claude Code because of model usage limits.

## 1. TL;DR

- **What:** Restyle the Linkly study app so it looks like a premium study app in the
  **Linear / Raycast / Fey** style, replacing the flat lavender pastels and Duolingo-style look.
- **Where:** `<repo>/linkly/app`. `<repo>` is the root of a clone of
  https://github.com/bachjae/projects. The work in progress is committed on branch
  **`wip/flagship-ui-overhaul`**; `main` is unchanged. On the original Windows machine the
  repo was `C:\Linkly\projects`, and a sibling clean clone `C:\Linkly\projects-1` that is
  not part of this work must never be touched.
- **State:** All 6 author slices are written: 63 files modified, about +7.8k / −2.9k lines,
  plus 2 new files. tsc ✓, eslint ✓, vitest 173/173 ✓, `next build` ✓.
  **Playwright: 30/32 pass. 2 small fixes are still open (§6).** The visual QA pass
  has **not run yet**.
- **Next steps:** (1) make the 2 fixes → (2) re-run the full suite → (3) visual QA in dark
  and light, desktop and mobile → (4) fix polish issues → (5) report to the user. Commit
  to the `wip/flagship-ui-overhaul` branch as you go if useful; **ask the user before merging
  into `main` or force-pushing**.

## 2. Files in this handoff

| Path | What |
|---|---|
| `HANDOFF/CLAUDE_HANDOFF.md` | This document |
| `HANDOFF/BOARD.md` | The swarm board: roster, condensed history #1–#21, and where to append new entries |
| `.claude/skills/swarm/SKILL.md` | **Swarm skill ported to Claude Code** (Task-tool subagents + BOARD.md) |
| `.claude/agents/ui-author.md`, `code-verifier.md`, `visual-verifier.md` | Claude Code subagent definitions used by the swarm |
| `HANDOFF/reference/antigravity-swarm-SKILL.original.md` | Original Antigravity swarm skill, verbatim |
| `HANDOFF/reference/antigravity-swarm_pane-SKILL.original.md` | Original Antigravity Swarm-UI overview skill, verbatim (for reference only) |
| `HANDOFF/reference/swarm-board-log.json` | Full raw board export, including every **complete** author brief (#1–#8) |
| `HANDOFF/reference/swarm-plan.json` | Original swarm plan (goal, tasks, threads) |
| `CLAUDE.md` (repo root) | Short project notes that Claude Code loads automatically |

> All UI work is committed on the branch, so `git diff main...wip/flagship-ui-overhaul`
> shows the complete overhaul.

## 3. Project facts

- Next.js 16.4 (App Router, Turbopack), React 19.3, Tailwind CSS v4 (`@theme inline` in
  `globals.css`), TypeScript, lucide-react, @xyflow/react, Vitest, Playwright.
- Local-first: IndexedDB store (`src/lib/store`), optional Supabase sync, AI via
  Gemini, Ollama, or an on-device model. Guest mode works with no AI (mock).
- Scripts (run from the app dir): `npm run lint`, `npm test`, `npm run build`,
  `npx playwright test`, `npx tsc --noEmit`.
- Original machine: Windows 11 + PowerShell. On a new machine run `npm install` in
  `linkly/app` first, and `npx playwright install chromium` before E2E. No `.env` is needed
  for the guest/mock mode the tests use.
- Theme is stored in `localStorage["linkly-theme"]` (`light` | `dark` | `system`) and
  applied as `<html data-theme>`.

## 4. Design direction (decided with the user in a /grill-me interview)

| # | Question | User's choice |
|---|---|---|
| 1 | Overall aesthetic | **Sleek Flagship App (Linear / Raycast / Fey):** precise 1px inner-glow borders, subtle mesh gradients, frosted-glass navigation, sharp geometric sans with mono metrics |
| 2 | Light/dark priority | **Dual flagship:** the landing page is always dark (Obsidian `#090a0f`). The app follows the system setting and supports both Obsidian Dark and a crisp Pearl Light |
| 3 | Brand colour, subject colours, quiz screens | **Electric Indigo/Violet accent** + soft radial glows tinted by subject + keyboard-first quiz cards. Retire flat pastel fills and chunky Duolingo buttons. Use refined emerald/rose for right/wrong |
| 4 | Typography | **Geist Sans + Geist Mono everywhere.** Mono for keycaps, XP, streaks and stats |
| 5 | 3D cartoon PNGs (`/art/*.png`) | **Replace them** with precise vector/glass subject emblems (squircle badges) |
| 6 | Landing ambition | **Full flagship showcase:** dark hero with light beam and grid, an **interactive** quiz preview in the hero, and a bento grid with miniature product UIs |
| 7 | Navigation | Glass sidebar + **⌘K / Ctrl+K command palette** + frosted mobile dock |
| 8 | Scope | **Every screen** (home, notebooks, composer, review/practice/flashcards, voice tutor, diagram chrome, progress, onboarding, settings), with snappy 150–220 ms micro-interactions and **zero test regressions** |

## 5. Design system contract (implemented by `foundation`)

- **Tokens** (`globals.css`). Pearl Light: `--bg #f8f9fc`, `--surface #fff`, `--accent #5b43d6`.
  Obsidian Dark: `--bg #090a0f`, `--surface #12141e`, `--accent #7c66dc`. Also
  `--border`, `--border-strong`, `--border-glow`, `--accent-hover/-soft/-glow`, `--on-accent`.
  The dark block applies to `:root[data-theme="dark"], [data-theme="dark"]` (so a scoped
  wrapper works, which the landing page uses) and to `data-theme="system"` under a dark OS.
  Tailwind colours: `bg-accent`, `text-accent`, `bg-accent-soft`, `text-on-accent`, etc.
- **Subject hues:** `data-hue="0..5"` → `--hue-accent` (amber, emerald, sky, rose, orange,
  violet), `--hue-soft`, `--hue-glow`, `--hue-border`, `--hue` (now a translucent tint).
  Use `hueOf(nb.id)` from `src/lib/util`.
- **Utilities:** `.sheet` (card), `.card-hue` (card with a radial subject glow and a hover border),
  `.emblem-hue` (squircle icon badge), `.glass` (frosted chrome), `.kbd` (keycap),
  `.btn-accent` (main CTA), `.mono` (tabular numbers), plus restyled `.btn-duo`,
  `.btn-duo-red`, `.btn-duo-quiet`, `.tile-duo` (`data-state="picked|right|wrong"`).
- **Components:** `ui.tsx` Button/ButtonLink variants
  `primary | ink | secondary | ghost | danger | paper | duo | accent`, plus Card, Chip, Badge,
  ProgressBar, Meter, Ring, Input, Textarea, RowLink, IconTile, Pill, GoArrow.
  `NotebookArt.tsx` keeps `Art`, `artFor()` and `<ArtImage art className>`, which now render inline SVG.
- Fonts: `next/font/google` Geist (`--font-geist-sans`) and Geist_Mono (`--font-geist-mono`).

## 6. Open work (pick up here)

1. **home-progress fix.** In `src/app/nudge/page.tsx:63`, change
   `` {app ? `Before ${app}` : "Focus check"} `` to output exactly `Before {app}…` (with the
   ellipsis character `…`). Test: `e2e/studyset.spec.ts:60`.
2. **practice-tutor fix.** In `src/components/practice/LessonQuestion.tsx:179`, the
   `fixed inset-x-0 bottom-0 z-30` action dock covers the lower answer tiles on `/review`.
   Make sure tiles can never sit under it: use enough bottom padding on the scroll container
   and/or `scroll-mb-*` at least as tall as the dock on each tile, or make the dock sticky
   in normal flow. Apply the same check to `ReviewSession` and session pages that use a
   similar dock. Test: `e2e/notes.spec.ts:141`.
3. **code-verifier:** full suite (tsc → lint → vitest → build → Playwright). The target is
   32/32 with 0 lint errors.
4. **visual-verifier:** never ran. Screenshot all major screens in dark and light at
   1440×900 and 390×844 (the list is in `.claude/agents/visual-verifier.md`). Route any
   polish issues to the owning authors and repeat until the screens reach the quality bar
   set in §4.
5. Report to the user. Commit and push progress to `wip/flagship-ui-overhaul`. Ask before
   merging into `main` (`origin` = github.com/bachjae/projects).

## 7. Ownership map (no file has two owners)

| Owner | Files (under `linkly/app/src/`) |
|---|---|
| foundation | `app/globals.css`, `app/layout.tsx`, `app/manifest.ts`, `components/ui.tsx`, `components/NotebookArt.tsx`, `components/Modal.tsx`, `components/Toast.tsx`, `components/ThemePicker.tsx` |
| shell-cmd | `components/AppShell.tsx`, `components/CommandPalette.tsx`, `app/onboarding/page.tsx`, `app/login/page.tsx`, `app/settings/page.tsx`, `components/GeminiKeyCard.tsx`, `components/LocalAiCard.tsx`, `components/ReadVoicePicker.tsx`, `components/SpeechModelPicker.tsx`, `components/AiModeNote.tsx`, `app/not-found.tsx`, `app/privacy/page.tsx`, `app/terms/page.tsx`, `app/unsubscribe/page.tsx` |
| landing | `app/page.tsx`, `components/landing/*` |
| home-progress | `app/home/page.tsx`, `components/TodayCard.tsx`, `app/study/page.tsx`, `components/Badges.tsx`, `components/PopQuiz.tsx`, `app/nudge/page.tsx`, `app/s/[id]/View.tsx` |
| notebooks-notes | `components/NotebookHeader.tsx`, `components/NotebookTabs.tsx`, `components/StudyPanel.tsx`, `components/ShareDialog.tsx`, `components/notes/GuideView.tsx`, `app/nb/[id]/View.tsx`, `app/nb/[id]/diagrams/View.tsx`, `app/nb/[id]/map/[mapId]/View.tsx`, `app/nb/[id]/learn/[mapId]/View.tsx`, `components/learn/DiagramView.tsx`, `components/map/ConceptMapCanvas.tsx`, `components/map/Dialogs.tsx`, `components/map/MapWorkspace.tsx`, `app/new/page.tsx` |
| practice-tutor | `app/review/page.tsx`, `app/session/page.tsx`, `app/feed/page.tsx`, `app/play/page.tsx`, `app/nb/[id]/study/View.tsx`, `app/talk/page.tsx`, `app/nb/[id]/ask/View.tsx`, `components/ask/SaveToMap.tsx`, `components/MicButton.tsx`, `components/practice/LessonQuestion.tsx`, `components/practice/QuickQuestion.tsx`, `components/study/*`, `components/feed/FeedCards.tsx`, `components/feed/Swipeable.tsx` |
| (unowned, untouched) | `components/art/*`, `Enricher`, `PushSync`, `ScrollGuard`, `AndroidGuard`, `AppStart`, `lib/*`, `api/*` |

## 8. E2E contracts that must keep passing (summary)

- `/`: `if (APP_BUILD) return <AppStart/>`, an h1 "Study from your own notes.", a visible
  `<figure>`, and a link "Start with your notes" → onboarding/home.
- `/onboarding`: labels "Birth month" and "Birth year", button "Continue", the text "for adults
  during the beta", h1 "What are you studying?", no "Try a sample", and a "Make my notes" button
  that is disabled when empty.
- `/home`: `data-testid="today"` contains `/\d+ to practise/`, `question-widget`, the
  empty-state link "Add notes", and notebook links that contain the title.
- Notebook: `nav[aria-label="Notebook"]` with links Notes / Practice / Diagrams / Talk, and
  `data-testid="pending"`. Diagrams: `data-view`, `[data-node]`, `[data-detail]`,
  `button[data-tile] svg`, `[data-pin]`, `[data-quiz-target]`, tabs Diagram / Picture, buttons
  Play / Next / Test me / Stop test / Draw it for me, combobox `/^Draw /`.
- Practice: `aria-label="Progress"` and "Your answer", buttons Check / Continue / I don't know,
  `[data-verdict]`, "The answer", "Comes back…", `review-done`, `lesson-done`, feed
  "Show the answer" / "Answer shown" with swipe and arrow keys.
- Settings: radios "Dark" and "Browser's built-in" (`aria-checked`); `html[data-theme="dark"]`
  persists after reload.
- Nudge: "Before TikTok…" (currently failing, see §6).

## 9. How to continue in Claude Code

1. Get the code and dependencies:

```
git clone https://github.com/bachjae/projects.git
cd projects
git checkout wip/flagship-ui-overhaul
cd linkly/app && npm install && npx playwright install chromium && cd ../..
```

   Then run `claude` from the **repo root**, so `CLAUDE.md`, `.claude/skills` and
   `.claude/agents` are picked up. (In Claude Code on the web, choose this repo and branch.)
2. Paste this first prompt:

```
Read HANDOFF/CLAUDE_HANDOFF.md and HANDOFF/BOARD.md, then use the "swarm" skill
(.claude/skills/swarm/SKILL.md) to continue the Linkly UI overhaul as coordinator.
Next steps, in order:
1) In parallel, launch two ui-author subagents: "home-progress" for the nudge ellipsis fix
   and "practice-tutor" for the LessonQuestion bottom-dock fix (see §6 and BOARD #20).
2) When both have appended [done], launch the code-verifier subagent. Route any failures
   back to the owning author.
3) When the code-verifier reports green, launch the visual-verifier subagent. Route its
   polish findings to the owners from the ownership map, then re-verify.
4) Commit progress to the wip/flagship-ui-overhaul branch, and report to me with the best
   screenshots. Ask me before merging into main.
```

3. If usage limits are tight, you can make the two one-line fixes directly in the main
   session instead of spawning authors. Keep the verifiers as subagents so their large
   test output doesn't fill the main context.
