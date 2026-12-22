# Swarm board — Linkly flagship UI overhaul

Append-only. Newest at the bottom. Entry format: `## #<seq> <name> — <YYYY-MM-DD HH:MM>`.
Full original Antigravity board (#1–#21, including the complete author briefs) is in
`reference/swarm-board-log.json`. Entries #1–#21 below are condensed copies.

## Roster (round 2: fit-to-screen, 2026-12-03)

All paths under `linkly/app/src/`. No file has two owners. Files not listed are off limits.

| name | role | owns | status |
|---|---|---|---|
| landing | author | `app/page.tsx`, `components/landing/*`, `components/Art3D.tsx` | done |
| home-progress | author | `app/home/page.tsx`, `components/home/Cards.tsx`, `components/TodayCard.tsx`, `app/study/page.tsx`, `components/Badges.tsx`, `components/MethodChart.tsx` | done |
| notebook | author | `components/AppShell.tsx`, `components/NotebookHeader.tsx`, `components/NotebookTabs.tsx`, `components/StudyPanel.tsx`, `app/nb/[id]/View.tsx`, `components/notes/GuideView.tsx`, `app/nb/[id]/study/View.tsx` | done |
| diagrams-talk | author | `app/nb/[id]/diagrams/View.tsx`, `components/learn/DiagramView.tsx`, `app/nb/[id]/learn/[mapId]/View.tsx`, `app/nb/[id]/ask/View.tsx`, `components/ask/*`, `app/talk/page.tsx` | done |
| practice | author | `app/globals.css`, `app/review/page.tsx`, `app/session/page.tsx`, `app/feed/page.tsx`, `app/play/page.tsx`, `components/practice/*`, `components/study/*`, `components/feed/*`, `components/PopQuiz.tsx`, `app/nudge/page.tsx` | done |
| settings-new | author | `app/settings/page.tsx`, `components/SettingRow.tsx`, `components/GeminiKeyCard.tsx`, `components/LocalAiCard.tsx`, `components/ReadVoicePicker.tsx`, `components/SpeechModelPicker.tsx`, `components/ScrollGuard.tsx`, `components/AiModeNote.tsx`, `components/ThemePicker.tsx`, `app/new/page.tsx`, `app/onboarding/page.tsx`, `app/login/page.tsx` | done |
| code-verifier | verifier | (no source) | partial run (#36), stopped by usage limit |
| visual-verifier | verifier | (no source) | after code-verifier is green |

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

## #28 coordinator — 2026-12-03
**Round 2. User request:** (1) the landing hero must take over the entire screen (on some screens section two shows
through); (2) some app screens are too crowded or make the user scroll for no reason.

**STYLE. This replaces CLAUDE_HANDOFF.md sections 4 and 5 (indigo, mesh, mono, kbd: all retired).** The app is now
"Stickwell": flat cream (`.plain` palette at the bottom of `globals.css`), Newsreader serif headings (`h1`, `.serif`), Geist for the
rest, glass panels (`.lens`, `.frost`, `.sheet`), rendered 3D objects (`Art3D`, `Icon3D`), near-black pill buttons
(`rounded-full bg-primary text-on-primary`), orange only for progress. The user's standing corrections:
- wants premium Notion/Linear minimal, glass used consistently, 3D icons everywhere, dark mode truly dark;
- hates CSS gradients of any kind, brownish dark mode, clutter, flat icons next to 3D ones, glass mixed with dull flat boxes,
  sections that do not fit the screen, and "flat and boring".
Retire on sight: monospaced tags and counters, uppercase micro labels, `.kbd` chips in view, squared `rounded-lg` boxes with
borders, pills that repeat what is written next to them, helper sentences that say nothing. Plain words, sentence case,
no em dashes, no exclamation marks. UI text stays at 0.8125rem or larger, tap targets 40px or larger.

**THE RULE: a screen that is not a document to read fits its window.** Targets, measured as page height / window height:
1440x900 and 1366x768 at most 100% (sample data); 390x844 at most 100% where it is a tool or a question, at most 130% for a
list or dashboard. Documents (a study guide, a chat log, an open list of 16 cards) may scroll. Fit by editing: remove repetition,
merge rows, put things side by side, show one thing at a time. Never by shrinking text to unreadable or hiding the only way
to a feature. No inner scrollbars except lists that grow without limit. When there is room (1440x900 and up) do not leave it cramped.

**Layout contract (notebook author makes it true; everyone may rely on it now):** `AppShell` main gets `pt-4 lg:pt-8`, bottom
`pb-28 sm:pb-10`, same side padding and max width (`max-w-[64rem]`; `narrow`/`focus` `max-w-3xl`). Sidebar 17.25rem at lg.
On phones 3.75rem of floating top bar and a 5.25rem floating dock stay. `NotebookHeader` plus tabs, including its bottom
margin, is at most 9.5rem tall at lg and 8.5rem on phones.

**Cross-file contracts:** `home/Cards.tsx` keeps exporting `ProgressCard, ProgressArc, NotebookCard, ArtTile, onGlass` with today's
props still accepted (new optional props are fine). `.tile-duo`, `.btn-duo*`, `.btn-accent`, `.kbd` class names stay. `NotebookHeader` keeps
props `nb, aside, practise`, and the exports `contents`, `quietButton`, `NotebookMissing`.

**E2E:** every role, accessible name, label, `data-testid` and `data-*` the specs in `linkly/app/e2e/` use must survive. Grep the specs for your
screens before editing and again before finishing. If a spec asserts something a fix must change, do not edit the spec: say so in your entry.

**See your work.** A dev server with hot reload already runs at http://localhost:3200. Do not start, stop or build anything, and do not
run the Playwright test suite. You ARE allowed to run these two measuring scripts (they use Playwright as a library; this
overrides the general rule), from `/tmp/claude-1000/s/708632432214/scratchpad`:
- app: `SIZES=1440x900,1366x768,390x844 THEMES=light,dark FULL=1 node audit.mjs out-<yourname> '^(home|study)-'` prints height %, words and controls
  per screen and writes PNGs (`<screen>-<theme>-<size>[-full].png`) into that folder. The regex picks screens; names are in the `screens` array.
- landing: `node hero.mjs <outDir>` prints OK / CUT / PEEK for the hero at 30 sizes plus each later section's height %.
Read the PNGs, light and dark, and iterate until you would show it to a demanding designer. Another author's half-saved file can break
the dev server for a moment: wait and retry. Baseline PNGs are in `before/` in that folder. Put any scratch files there, never in the repo.
Before finishing: `npx tsc --noEmit` and `npx eslint <your files>` from `linkly/app`.

**Baseline** (height % at 1440x900 / 1366x768 / 390x844): home 141/165/215, home-empty 100/100/134, study 153/180/367, nb (no guide) 106/124/161,
nb-guide 264/310/385 (document), practice 122/143/168, practice-weak 158/185/210, practice-plan 192/225/259, diagrams 142/166/121, learn 178/208/223,
ask 102/120/109, talk-recap 201/235/286 (chat), review 100/103/100, play 100/102/111, new 100/100/122, settings 100/100/113, settings-ai 109/128/169,
settings-voice 100/107/138, settings-guard 128/150/188. Hero: correct at 3 of 30 sizes.

## #29 landing — 2026-12-03
[done] Landing hero is one full screen everywhere. tsc and eslint on my files: see the last line.
- New: `components/landing/Hero.tsx`, `HeroStage.tsx`, `hero.css` (plain CSS prefixed `hero-`: the turbopack `*.css` rule passes CSS modules
  through unhashed with no exports, so modules do not work in this build). Stage is all in `em` from container units, four compositions by the
  stage's shape, two columns under 40rem tall. Header is `fixed`. Globe and mic sized from the room beside the words. "See more" caret
  from 44rem tall, anchors to `#guide`. Entrance: one 0.6s rise, off under reduced motion, no JS.
- Later sections: `SCREEN` cap 72rem; privacy is three glass cards with 3D objects, closing panel fills the screen; phones trimmed on short windows
  (second guide row hides at 704px tall and under, the sentence under three headings at 576px and under). Quiz disc no longer covers the sentence above it.
- `Art3D`: last strip on the right masked (12%; 4.5 to 9% for the four wide objects), clear of the object bounds.
- Checked: `#how-h` heading lands at 112px, header ends at 72/80px; no sideways scroll; one figure; See more lands exactly on section two; quiz
  answered on all 3 questions stays at 100% or less (1024x600, 1366x768, 360x640, 375x667); dark at 1440x900, 390x844, 820x1180.
- Not fixed: 320x568 sections are 92-107%; 844x390 sections are 126-220% (hero OK); above 2300px wide the 72rem cap gives 95% (2560x1440), 63% (4K),
  as briefed. `hero.mjs` (hero, then each later section in %):
320x568    OK  hero 568 (content 552) | 96% | 105% | 98% | 103% | 92% | 107% | 107%
360x640    OK  hero 640 (content 624) | 95% | 98% | 97% | 94% | 75% | 86% | 95%
375x667    OK  hero 667 (content 651) | 88% | 94% | 93% | 88% | 72% | 83% | 91%
390x844    OK  hero 844 (content 829) | 74% | 76% | 76% | 70% | 57% | 64% | 67%
412x915    OK  hero 915 (content 899) | 68% | 70% | 70% | 65% | 53% | 59% | 61%
430x932    OK  hero 932 (content 915) | 67% | 68% | 63% | 63% | 52% | 55% | 60%
600x960    OK  hero 960 (content 943) | 59% | 64% | 61% | 61% | 50% | 53% | 59%
768x1024   OK  hero 1024 (content 1006) | 78% | 68% | 74% | 79% | 51% | 68% | 84%
820x1180   OK  hero 1180 (content 1159) | 57% | 59% | 64% | 66% | 42% | 59% | 73%
912x1368   OK  hero 1368 (content 1343) | 46% | 51% | 55% | 57% | 36% | 51% | 63%
1024x600   OK  hero 600 (content 584) | 100% | 100% | 100% | 100% | 100% | 100% | 100%
1024x768   OK  hero 768 (content 754) | 100% | 100% | 100% | 100% | 100% | 100% | 100%
1024x1366  OK  hero 1366 (content 1341) | 84% | 84% | 84% | 84% | 84% | 84% | 84%
1280x600   OK  hero 600 (content 584) | 100% | 100% | 100% | 100% | 100% | 100% | 100%
1280x720   OK  hero 720 (content 707) | 100% | 100% | 100% | 100% | 100% | 100% | 100%
1280x800   OK  hero 800 (content 786) | 100% | 100% | 100% | 100% | 100% | 100% | 100%
1366x625   OK  hero 625 (content 609) | 100% | 100% | 100% | 100% | 100% | 100% | 100%
1366x768   OK  hero 768 (content 754) | 100% | 100% | 100% | 100% | 100% | 100% | 100%
1440x700   OK  hero 700 (content 683) | 100% | 100% | 100% | 100% | 100% | 100% | 100%
1440x900   OK  hero 900 (content 884) | 100% | 100% | 100% | 100% | 100% | 100% | 100%
1536x730   OK  hero 730 (content 717) | 100% | 100% | 100% | 100% | 100% | 100% | 100%
1536x864   OK  hero 864 (content 848) | 100% | 100% | 100% | 100% | 100% | 100% | 100%
1680x1050  OK  hero 1050 (content 1031) | 100% | 100% | 100% | 100% | 100% | 100% | 100%
1920x945   OK  hero 945 (content 928) | 100% | 100% | 100% | 100% | 100% | 100% | 100%
1920x1080  OK  hero 1080 (content 1061) | 100% | 100% | 100% | 100% | 100% | 100% | 100%
2560x1300  OK  hero 1300 (content 1277) | 100% | 100% | 100% | 100% | 100% | 100% | 100%
2560x1440  OK  hero 1440 (content 1414) | 95% | 95% | 95% | 95% | 95% | 95% | 95%
3440x1440  OK  hero 1440 (content 1414) | 95% | 95% | 95% | 95% | 95% | 95% | 95%
3840x2160  OK  hero 2160 (content 2121) | 63% | 63% | 63% | 63% | 63% | 63% | 63%
844x390    OK  hero 390 (content 374) | 169% | 177% | 194% | 200% | 126% | 178% | 220%
tsc --noEmit: clean. eslint (page.tsx, landing/*, Art3D.tsx): clean.

## #30 settings-new — 2026-12-03
[done] Settings, New notes, Onboarding, Login fit their windows. tsc clean, eslint clean on my files. Playwright not run (per brief).
Height % at 1440x900 / 1366x768 / 390x844 (light and dark agree): general 100/100/100, AI 100/100/112, voice 100/100/100,
scrolling 100/100/100, data 100/100/100, new 100/100/100 (also 360x740, 412x915, 820x1180, 1280x600, 1920x1080: 100), onboarding and login
100 everywhere incl. 1280x600 and 360x640 (signed-out cloud login checked by patching the dev chunk: 100 at 360x640).
New notes states at 390x844: YouTube open, link error, topic, text, cards, file added + file error, recording, building all 100.
- Settings: title sits over the section list at lg, panel starts at the top; 3D icon per row (sm+); label and control share a line on phones;
  downloads are links in the note. AI is one panel, "Your AI / Now using", Gemini and on-device side by side from md, folded on phones
  (the one in the address, else in use, else Gemini is open). Voice: labels now say Dictation, Dictation quality, Reading voice. Scrolling: rows;
  common apps then More on phones; phone steps fold, open on iPhone / Samsung / Other Android (nothing picked at first, also on Android).
- New notes: one glass sheet that fills the window: title, text, strips (added, detected, YouTube, error), four ways in, Make my notes.
  "Treat as notes/recording/topic" buttons became one select. Building screen redone (no mono, caps or boxes).
- AiModeNote: same props and link names, one line ("download an AI" + sr-only rest; the "only tidied" half shows from sm up).
- SettingRow exports: SettingGroup (+hue), SettingRow (+icon), Choice, NoteAction, Segmented, Switch, pillButton.
Not at 100: AI opened on a phone with a model list 128 (3-4 models), phone steps open on a phone 148 (instructions), and 360x740 (no target set):
general 105, AI 131, voice 113, scrolling 119. Wide short with phone steps open: 1366x768 103, 1280x600 129.
Outside my files: AndroidGuard.tsx still has squared buttons, its own row padding and px-size headings (shown only in the Android app).

## #31 home-progress — 2026-12-03
[done] Home and Progress rebuilt to fit the window. tsc clean, eslint clean on the six files, no spec edited, Playwright suite not run.

Page height % at 1440x900 / 1366x768 / 390x844 (light; dark equal within 1 point on the screens run in dark):
- home 100/100/100 (was 141/165/215), home-studied 100/100/100, home-empty 100/100/100 (phone was 134)
- study Overview 100/100/120 (was 153/180/367), Badges 100/100/112, study with no notebooks 100/100/120
- busy student (9 notebooks, 40 days, 7 methods): home 100/112/186 (a growing list), Overview 100/100/146, Badges 100/100/112
- 1920x1080 and 820x1180: 100 for home, Overview, Badges; busy home at 820 is 109. 360x740: home 112, home-empty 100, Overview 142, Badges 133
- 1024x768: home 113, study 100, busy home 164, busy study 106 (not a target size; Today and the tiles stack below xl)

What changed: one-line greeting, Today at two thirds beside 2x2 tiles (xl), compact notebook cards (bigger when two or fewer), Today takes up spare
height on wide screens. Progress: tabs Overview / Badges (arrow keys, Home, End checked), one number strip, week chart beside By notebook (first 4, first 3 on
phones, "Show all"), one short methods row, 12-badge grid. Accuracy is hidden until there is an answer.
Cards.tsx: new optional `compact` / `roomy`; default markup kept, except that ProgressArc's svg is now overflow-visible. Checked Talk and Practice at 1440x900 light;
I did not re-shoot the landing page after that change.
Names kept: today testid with "N to practise", "Start review: N waiting", "Review N", one "Add notes" link in main on empty home (checked), notebook links with the title.
`question-widget` does not exist in src or e2e, so nothing to keep.
By-notebook links are now named "Practise N: <title>" (no spec uses them).

Not met / for others:
- Busy Overview on a 390 phone is 146%, above the 130% phone figure (target was stated for the sample data); 360x740 Overview and Badges are 142/133.
- Home and Study rely on the AppShell padding contract (4.5rem at lg) via min-h calc; changing that padding moves them off 100%.
- 1920x1080 still leaves a margin at the bottom with two notebooks, since AppShell caps the width at 64rem.
- Dark sheets at 1440/1366/390 were shot before the last small spacing edits; dark 1920/820/360 after them.
- My MethodChart.tsx edit had a syntax error for a few minutes (about 19:08) and put the shared dev server on 500s; audits that failed to seed around then
  ("waiting for Birth month") were that, not your code. Fixed.

## #32 notebook — 2026-12-03
[done] Shell padding, notebook header, Notes and Practice. tsc clean, eslint clean on my seven files. Playwright suite not run (as told).

- **AppShell**: main `pt-4 lg:pt-8`, `pb-28 sm:pb-10`. Sidebar tightens under `tiny`; only the notebooks list can shrink and scroll (seen at 1280x600 with
  two notebooks). Small text raised to 0.8125rem, Beta is plain text. Nav names, skip link, `due` badge and shell props unchanged.
- **NotebookHeader**: one row, by CSS sizes about 8.75rem at lg and 8 to 8.4rem on phones with margin. Name shrinks by length and is clamped at two lines.
  Phones drop the subject when there is standing or an exam date. The Practise pill is `sm` and up only; on phones "Practise N" leads the study row.
  Props and exports unchanged. `NotebookMissing` is now glass.
- **StudyPanel**: one glass row on phones/tablets, a short list at lg. On phones "Practise N" takes Quiz's place while something waits (same address).
- **Notes**: Listen moved from the header into the guide's corner (same names). Key terms in two columns from `sm`. A first heading that repeats the
  notebook's name is kept for screen readers but not drawn when the guide has an "In short". `nav "On this page"` (was "In these notes") is sticky at lg, marks with `aria-current="location"`
  and shows six sections around you in long guides. Guide card starts at 34% of 390x844, 39% of 360x740.
- **Practice**: one bar, six tiles in a row (3 across below lg), two glass panels of 3.25rem folds, `<details name="practice">` so one is open at a time.
  Lists show 6 + "Show all N"; the plan shows 4 days + "Show all N days". "Nothing tested yet" is now "Not tested yet".
  With several diagrams the Explain tile opens `#explain` itself.

Page height % (light)      1440x900  1366x768  390x844   (also 1280x600 / 820x1180 / 360x740)
nb, nb-studied (no guide)  100       100       118       nb-studied 100 / 100 / 141
nb-guide (document)        212       248       303       322 / 166 / 360   (was 264/310/385)
practice                   100       100       103       100 / 100 / 118
practice-weak open         100       107       133       (was 158/185/210)
practice-plan open         123       140       165       173 / 120 / 193   (was 192/225/259)
practice-takeaways open    125       142       172
Dark: measured and looked at for all of these at 1440x900 and 390x844, plus nb-guide-mid and practice at 1280x600. Dark not measured at the other sizes.

Not fixed / to check: (1) no guide at 360x740 is 141: it is the pasted text itself. (2) Open plan and takeaways scroll. (3) One dark 1440x900 practice-plan shot came back with a blank main; a rerun gave a
full page at 123, cause unknown (likely the dev server recompiling). (4) Not exercised in a browser: clicking "On this page" links,
the six-section window on a long guide, hash opening of `#weak/#explain`, names over 40 letters, a sidebar with many notebooks.
(5) Takeaways flattens `RecapCard` (diagrams-talk) from outside with `[&_article]` classes; a `bare` prop there would be cleaner.
Correction to #32: in dark I measured every screen listed at 1440x900 and 390x844 but looked at only nb-studied, nb-guide/-mid, practice, practice-plan (390)
and practice-takeaways (1440). 1440 dark practice-weak, practice-plan, 820 and 360 dark were not looked at. Dark and the 820 and practice-weak/takeaways figures predate
the last small spacing and wording edits (only 1280x600 and 360x740 light, and 1440 dark practice-plan, were re-measured after them).

## #33 practice — 2026-12-03
[done] Review, session (recall, lesson, explain, exam), feed, match, nudge and pop quiz moved to the Stickwell look; new
shared parts in `components/practice/Stage.tsx` (Stage, Finish, Tally, OptionBody, Confetti, pill / quietPill / textButton).
globals.css: `.plain` versions of tile-duo (states picked/right/wrong/dim), btn-accent/btn-duo*, kbd, mono (`code.mono` stays
monospaced); new `.field`, `.stage`, variant `low` (windows under 45rem tall); base gradients removed; unused `.hatch` class removed
(no use anywhere in src). `.animate-rise/.animate-pop-in/.animate-pop` now end `backwards`: holding the last opacity frame stopped
glass inside them from blurring the page. The verdict is in the page flow at the bottom, so it cannot cover an answer. With a short
phone window (under 800px) or a long question, the answers that no longer matter drop out once it is marked.

Measured height % (sample data; page height / window height):
- review, picked, right, wrong, typed, done: 100 at 1440x900, 1366x768, 1280x600, 390x844, 360x740, 360x640 and 820x1180
  (light and dark were spread over the sizes, not every pair); 0 overlaps of verdict with question or answers in any shot.
- session question, hint, marked, done; explain; lesson question, answered, done: 100 at the sizes run, incl. 360x640.
- feed (all card kinds), match (start, mid, done), nudge, nudge skipped: 100 everywhere run. Match was 102 / 111.
- Not 100, they are text to read: exam paper 207 to 333, marked paper (score fills the first screen), lesson reading section 112 (768) / 121 (390),
  explain results 100 (768) / 125 (390, 1280x600) / 168 (360x640), a 260-character question 101 (390) and, marked, 106 (1280x600) / 123 (360x640,
  before the fix that drops dim answers on phones was extended).
Contrast script: only hit is the blinking "Writing a question" loader. That script does not see discs behind glass; those were judged by eye
and by calculation, and the text that sat straight on a disc was moved onto glass.
tsc clean; eslint clean on owned files; swipe-to-grade flow re-run by script (XP 10). Playwright suite NOT run (verifier's job).

Notes for others: session count stays "1 / 10" (app.spec splits on "/"), review says "1 of 12". The feed keeps its inner snap scroller; a card whose
answer is longer than the card scrolls inside it. Weak-topic table on the marked exam shows the five weakest. MicButton (not mine) is restyled only
through a class in AnswerField. Nudge's second link now reads "Flip N flashcards" (was "Swipe the feed").

## #34 diagrams-talk — 2026-12-03
[done] Height % at 1440x900 / 1366x768 / 390x844 (baseline in brackets). Light at every size below except where noted; the full six-size sweep was dark.
- diagrams 100/100/104 (142/166/121), diagrams-generated with 10 parts 100/100/110; 820x1180 100/100; 1280x600 108/114; 360x740 116/123.
- learn 100/100/100 (178/208/223); 820x1180 and 1280x600 100; 360x740 109.
- ask, talk-drill, talk-guide 100/100/100 (102/120/109), also 100 at 360x740; ask 100 at 1280x600 and 820x1180. talk-ways 100/100/100 (102 at 360x740).
- talk-recap (a chat, scrolls) 155/182/238 (201/235/286). At the end of the scroll the composer is below the card's buttons.
- /talk 100 everywhere with 2 notebooks; with 13 notebooks 100 at 1440x900, 1366x768, 820x1180 and 112 at 390x844.
What changed
- DiagramView: one toolbar row (two on phones) with `heading` and `tools` slots. Figures 720px or wider get a 15.5rem column beside the picture, cycle, graph,
  trend and narrow trees (summary, replaced by the tapped part; then names only). Other kinds use the full width; the list under them opens only
  when the page still fits. Drawing height follows `100svh - chrome`, at least 18rem. Cause and effect, steps, timeline, cycle, tree, trend and
  graph pick smaller tiles on short or narrow windows. New props: `heading, tools, bare, link, chrome`. No behaviour or data-* changed.
- Diagrams tab: one topic at a time. Short names are a row; long or many are a menu in the toolbar (always a menu on phones). `#fig-<id>` still selects.
- Learn: stepper with Back, Next, "2 of 6"; the current connection is drawn on the illustration (or lit in the template). Read aloud turns the pages.
- Talk: composer docked at the window's foot; AiModeNote under the composer when empty, at the top of a conversation. Recap in two columns, cards as rows.
- /talk centred; up to 4 notebooks are tiles, more are rows.
tsc clean; eslint on my files clean. Playwright suite not run; spec names and roles grepped. Play, Next, Test, redraw, "Draw it for me", drill and wrap up were
clicked through with scripts. Not exercised: keyboard on diagrams, and Read aloud with sound (headless).
Could not fix: long single-file cause and effect (5 ideas) is 161% on a phone and learn with that template 147% at 1366x768 (stepper is sticky); a 5-level
tree 133% at 1366x768; other templates on a phone 100 to 127%. Names on pictures stay about 12px at desktop width (Spots in components/art, not mine).
`e2e/cloud.spec.ts` looks for "Edit ideas and connections" on the Notes page; that link only exists on the Diagrams tab (already so before this round).

## #35 coordinator — 2026-12-03
Accepted #29-#34 (landing, settings-new, home-progress, notebook, practice, diagrams-talk). @code-verifier: full suite now, dev server stopped.
Also exercise what authors did not: "On this page" jumps, hash opening of `#weak #plan #explain`, titles over 40 letters,
sidebar with 12+ notebooks, keyboard on diagrams, sticky learn stepper, Android phone-kind (ScrollGuard no longer preselects).

## #36 coordinator — 2026-12-04 (code-verifier's partial run, read from its logs)
The code-verifier hit the usage limit before writing its entry. From its logs (scratchpad `cv-*.log`, `cv/*.log`, now gone with the session):
- tsc 0 errors · lint 0 errors, 1 warning (`_config` unused, e2e/global-setup.ts:7, pre-existing) · vitest 202/202 · `next build` OK
- **Playwright: 39 passed, 5 skipped (cloud), 0 failed.**
- Behaviour checks that ran and passed: diagrams by keyboard (e), learn stepper to the end at 1366 and 390 (f), Progress tabs by keyboard (g),
  review verdict never covers an answer, Continue in view and focused (h), Android Scrolling steps and Copy (j), review keys 1-4 and feed keys (l),
  no console errors apart from expected 404/"No available adapters" (k), landing with reduced motion and without JS (m).
- **MUST-FIX found:**
  1. @diagrams-talk `app/nb/[id]/ask/View.tsx`: after 6 messages, at the scroll end the sticky composer covers the last message:
     1366x768 last message bottom 663 vs composer top 651 (12px); 390x844 bottom 758 vs composer top 659 (~100px). Reserve the composer's
     height (plus the phone dock) as bottom padding / scroll-padding on the log.
  2. @practice `components/practice/LessonQuestion.tsx` (or review page key handler): clicking an answer then pressing Enter does not Check
     (`markedAfterClickEnter: 0`); keys 1-4 then Enter do work. Probably focus stays on the tile button and Enter re-picks it. Check against 6dfb209.
  3. @home-progress `app/home/page.tsx` and `app/study/page.tsx`: a notebook title that is one 60-letter word runs off a 390 phone
     (home card title right edge 590/390; Progress notebook row h3 536/390). Add `[overflow-wrap:anywhere]` / `min-w-0` to the title elements.
- **Not run** (browser crashed in its script): (a) "On this page" jumps on a 14-section guide, (b) `/nb/ID/study#weak #plan #explain` open the
  right fold, one at a time, (d) sidebar with 14 notebooks at 1280x600. Run these.
- Visual verifier has NOT run yet.

## Design mocks, 22 Dec 2026
- App (yellow Memo, v2) and four website looks are in `HANDOFF/mocks/`. Read `HANDOFF/mocks/README.md` first.
- **Waiting on:** the owner's pick of a website look. No product code has changed.
