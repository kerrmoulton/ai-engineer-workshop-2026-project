## Parent PRD

`issues/prd.md`

## What to build

Streak 追踪逻辑。每次学生完成 lesson 或通过 quiz 时，检查并更新 streak：
- `lastActiveDate` 为空或比今天早一天 → streak +1
- `lastActiveDate` 已包含今天 → streak 不变（当天不重复累加）
- `lastActiveDate` 比昨天更早 → streak 重置为 1
- `longestStreakDays` 在当前 streak 超过历史最大值时更新

Streak 基于 UTC 日历日计算。

## Acceptance criteria

- [x] 用户首次任意活动后 `currentStreakDays = 1`，`lastActiveDate = 今天(UTC)`
- [x] 第二天继续活动 → `currentStreakDays = 2`
- [x] 第三天无活动，第四天再来 → `currentStreakDays` 重置为 1
- [x] 同一天多次活动（完成 lesson 又通过 quiz）→ streak 只累加 1 次
- [x] `longestStreakDays` 在超过历史最大值时正确更新
- [x] UTC 跨日后（00:00 UTC） streak 判断正确

## Blocked by

None — can start immediately

## User stories addressed

- US-15: As a student, my streak increments each calendar day I complete at least one lesson or quiz, so that consistent daily engagement is encouraged.
- US-16: As a student, I see my current streak count prominently displayed (e.g., "🔥 7-day streak"), so that maintaining the chain feels motivating.
- US-17: As a student, my streak breaks if I miss a calendar day, so that the streak mechanic creates genuine daily engagement pressure.
- US-20: As a student, my longest-ever streak is tracked and displayed, so that I have a personal record to beat.
- US-21: As a student, my streak is based on UTC midnight, so that the platform has a consistent definition of "day."
