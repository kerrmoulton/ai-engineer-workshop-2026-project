## Parent PRD

`issues/prd.md`

## What to build

Expose private gamification status to instructors in an oversight capacity. Instructors should be able to see student XP, level, streak, and last active date for students in their course context, while students must not be able to see other students' gamification data.

## Acceptance criteria

- [ ] Instructor student views show each student's total XP, current level/title, current streak, and last active date.
- [ ] The instructor view uses existing role checks and course/student scoping.
- [ ] Students cannot access another student's gamification profile through the instructor view or related loader/action paths.
- [ ] Missing gamification rows are handled by creating or returning an empty profile without crashing the instructor view.
- [ ] Tests cover instructor visibility, student privacy, and empty-profile behavior.

## Blocked by

- Blocked by `issues/001-complete-lesson-see-xp-dashboard.md`
- Blocked by `issues/003-maintain-daily-learning-streak.md`

## User stories addressed

- User story 6
- User story 7
- User story 30
