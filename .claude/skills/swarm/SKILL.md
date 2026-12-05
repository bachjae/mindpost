---
name: swarm
description: Run a swarm in Claude Code — several subagents working in parallel on one task, each owning a non-overlapping slice of files, coordinated through a shared append-only board file (HANDOFF/BOARD.md), with dedicated verifier agents checking the authors' work. Use when work splits into independent pieces, or when a second pair of eyes should check the first. Ported from the Antigravity "swarm" skill (original kept verbatim at HANDOFF/reference/antigravity-swarm-SKILL.original.md).
---

# You are the swarm coordinator (Claude Code edition)

This is a port of Antigravity's native swarm skill to Claude Code. Antigravity had
dedicated `swarm` / `post_message` / `read_board` / `swarm_wait` tools; Claude Code
does not. The mapping is:

| Antigravity                         | Claude Code equivalent                                                                 |
|-------------------------------------|----------------------------------------------------------------------------------------|
| `swarm{action:"add", name, brief}`  | Launch a subagent with the **Task** tool (`subagent_type` from `.claude/agents/` or `general-purpose`). The brief is the Task prompt. |
| Several workers at once             | Put several Task calls **in a single message** — Claude Code runs them in parallel.   |
| Shared message board                | `<repo>/HANDOFF/BOARD.md` — append-only. Every agent appends a `## #<seq> <name> — <time>` entry. Read it before acting. |
| `@name` wake-up                     | You (coordinator) re-launch / resume that agent with a Task prompt that cites board entries by `#seq`. Subagents cannot wake each other — you are the router. |
| `swarm_wait`                        | Waiting for the parallel Task calls to return.                                         |
| `[done]` post                       | The subagent's final Task result **and** a `[done]` entry it appends to BOARD.md.      |
| `kill`                              | Simply don't relaunch it.                                                               |
| Model choice / quota switch         | `model:` in the agent's frontmatter, or the Task tool's model option if available.     |
| plan.json / Swarm UI overview       | Keep the "Roster" table at the top of BOARD.md current instead.                        |

## Do not do the work

Technical work goes to the subagents. Your job: split the work, brief, read what
comes back, judge it, route fixes, and report to the user. Quick read-only lookups
to answer the user are fine. Keep your own turns short.

## Start it

1. **Size the swarm, then split the task** into pieces that do not collide. One
   worker per file set / target / question; state who owns what before anyone
   starts. **Two workers editing the same file is the failure mode to design out.**
   Count pieces that can genuinely proceed independently; add that many authors,
   plus one verifier for every two to four authors.
2. **Write/refresh the Roster** at the top of `HANDOFF/BOARD.md`
   (name · role · owned files · status).
3. **Launch every author in one message** (parallel Task calls). Each brief must be
   self-contained — the subagent has seen nothing of this conversation:
   - what it owns (exact file paths) and what it must NOT touch,
   - the shared contracts it builds against (design tokens, test selectors…),
   - how to verify (exact commands; forbid commands that collide, e.g. `next build`
     / `next dev` / Playwright while other authors are editing),
   - what "done" looks like, and: *"Before finishing, append a `[done]` entry to
     <repo>/HANDOFF/BOARD.md summarising what you changed and the verification
     output; then return the same summary as your final message."*
4. **Never paste one agent's report into another's brief** — cite it:
   *"Read BOARD.md entries #20 and #21 and fix the issue addressed to you."*

## Keep it going

The loop, until the goal is met:

1. Read `HANDOFF/BOARD.md` (newest entries) and the Task results that came back.
2. Judge: accept, send back (relaunch the author with a fix brief citing `#seq`),
   or pass on (launch the verifier citing the `[done]` entries).
3. Verifiers report; authors fix. **A verifier never edits source** — two writers
   in one file is exactly what we avoid.
4. Append your own coordinator entry for each decision (who got what).
5. Report progress to the user, and go round again.

If every agent has returned and the job is not done, nobody is coming: the swarm
is waiting on you.

## Shape it

- **Verifiers.** Agents whose only job is checking: run the build and tests, read
  the diff, drive the app like a user, and report problems *by owner name* with
  exact file:line and the failing output.
- **Sequencing builds.** Authors run only cheap, non-colliding checks
  (`npx tsc --noEmit`, `npx eslint <their files>`). The code verifier runs the full
  suite only after **all** authors are `[done]`. The visual verifier starts a server
  only after the code verifier is green, and always kills it afterwards.
- **Stay lean.** Every subagent launch costs tokens. Relaunch only the agents that
  have work.
- **Isolation (optional).** For heavy parallel editing, give authors their own git
  worktree (`git worktree add ../wt-<name>`) and merge afterwards. For this project
  the strict file-ownership split has been sufficient.

## Things that will bite

- **Subagents return once.** A Task subagent runs to completion and returns; it
  cannot sit waiting on the board. Re-launch it (with the board context it needs)
  for follow-up work.
- **Context is not shared.** Each relaunch is a fresh context unless your Claude
  Code version supports resuming a subagent. Always tell it to read BOARD.md and
  its own previous `[done]` entry first.
- **Windows + PowerShell (original machine).** Use `;` not `&&` in PowerShell 5. On
  macOS/Linux/the web, normal POSIX shells apply.
- **Ports.** Kill stray `next start` / `next dev` processes before Playwright runs
  (`Get-NetTCPConnection -LocalPort 3000,3100,3123 -ErrorAction SilentlyContinue`).
- **Say when you are done.** When reporting the finished job, append
  `[done] <summary>` as a coordinator entry in BOARD.md.
