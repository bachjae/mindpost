# Learning skills in the app

What each skill in "Best Claude Skills for Students" teaches with, and where that method lives in Stickwell.
The skills were read as text only. Nothing was installed or run, and no wording was copied: every prompt here
is our own, so it works with Gemini, Ollama, the on-device model and the built-in fallback alike.

| Skill (license) | Method | In the app |
|---|---|---|
| hammer (MIT) | Learner profile, levels, honest marking | `lib/learner.ts` note sent with each request; Settings → AI → How it teaches; stricter rules in `PERSONA` and `grade` |
| belsrc socratic-tutor (no license listed, ideas only) | Hints in steps, answer earned | Talk → Guide (was there; kept) |
| claude-for-legal socratic-drill (Apache-2.0) | Oral drilling, right-for-the-wrong-reason, pushback | Talk → Drill |
| mattpocock grilling (MIT) | One pointed question at a time | Talk → Challenge |
| mattpocock wait-what (MIT) | Say it another way | "Say it another way" on each reply; repeats are remembered |
| mattpocock teach / handoff (MIT), learn-x (MIT) | End with something kept | Talk → Wrap up, explain-back results; kept under Practice → Takeaways |
| ccflash (MIT) | Fill-in-the-blank cards | Wrap-up cards, explain-back gaps, a quarter of the generated flashcards |
| claude-for-legal flashcards (Apache-2.0) | Self-graded recall | Feed (was there), FSRS instead of Leitner boxes |
| claude-for-legal study-plan / session (Apache-2.0) | Plan to the exam | Practice → Exam plan (`lib/plan.ts`) |
| vibe-study-skills (Apache-2.0) | Intuition first, scenario questions | `explain` mode, quiz, exam and notes prompts |
| write-notes (MIT) | Notes that link to each other | Key terms link to each other in their definitions |
| lecture-to-study-guide (could not be read) | Guide at a reading level | Notes prompt takes the reading level |
| tutor-skills (could not be read) | Mastery per concept | Practice → Weak spots; replaces "0% known" |
| teach-me (could not be read), agent-tutor-skill | Interleaving, what's due | FSRS (was there); new items now take turns between notebooks; due per day in Exam plan |

Left out: paper search, citation and research-writing skills. They need the open web and don't fit an app that works from the student's own notes.

## Rules that are in code, not left to the model
- Reveals: never before two real tries (`ask/View.tsx`, `localChat`).
- On small models the app picks the fact and decides the next move in Drill; the model only words and judges.
- The learner note is worked out from the notebook each time (nothing extra is stored) and is at most 900 characters.
- The exam plan uses no AI.
