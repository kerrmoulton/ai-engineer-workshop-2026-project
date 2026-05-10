## Parent PRD

`issues/prd.md`

## What to build

Build the first end-to-end gamification path: when a student completes a lesson, they earn 10 XP and can immediately see their updated gamification progress on the dashboard. Include only the schema, service behavior, route/action wiring, UI, and tests needed for this lesson-completion path.

## Acceptance criteria

- [ ] Completing a lesson awards 10 XP once for that student and lesson.
- [ ] Awarding lesson XP creates an auditable point transaction with source `lesson_complete` and the lesson id.
- [ ] The student's total XP, level title, and progress toward the next level are visible on the dashboard.
- [ ] The lesson completion experience shows a brief `+10 XP` feedback state after a successful completion.
- [ ] Re-completing an already completed lesson does not duplicate XP.
- [ ] Tests cover the lesson completion path through the public service/action behavior and verify persisted XP and transaction state.

## Blocked by

None - can start immediately

## User stories addressed

- User story 1
- User story 8
- User story 9
- User story 10
- User story 13
- User story 27
- User story 28
