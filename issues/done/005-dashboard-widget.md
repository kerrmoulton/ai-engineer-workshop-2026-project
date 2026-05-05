## Parent PRD

`issues/prd.md`

## What to build

Dashboard Gamification Widget。学生登录 dashboard 时看到聚合展示：
- 当前等级徽章（数字 + 标题）
- XP 进度条（"X / Y XP 到下一等级"）
- 🔥 当前 streak 天数
- 历史最长 streak
- 累计总 XP
- 最近 5 条 point transaction 记录（activity feed）

此 slice 依赖 S1-S4 中任意一条先完成（widget 数据来自 gamification service）。

## Acceptance criteria

- [x] Dashboard 页面加载 gamification widget，数据来自 `getUserGamificationProfile()`
- [x] 等级徽章显示数字和标题
- [x] XP 进度条正确显示当前 XP 在当前等级的进度和到下一等级的所需 XP
- [x] 🔥 streak 显示正确天数
- [x] 最长 streak 显示历史最大值
- [x] Activity feed 显示最近 5 条 transaction
- [x] 新用户（无 XP）widget 显示 Level 1, 0 XP, 0 streak

## Blocked by

Can start immediately, but benefits from S1-S4 having completed at least one flow to have real data to display

## User stories addressed

- US-9: As a student, I see a progress bar toward my next level on my dashboard, so that I know how close I am to the next milestone.
- US-16: As a student, I see my current streak count prominently displayed (e.g., "🔥 7-day streak"), so that maintaining the chain feels motivating.
- US-27: As a student, my dashboard shows a gamification widget displaying my current level, XP progress bar, streak, and total points, so that my progress is visible at a glance on every login.
