## Parent PRD

`issues/prd.md`

## What to build

Extend the gamification path to quizzes: after a student submits a quiz, passing earns first-pass XP and the result card shows the score and XP outcome. This slice should integrate with the existing quiz scoring flow and build the minimum additional gamification behavior needed for quiz awards.

## Acceptance criteria

- [ ] A passing quiz attempt awards 15 XP only on the student's first passing attempt for that quiz.
- [ ] A perfect passing score awards an additional 10 XP bonus, for 25 total XP on the first perfect pass.
- [ ] Failed quiz attempts do not deduct XP and do not create point transactions.
- [ ] Retaking a quiz after already earning pass XP does not award duplicate pass or perfect XP.
- [ ] The quiz result card shows score, XP earned, updated total/level progress, and the perfect-score bonus message when applicable.
- [ ] Tests cover failed, first-pass, perfect-score, and repeated-pass behavior through public quiz/gamification APIs.

## Blocked by

- Blocked by `issues/001-complete-lesson-see-xp-dashboard.md`

## User stories addressed

- User story 2
- User story 3
- User story 4
- User story 5
- User story 24
- User story 26
