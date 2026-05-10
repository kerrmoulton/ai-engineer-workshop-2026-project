## Parent PRD

`issues/prd.md`

## What to build

Recognize existing student progress when gamification is first loaded for a user. A student with completed lessons or passed quizzes before launch should see retroactive XP on their first dashboard/profile load, while streaks start at 0 and backfill cannot run more than once.

## Acceptance criteria

- [ ] A user without an existing gamification profile receives retroactive XP for completed lessons and passed quizzes when their gamification profile is first loaded.
- [ ] Historical completed lessons award 10 XP each.
- [ ] Historical passed quizzes award 15 XP each, with 25 XP for perfect passed quizzes.
- [ ] Historical failed quiz attempts do not award XP.
- [ ] Backfill does not create or claim any historical streak; current streak starts at 0.
- [ ] Loading the profile again does not duplicate backfilled XP or transactions.
- [ ] The dashboard immediately shows the backfilled total XP and level.
- [ ] Tests cover historical lesson, quiz, perfect quiz, no-streak, and no-duplicate-backfill behavior.

## Blocked by

- Blocked by `issues/001-complete-lesson-see-xp-dashboard.md`
- Blocked by `issues/002-pass-quiz-earn-first-pass-xp.md`

## User stories addressed

- User story 14
- User story 22
- User story 25
- User story 32
