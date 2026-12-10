# Product

<!-- impeccable:product-schema 1 -->

Scope: Mindpost (formerly Linkly), the study app in `linkly/`. This is the only product in the repo today.

## Platform

web

The web app (`linkly/app`, Next.js) is the product. The Android app (`linkly/mobile`) is a Capacitor shell around the same site, so it follows web conventions.

## Users

- College students and high school students who study from their own material: lecture recordings, rough notes, slides, photos of handwritten notes, flashcard exports, or just the name of a topic.
- Their job: turn what they have into notes they can study, then remember it for a test.
- The public beta is 18+ only (decision L1 in `linkly/docs/decisions.md`). High schoolers are a target audience, but opening to under-18s waits on the legal checks listed under L1.

## Product Purpose

Bring in whatever you have, and Mindpost writes clear study notes from it, then quizzes you on them until they stick. Success means a student opens the app, practices a little each day, and remembers what is in their notes.

## Positioning

- One box takes anything (recording, notes, slides, a file, a photo, a topic) and turns it into a study guide.
- Practice that follows from the notes: review, flashcards, a swipe feed, pop quizzes, Match, practice exams, with spaced repetition picking what comes next.
- Private by design: AI can run on the device (on-device models, on-device voice), so notes need not leave it.

## Operating Context

- Students use it on laptops for adding material and longer sessions, and on phones for short practice (feed, pop quiz, review).
- Voice is a real input and output: dictation, hands-free tutor conversation, and lessons read aloud.
- AI options: the student's own Gemini key, a model on the device, or a server model. With no AI connected the app still works and only tidies notes.

## Capabilities and Constraints

- Features: Add, Notes (study guide), Practice, Pop quiz, Match, Diagrams, Flashcards, Study (Review, Explain it back, Practice exam), Feed, Talk (tutor), Voice, Reading aloud. See `linkly/README.md`.
- The AI tutor is named Memo.
- Local-first guest mode; data syncs to Supabase after sign-in.
- No ads, analytics, trackers or cookie banner during the beta (L4).
- Uploaded files and photos aren't stored, only their text (L3).
- Terms use Nebraska law; Terms and Privacy are beta drafts.
- Undecided: pricing (free for now), when under-18s can join.

## Brand Commitments

- Name: Mindpost. Tutor: Memo.
- The Lin and Ky mascots are retired. Don't bring them back.
- Owner direction: premium and minimal, no gradients. Keep the existing 3D icons.
- Sentence case and plain words in the interface.

## Evidence on Hand

- Product docs: `linkly/README.md`, `linkly/docs/decisions.md`, `linkly/docs/spec.md` (an older concept-map version of the product; the README is current).
- Art: 3D icons in `linkly/app/public/icons3d` and `art3d`.
- No real testimonials, user numbers, press or reviews yet. Don't invent them.

## Product Principles

1. Start from the student's own material, and keep every answer grounded in it.
2. Make practice quick to start and easy to stop, so a little every day is enough.
3. Mark answers on the spot where possible; save AI marking for deeper modes.
4. Keep the student's notes private, and say plainly when something leaves the device.
5. Work with no AI at all, and get better with it.

## Accessibility & Inclusion

- Reduced-motion preferences are respected in the current code.
- Voice input and read-aloud make the app usable hands-free.
- No formal standard has been set yet.
