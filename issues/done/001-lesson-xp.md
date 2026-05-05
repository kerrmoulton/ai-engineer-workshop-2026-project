## Parent PRD

`issues/prd.md`

## What to build

完整的课程完成 XP 奖励流程。当学生点击"Mark as Complete"时：
1. 在 `pointTransactions` 表写入一条 `lesson_complete` 记录（+10 XP）
2. 在 `userPoints` 表累加 `totalPoints`
3. 页面显示 "+10 XP" 飘字动画（XpGainToast 组件）

这是整个 gamification 系统的第一个垂直路径，用于验证端到端打通。

## Acceptance criteria

- [x] 完成课程后 `pointTransactions` 表有对应记录，`source = 'lesson_complete'`，`points = 10`
- [x] `userPoints.totalPoints` 正确累加（首次创建时从 0 开始）
- [x] 页面在课程完成按钮附近显示 "+10 XP" 动画，2秒后自动消失
- [x] 刷新页面后 XP 数据持久化正确
- [x] 同一课程重复完成不会重复写入 transaction（idempotent）

## Blocked by

None — can start immediately

## User stories addressed

- US-1: As a student, I earn 10 XP each time I complete a lesson, so that my effort accumulates visibly over time.
- US-4: As a student, I never lose XP for failed quizzes, so that attempting quizzes remains encouraging rather than punishing.
- US-28: As a student, when I complete a lesson, I see a brief "+10 XP" floating animation and streak update, so that completion feels rewarding in the moment.
