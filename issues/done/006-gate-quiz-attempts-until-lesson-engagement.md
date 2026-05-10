## Parent PRD

`issues/prd.md`

## What to build

Preserve the lesson-to-quiz sequence by requiring lesson engagement before quiz attempts. The lesson page should prevent quiz submission in the UI when the parent lesson has not been started or completed, and the server action should reject forged submissions.

## Acceptance criteria

- [ ] A student who has not started or completed the parent lesson cannot submit the quiz.
- [ ] The lesson page hides or disables the quiz form until the parent lesson is in progress or completed.
- [ ] The quiz submission action rejects invalid submissions even if the UI is bypassed.
- [ ] Once the lesson is started or completed, the student can attempt the quiz normally.
- [ ] Existing quiz XP behavior still works after the gate is satisfied.
- [ ] Tests cover blocked UI/action behavior and allowed behavior after lesson engagement.

## Blocked by

- Blocked by `issues/002-pass-quiz-earn-first-pass-xp.md`

## User stories addressed

- User story 23
