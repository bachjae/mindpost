# Linkly — Product Spec

> Study by connecting ideas. Linkly turns notes into concept maps you build yourself, then a Socratic tutor questions every link until you truly understand it.

Mascots: **Lin** (asks the questions) and **Ky** (cheers), two linked buddies drawn in `app/src/components/Buddy.tsx`. See decision D6.

## 1. Positioning

| | |
|---|---|
| **Users** | Everyone 13+. Built and marketed for **college students first**, then widened. |
| **Core idea** | Active recall through **visualizing + connecting** ideas, questioned by a **Socratic tutor**. |
| **Why switch** | Others summarize *for* you. Linkly makes you *understand*: you draw the links, explain them, teach them, and bust your own misconceptions. |
| **Platform** | Web app first (laptop/tablet). Mobile later for quick reviews. |
| **Money** | Free for now. Freemium + ads later (after legal setup). Keep 13+ to avoid COPPA. |

## 2. Core loop

1. **Bring notes in**: typed text, PDF/slides, live dictation, recorded or uploaded audio, photos of handwritten notes, Quizlet/Anki import.
2. **AI extracts concepts** → split into small maps (8–15 concepts) inside a **notebook** per upload. Student can add/remove concepts.
3. **Student draws links** between concepts, picks a type (*causes, is part of, example of, opposite of…*) and optionally explains it (typed or spoken).
4. **Tutor questions the links** ("Why does X lead to Y?") using the **hint ladder**: guiding question → bigger hint → answer + explanation after ~3 real attempts. Link marked weak.
5. **Spaced repetition** brings weak links back sooner.
6. **Progress** shows as mastery colors on the map and as stars in the constellation sky.

## 3. Features

### Learning
- **Socratic tutor + hint ladder**: never gives answers up front; "idk" attempts don't count.
- **Misconception catcher**: spots the pattern behind wrong answers, names it, and adds a **myth card** to the map that must be busted in later reviews.
- **Teach Lin mode**: Lin plays a confused student; learner explains a map, Lin asks naive follow-ups and reports where it's "still confused".
- **Summaries, earned**: student writes their own summary first; AI compares with notes and shows gaps; then the AI summary unlocks.
- **Ask Lin chat**: grounded in the student's notes. **Socratic only**: the student answers guiding questions until they reach the answer; reveal follows the hint-ladder rule plus one check question. Good answers can be saved to the map in one click.
- **Grounding**: notes first; anything outside notes is labeled "Not in your notes"; every answer links to its source passage.
- **Exam style matching**: upload syllabus / past exams → boss battles mimic the real test format; flags syllabus topics missing from notes.

### Game layer
- **Constellation sky**: each notebook = constellation, each concept = star, student links = lines. Brightness = mastery; stars fade as links come due. Click a star → review it.
- **Bridges** (v2): AI suggests links between notebooks; student explains the connection. Bridges become cross-sky constellations.
- **Boss battles**: ~10 mixed rounds from weak links, myth cards, bridges (fix a broken link, explain why, bust a myth). Boss has HP; 3 hearts. Losing turns missed links into the next review.
  - Unlocks at ~70% notebook mastery; auto "final boss" before a set exam date.
  - Win → constellation becomes permanently bright and gets a named shape.
- **Daily streak** (light). No global leaderboards.

### Habit & retention
- **Sessions**: **5-min rescue** (fading links only) and **deep session** (~25 min: new links, Teach Lin, myths). Each ends with a recap ("+4 stars, 1 myth busted").
- **Fading stars nudge**: one daily email/browser notification. **Weekly recap** of sky growth.
- **Instant demo**: first-time users try a ready-made sample map (e.g. Photosynthesis) before uploading anything.

### Social
- **Share link**: classmates view and copy a map.
- **Sky card**: shareable image of your constellation + stats.
- **Challenge a friend**: send a boss battle from a shared notebook; compare results.

### Switching & trust
- **Import**: Quizlet (copy/paste export text) and Anki (`.apkg`) → concepts + suggested links. Notion & Google Docs later.
- **Privacy promises**: notes never used to train AI; private by default; delete or export (PDF/image) anytime.

### Accounts
- Try without an account; save with **Google sign-in**.

## 4. Release plan

**v1: core loop + sky**
- Inputs: text, PDF/slides, live speech, handwritten photos; Quizlet + Anki import
- Notebooks → small maps; student-built typed links; Socratic tutor + hint ladder
- Misconception catcher + myth cards
- Ask Lin (Socratic-only, grounded, save-to-map)
- Earned summaries
- Spaced repetition, mastery colors, daily streak
- Simple constellation sky (no bridges)
- 5-min rescue + deep sessions, daily nudge, weekly recap
- Instant demo, Google sign-in, share links, privacy/export

**v2: what makes it special**
- Teach Lin mode
- Bridges between notebooks
- Boss battles + challenge a friend + sky card
- Exam style matching + exam mode (exam date planning)

**v3**
- Lecture recording upload, exam presets (AP/MCAT…), Notion/Google Docs import, friend leagues, live collaboration, mobile app, monetization

## 5. Tech stack

| Part | Choice |
|---|---|
| App | Next.js + TypeScript |
| Maps | React Flow |
| Backend | Supabase (Postgres, Google auth, storage) |
| AI | Gemini API (free tier: Flash for tutor/extraction/handwriting); behind one swappable model layer |
| Speech | Browser Web Speech API (Gemini audio as fallback) |
| Hosting | Vercel |

## 6. Open questions
- Final name/domain/trademark check for "Linkly"
- Spaced-repetition algorithm (FSRS vs SM-2)
- Gemini free-tier rate limits at scale
- Data retention period for uploads
