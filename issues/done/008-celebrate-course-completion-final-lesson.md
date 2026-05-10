## Parent PRD

`issues/prd.md`

## What to build

Celebrate course completion when a student completes the final remaining lesson in a course. This should be tied into the existing lesson completion flow so the student still receives lesson XP and sees the dashboard state update normally.

## Acceptance criteria

- [ ] Completing the final incomplete lesson in a course returns a course-complete state.
- [ ] The lesson page shows a `Course Complete!` celebration when the course-complete state is returned.
- [ ] Completing a non-final lesson does not show the course completion celebration.
- [ ] The final lesson still awards normal lesson XP and creates the expected point transaction.
- [ ] Re-submitting an already completed final lesson does not duplicate XP or repeatedly trigger completion state.
- [ ] Tests cover final-lesson completion, non-final completion, and already-completed behavior.

## Blocked by

- Blocked by `issues/001-complete-lesson-see-xp-dashboard.md`

## User stories addressed

- User story 31
