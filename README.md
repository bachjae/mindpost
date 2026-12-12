# Mindpost

**A study app that turns whatever you have into notes that stick.** Bring in a lecture recording, rough notes, slides, a photo, a flashcard deck, or just the name of a topic. Mindpost writes clear study notes from it, then quizzes you until you know it.

## What it does

- **One box takes anything:** paste text, record a lecture, or drop in a PDF, PowerPoint, Word file, recording or photo.
- **Study notes:** an overview, sections with key terms marked, and check-yourself questions, checked against the source so nothing is left out.
- **Practice:** flashcards, multiple choice, "type the term" and timed match games, ordered by spaced repetition (FSRS), with XP, levels and streaks.
- **Feed:** swipe through study cards like a short-video feed.
- **Diagrams:** every topic drawn as steps, a cycle, a timeline, a comparison and more.
- **Talk to a tutor:** ask about your notes by typing or out loud. Speech runs on the device, so nothing is uploaded.

## Built with

Next.js 16, React 19, Tailwind v4 and Supabase, with an Android build through Capacitor. Works with free on-device AI, local Ollama, or your own Gemini key.

## Run it

```bash
git clone https://github.com/bachjae/mindpost.git
cd mindpost/linkly/app
npm install
npm run dev
```

Open http://localhost:3000. With no database it runs in guest mode and saves to the browser. The full setup (local database, AI options, tests, Android) is in [`linkly/README.md`](linkly/README.md).

## Repo layout

- [`linkly/`](linkly/): the app, its docs, database and Android shell (the folder keeps the app's old name)
- [`setup/`](setup/): shared tooling
