## Parent PRD

`issues/prd.md`

## What to build

完整的测验通过 XP 奖励流程。当学生首次通过测验（得分 ≥ 70%）时：
1. 写入 `pointTransactions` 记录（+15 XP，source = `quiz_passed`）
2. 若是首次满分（100%），额外写入 bonus transaction（+10 XP，source = `quiz_perfect`）
3. 同一 quiz 重复通过不再写入 points（每人每 quiz 仅计一次）
4. 页面显示结果卡片：得分、XP 获得数、streak 更新

Quiz 必须在对应 lesson 完成（或进行中）后才能作答。

## Acceptance criteria

- [x] 首次通过测验 → `pointTransactions` 有 `quiz_passed` 记录，`points = 15`
- [x] 首次满分 → 额外一条 `quiz_perfect` 记录，`points = 10`（总计 25）
- [x] 重复通过同一 quiz → 无新 transaction 写入
- [x] 页面显示结果卡片（非仅 toast），包含得分和 XP 信息
- [x] 满分时显示 "Perfect score! +10 bonus XP"
- [x] 未通过测验不写入任何 XP transaction

## Blocked by

None — can start immediately

## User stories addressed

- US-2: As a student, I earn 15 XP when I pass a quiz (score ≥ 70%), so that quiz performance feels rewarding.
- US-3: As a student, I earn an additional 10 XP bonus (25 total) when I achieve a perfect quiz score (100%), so that mastery is uniquely recognized.
- US-5: As a student, I can retake quizzes unlimited times, but I only earn points on my first passing attempt, so that I can learn from mistakes without farming points.
- US-23: As a student, I cannot attempt a quiz until I have completed (or started) its parent lesson, so that the lesson-quiz sequence is preserved.
- US-24: As a student, after completing a quiz I see a result card (not just a toast) showing my score, points earned, and updated streak status, so that quiz completion feels like a satisfying moment.
- US-26: As a student who achieves a perfect quiz score, I see a "Perfect score! +10 bonus XP" message, so that mastery is clearly celebrated.
