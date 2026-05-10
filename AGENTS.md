# Codex Project Guide

This branch is the Codex-owned walkthrough branch for the Cadence gamification workshop project.

## Environment

- Run the project on native Windows first. Do not require WSL for normal development.
- Use Node.js 22+ and npm 10+.
- The app runs at `http://localhost:5173` with `npm run dev`.
- The database is local SQLite at `data.db`.

## Feedback Loops

Before considering an implementation complete, run:

```powershell
npm run test
npm run typecheck
```

In this Windows Codex sandbox, Vite/esbuild can fail with `spawn EPERM` when run inside the restricted shell. If that happens, rerun the same npm command with approval outside the sandbox. Treat that as an environment limitation, not a code failure.

## Skills

The original workshop skills live in `.claude/skills`. This branch also exposes them through `.codex/skills`, which is a junction to the same directory.

When a workflow mentions a slash skill, read and follow the matching skill file:

- `/grill-me` -> `.codex/skills/grill-me/SKILL.md`
- `/write-a-prd` -> `.codex/skills/write-a-prd/SKILL.md`
- `/prd-to-issues` -> `.codex/skills/prd-to-issues/SKILL.md`
- `/tdd` -> `.codex/skills/tdd/SKILL.md`
- `/improve-codebase-architecture` -> `.codex/skills/improve-codebase-architecture/SKILL.md`
- `/better-sqlite3-rebuild` -> `.codex/skills/better-sqlite3-rebuild/SKILL.md`

Do not copy skill contents into prompts unless needed. Prefer reading the skill file when it applies so there is one source of truth.

## Workshop Workflow

Use the same shape as the video, adapted for Codex:

1. Align on the feature with `/grill-me` and the client brief.
2. Maintain a PRD in `issues/prd.md`.
3. Break the PRD into thin vertical issue files in `issues/NNN-title.md`.
4. Implement one AFK issue at a time.
5. Use `/tdd` for implementation: one behavior test, minimal implementation, repeat, then refactor.
6. Run `npm run test` and `npm run typecheck`.
7. Commit the completed slice.
8. Move completed issue files to `issues/done/`.

## AFK Rules

- Work on a single issue per iteration.
- Prefer AFK issues over HITL issues.
- Do not modify `issues/prd.md` when closing a task.
- If all AFK tasks are complete, output exactly `<promise>NO MORE TASKS</promise>`.
- Keep changes scoped to the selected issue.
- Do not run destructive Git commands.
- Do not use Docker as a requirement for this Windows branch.

## Browser Testing

Browser-driven checks are allowed on native Windows. For ad hoc checks, use the available browser automation tool against `http://localhost:5173`.

If persistent E2E tests are needed, add Playwright to the project explicitly and keep tests in the repo so they can run outside the agent session.
