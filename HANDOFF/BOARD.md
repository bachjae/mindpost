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

---
<!-- Claude Code session: continue appending from #23 -->
