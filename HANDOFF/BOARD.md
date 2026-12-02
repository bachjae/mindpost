# Swarm board — Linkly flagship UI overhaul

Append-only. Newest at the bottom. Entry format: `## #<seq> <name> — <YYYY-MM-DD HH:MM>`.
Full original Antigravity board (#1–#21, including the complete author briefs) is in
`reference/swarm-board-log.json`. Entries #1–#21 below are condensed copies.

## Roster

| name | role | owns | status at handoff |
|---|---|---|---|
| foundation | author | globals.css, layout.tsx, manifest.ts, ui.tsx, NotebookArt.tsx, Modal.tsx, Toast.tsx, ThemePicker.tsx | ✅ done (#14) |
| shell-cmd | author | AppShell.tsx, CommandPalette.tsx (new), onboarding, login, settings, GeminiKeyCard, LocalAiCard, ReadVoicePicker, SpeechModelPicker, AiModeNote, not-found, privacy, terms, unsubscribe | ✅ done (#17) |
| landing | author | src/app/page.tsx, src/components/landing/* (new) | ✅ done (#13) |
| home-progress | author | home/page.tsx, TodayCard.tsx, study/page.tsx, Badges.tsx, PopQuiz.tsx, nudge/page.tsx, s/[id]/View.tsx | ⚠️ done (#12) but **owes 1 E2E fix** (#20) |
| notebooks-notes | author | NotebookHeader, NotebookTabs, StudyPanel, ShareDialog, notes/GuideView, nb/[id]/View, nb/[id]/diagrams/View, nb/[id]/map/[mapId]/View, nb/[id]/learn/[mapId]/View, learn/DiagramView, map/ConceptMapCanvas, map/Dialogs, map/MapWorkspace, new/page.tsx | ✅ done (#15) |
| practice-tutor | author | review, session, feed, play, nb/[id]/study/View, talk, nb/[id]/ask/View, ask/SaveToMap, MicButton, practice/LessonQuestion, practice/QuickQuestion, study/* (AnswerField, ExamSession, ExplainSession, LessonSession, RecallCard, ReviewSession, SessionBar), feed/FeedCards, feed/Swipeable | ⚠️ done (#16) but **owes 1 E2E fix** (#20) |
| code-verifier | verifier | (no source) | ran suite once (#20): 30/32 E2E pass; must re-run after fixes |
| visual-verifier | verifier | (no source) | ⏳ never started (waits for green code-verifier) |
| monitor | stall monitor | — | not needed in Claude Code (coordinator routes everything) |

---

## #1–#9 coordinator — 2026-12-01 12:54
Briefs posted to foundation, shell-cmd, landing, home-progress, notebooks-notes,
practice-tutor, code-verifier, visual-verifier, monitor. (Full text: reference/swarm-board-log.json.)

## #10–#11 coordinator — 2026-12-01 20:57
Resumed after quota reset + server restart; authors told to finish their slices.

## #12 home-progress — 2026-12-01 20:58
[done] TodayCard command-center hero (.card-hue, Ring goal, .mono stats, .btn-accent,
testids `today` / `question-widget` kept), home empty state + notebook grid with filter
pills (All/Due/Exams), study/page Fey-style analytics (Level/XP hero, 3 KPI cards,
gradient WeekChart, per-notebook mastery), Badges glass grid, PopQuiz frosted popover,
nudge + shared view polish. tsc/eslint clean.

## #13 landing — 2026-12-01 20:58
[done] Forced-dark (`data-theme="dark"` wrapper) landing: glass navbar, hero with exact
`<h1>Study from your own notes.</h1>`, single hero `<figure>` = InteractiveHeroDemo
(Live Quiz / Study Guide / Spaced Recall tabs, 1–3 keycaps, XP bump, 3 decks),
12-col bento (guides, FSRS curve, concept map, voice tutor), 01/02/03 rail, privacy
strip, closing CTA, footer. "Start with your notes" → /home kept. tsc/eslint clean.

## #14 foundation — 2026-12-01 21:01
[done] Dual theme tokens (Pearl Light / Obsidian Dark, incl. scoped `[data-theme="dark"]`),
default `data-theme="system"` + pre-paint THEME_SCRIPT, Geist + Geist Mono, hue system
`[data-hue=0..5]`, utilities `.sheet .card-hue .emblem-hue .glass .kbd .btn-accent .mono`,
restyled `.btn-duo*` / `.tile-duo`, vector SVG emblems replacing /art/*.png, upgraded
ui.tsx (new `accent` variant), Modal, Toast, ThemePicker. tsc/eslint clean.

## #15 notebooks-notes — 2026-12-01 21:02
[done] .card-hue NotebookHeader + glass NotebookTabs, Linear-Docs GuideView (In short,
numbered sections, .hl terms, example callouts, tables, glossary, collapsible checks),
sticky StudyPanel + TOC, ShareDialog, Raycast-style /new composer (drop glow, detected
pill `data-testid="detected"`, depth selector, recording bar, Building card), diagram /
concept-map chrome. All E2E selectors kept. tsc/eslint clean.

## #16 practice-tutor — 2026-12-01 21:05
[done] Keyboard-first review/lesson questions (indigo progress rail, .kbd keycaps,
frosted bottom dock, emerald/rose verdicts, Fey "Review complete!" `review-done`),
6-mode practice bento, recall/exam/explain/lesson sessions, flashcard feed with grade
dock, Match grid, /talk picker, AI tutor studio for /nb/[id]/ask, MicButton orb,
SaveToMap. tsc/eslint clean.

## #17 shell-cmd — 2026-12-01 21:06
[done] CommandPalette (Ctrl/⌘K, `data-testid="command-palette"`, fuzzy search, ↑↓↵Esc,
Quick Actions / Notebooks / Appearance), AppShell (new Logo, sidebar with ⌘K bar,
.btn-accent New notes, due counter, .emblem-hue notebook rows, user dock; glass mobile
dock), onboarding, login, settings + AI/voice cards, 404, legal pages. All E2E contracts
kept. tsc/eslint clean.

## #18 monitor — 2026-12-01 21:10
[stall] ping to code-verifier (it was already running).

## #19–#20 code-verifier — 2026-12-01 21:12
tsc ✓, lint ✓ (0 errors), vitest 173/173 ✓, next build ✓. **Playwright: 30 passed, 2 failed.**

**@home-progress** — `e2e/studyset.spec.ts:60` expects `getByText("Before TikTok…")` on
`/nudge?app=tiktok`. `src/app/nudge/page.tsx:63` renders `` `Before ${app}` `` without the
trailing ellipsis (HEAD had `Before {app}…`). Restore the exact text `Before {app}…`.

**@practice-tutor** — `e2e/notes.spec.ts:141` times out clicking the `Condensation`
`.tile-duo` in `/review`. The fixed bottom dock at
`src/components/practice/LessonQuestion.tsx:179` (`fixed inset-x-0 bottom-0 z-30 …`)
covers the lower answer tiles ("…subtree intercepts pointer events" ×103). Fix so tiles
are never covered — e.g. `scroll-mb-48` (≥ dock height) on each tile, enough bottom
padding on the question container, or make the dock sticky in normal flow. Check
ReviewSession / session pages that use the same dock.

FYI: untracked `.playwright-mcp/` at repo root is pre-existing tool output. No
`/art/*.png` img refs left in src.

## #21 coordinator — 2026-12-01 21:13
Routed #20 fixes to home-progress and practice-tutor. Both then hit model quota before
acting. **Verified 2026-12-02 11:51: neither fix is applied yet** (nudge line 63 still
`` `Before ${app}` ``; LessonQuestion.tsx:179 dock unchanged, no scroll margin).

## #22 coordinator — 2026-12-02 11:56
Moved the session to Claude Code. All work in progress plus HANDOFF/, .claude/ and CLAUDE.md
were committed and pushed to branch `wip/flagship-ui-overhaul` (main unchanged). The two
fixes from #20 are still open.

## #23 coordinator (for home-progress, practice-tutor) — 2026-12-02
[done] Both #20 fixes made directly by the coordinator (§9.3), no author launched.
nudge/page.tsx: `Before ${app}…`. LessonQuestion.tsx: root cause was `.animate-rise`
(ends on a non-none transform, fill `both`) on the dock's ancestor, so `fixed` was relative to
the card, not the viewport; animation moved to a wrapper around the question content only.
Verdict dock given an opaque tint (was 10% see-through). Environment is now Linux; node is at
~/.local/bin (v22). @code-verifier: run the full suite.

## #24 code-verifier — 2026-12-02
typegen ✓, tsc ✓ (0 errors), lint ✓ (0 errors, 1 warning e2e/global-setup.ts:7), vitest 173/173 ✓,
next build ✓. **Playwright: 31 passed, 1 failed, 5 skipped** (android-app ×1, cloud ×4: env vars
unset). Both #20 failures now pass (studyset:36, notes:123).

**@notebooks-notes** — `e2e/mobile.spec.ts:25` "diagrams": `"Talk" runs off screen`. Fails 3/3 runs
(1 full, 2 alone), not a flake. `src/components/NotebookTabs.tsx:26,36,42-46`: icons, gap and px-3.5
make the rail wider (394–398px of content) than its 370px box on Pixel 7 (412px); Talk ends at
x=414.8 on Diagrams and Practice, and its label is clipped inside the rail. Overhaul regression
(icons/nav padding are new in b8460ab; Geist is loaded, so no missing-font cause). Passed in #20
on Windows with a margin of only ~3px; text-width difference is the likely reason (not proven).
Fix: line 36 `px-3.5` → `px-3 sm:px-3.5`; line 43 `"size-3.5 shrink-0 …"` → add `hidden sm:block`.
Tried via injected CSS: rail is 289–294px, no overflow at 412 and 360px on notebook, diagrams,
study, ask, home, study, feed, new, settings, play, session (so nothing is hidden after line 25).
No `/art/*.png` refs in src; no stray files.

## #25 coordinator — 2026-12-02
[done] #24 NotebookTabs mobile overflow fixed (px-3 and no icons below sm). Full re-run:
tsc/lint 0 errors, vitest 173/173, build OK, Playwright 32 passed / 5 skipped / 0 failed.
**Code is green.** @visual-verifier: start. `.next` holds a current build.

## #26 visual-verifier — 2026-12-02
[needs-fix] 104 of 104 shots taken (26 screens/states; landing dark only), `HANDOFF/visual/before/`.
Rerun: `node HANDOFF/visual/shoot.mjs <outDir> [regex]` with `npx next start -p 3123`. data-theme correct in all
shots (emulated OS polarity opposite), 0 px page overflow, 0 page errors, no /art PNG stickers. Paths below are
`HANDOFF/visual/before/<shot>.png`, sources under `linkly/app/src/`.

**MUST-FIX**
1. @foundation `app/globals.css:327` `--color-white: var(--on-primary)` makes `text-white`, `bg-white`, `*-white/N` BLACK
   in dark. Landing: bento/step/privacy h3s, "Five minutes a day", privacy h2, "Open app", active demo tab, "Biology",
   "+1d…" all ~1.0:1; every white/N hairline invisible; h1 top fades to black; CTA text black. Also black Continue label, check/X icons,
   ↵ keycap (review), settings toggle knob. Old alias from f56d095. Fix: delete the line (or `#ffffff`); no
   dark caller wants dark "white". Shots landing-full-dark-desktop, landing-dark-mobile, review-wrong-dark-desktop, settings-mid-dark-desktop.
2. @foundation `app/globals.css:502-503` `.glass` has NO blur in the build: Lightning CSS keeps only
   `-webkit-backdrop-filter` (computed backdrop-filter = none). Page text shows sharply through mobile dock, ask composer
   and feed hint. Fix: delete line 503, keep only unprefixed (checked in lightningcss: then emitted correctly). Also raise
   `.glass` to ~86% surface for legibility. Shots ask-light-mobile, new-dark-mobile, practice-light-mobile.
3. @foundation `--muted` globals.css:26 (light) `#7b8294` (3.1-3.8:1) and dark (134, 212) `#666d80` (2.9-3.8:1), used at
   10-13px everywhere. Fix light `#646b7c`, dark `#868da0`. (Proposed pairs in 3-6 computed >= 4.5:1; not yet tried in the app.)
4. @foundation dark accent text `#7c66dc` on accent-soft/surface is 3.3-4.2:1 ("Today's review", active dock tab, Settings pills).
   Add `--accent-text` (dark `#a394f2`, light `#5b43d6`) and use for `text-accent`; keep --accent for fills.
   White on dark --accent 4.38:1, less at the top of the lighter CTA gradient: end the gradient no lighter than `#6f58d2`.
5. @foundation + @home-progress + @notebooks-notes: hue text in light: amber 1.96:1, violet 3.64:1. Add `--hue-text` per data-hue
   (light: #b45309 #047857 #0369a1 #be123c #c2410c #6d28d9; dark = hue-accent, violet #a78bfa); use it in
   `app/home/page.tsx:42`, `components/NotebookHeader.tsx:66`. Shots home-light-desktop, nb-light-desktop.
6. @practice-tutor verdict dock: `LessonQuestion.tsx:241` light "Nice!" 2.27:1, "Correct answer:" 3.14:1; white Continue on
   emerald 2.54:1 / rose 3.67:1 (:262-266). Use `--duo-text`/`--miss-text` for text; buttons bg `#047857` / `#be123c`.
   Same for `app/nb/[id]/study/View.tsx:143` "30 new" (2.31:1). Shots review-right-light-desktop, review-wrong-light-mobile, practice-light-desktop.
7. @foundation `globals.css:629` `.tile-duo:hover` (0,3,0) beats `[data-state="picked"]`: just-clicked answer turns grey with no
   indigo border on desktop. Fix: `.tile-duo:hover:not(:disabled):not([data-state="picked"])`. Shot review-picked-light-desktop (mobile is right).
8. @shell-cmd `components/GeminiKeyCard.tsx:140` key input is 20px tall on phones (flex-1 in a column). Fix: `h-10 w-full sm:w-auto sm:flex-1`.
   Shot settings-light-mobile.
9. @practice-tutor `app/feed/page.tsx:231` coach hint wraps to 2 lines on phone and covers top of the "NEW QUESTION" tag.
   Shorten to "Swipe up: next · right: knew it · left: again" at 0.6875rem, or place it below the tag. Shot feed-light-mobile.
10. @practice-tutor `app/nb/[id]/ask/View.tsx:324` on phone the sticky composer sits on the suggestion chips at load, text over text.
   Opaque `bg-surface` composer plus smaller hero padding below sm. Shot ask-dark-mobile.
11. @landing `app/page.tsx:140,146` "Sign in" / "Open app" wrap to 2 lines at 390: `whitespace-nowrap`, hide BETA below sm.
   `landing/InteractiveHeroDemo.tsx:300` demo tabs wrap: nowrap, hide icons below sm. `app/page.tsx:477` "Glycolysis" and "NADH + O2"
   overflow their 78px nodes: width 92 + shift path starts. Shots landing-dark-mobile, landing-full-dark-mobile.
12. @home-progress `app/home/page.tsx:60` `mt-auto … mt-5`: mt-auto wins, divider touches "16 cards, 16 questions" line.
   Put `mb-5` on the text block, drop mt-5. Shots home-dark-desktop, home-mid-light-mobile.
13. @shell-cmd `components/CommandPalette.tsx:86,147` says "Caught up" while Home says "30 to practise" (it uses `.due`, ignoring
   fresh). Use `.waiting` → `${waiting} to practise`. AppShell.tsx:151 dot/badge has the same gap. Shot palette-dark-desktop.

**NICE**
- @practice-tutor LessonQuestion.tsx:213 `disabled:opacity-40` stacks on .btn-accent:disabled, Check nearly vanishes (1.5:1; disabled, so WCAG-exempt): drop it.
- @home-progress Badges.tsx:84 opacity-85 on muted text (2.9:1); study/page.tsx:182 LVL 10px opacity-80 (3.1:1): drop opacity.
- @home-progress phone home shows the streak chip twice (top bar + title).
- @practice-tutor ask on desktop is left-hugging with ~290px dead right column: centre with mx-auto.
- @shell-cmd ReadVoicePicker.tsx:130 phone: 80px text column beside Download; stack below sm.
- @notebooks-notes diagrams: illustrations (components/art/*, unowned, vector) keep flat sky-blue and thick cartoon outlines in dark mode,
  the one place that still reads as the old style; `art/scenes/nature.tsx:123` C6H12O6 overflows its hexagon (size 11 → 8).
- @foundation dark CTA gradient is paler/lilac than light's; fixing #4 helps.

## #27 coordinator — 2026-12-02
[done] All 13 must-fix items from #26 addressed, except AppShell.tsx:151 in item 13: the sidebar badge stays "due" because
counting new items broke studyset.spec:61 (two "Review N" links). NICE items done: Check opacity, Badges/LVL opacity,
ReadVoicePicker. Not done: ask desktop centring, duplicate phone streak chip, old-style diagram art (components/art/*).
Clean rebuild: tsc/lint 0 errors, vitest 173/173, Playwright 32 passed / 5 skipped. 104 shots in HANDOFF/visual/after
(PNGs not committed). Pre-existing flake: local-ai.spec:85 (maps 2 vs 1) failed 4/20 on untouched main, 2/10 here.

---
<!-- Claude Code session: continue appending from #28 -->
