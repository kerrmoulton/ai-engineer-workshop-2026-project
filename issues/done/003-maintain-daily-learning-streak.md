## Parent PRD

`issues/prd.md`

## What to build

Add daily streak tracking to the existing lesson and quiz gamification flows. A qualifying learning activity is either completing a lesson or passing a quiz. The dashboard should show current and longest streak, and the 7-day streak bonus should award XP once.

## Acceptance criteria

- [ ] Completing a lesson or passing a quiz updates the student's streak using UTC calendar dates.
- [ ] First activity sets current streak to 1 and updates longest streak.
- [ ] Consecutive daily activity increments the streak; same-day repeated activity does not double-count.
- [ ] Missing a full UTC calendar day causes the next qualifying activity to reset the current streak to 1.
- [ ] Reaching a 7-day streak awards a one-time 20 XP `streak_bonus` transaction.
- [ ] The dashboard displays current streak and longest streak.
- [ ] Tests cover first activity, consecutive days, same-day activity, missed days, longest streak, and one-time 7-day bonus behavior.

## Blocked by

- Blocked by `issues/001-complete-lesson-see-xp-dashboard.md`
- Blocked by `issues/002-pass-quiz-earn-first-pass-xp.md`

## User stories addressed

- User story 15
- User story 16
- User story 17
- User story 18
- User story 19
- User story 20
- User story 21
