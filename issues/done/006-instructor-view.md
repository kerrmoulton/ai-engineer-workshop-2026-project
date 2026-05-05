## Parent PRD

`issues/prd.md`

## What to build

讲师视图。讲师（role = instructor）登录后可查看所教学生的 gamification 数据：
- 学生列表（含 name, email）
- 每位学生的当前等级
- 每位学生的当前 streak 和 🔥 标识
- 每位学生的最后活跃日期

此视图对普通学生不可见，学生看不到其他学生的 gamification 数据。

## Acceptance criteria

- [x] 讲师登录后可在 dashboard 或学生列表中看到 gamification 数据
- [x] 学生账户登录后看不到任何其他学生的 gamification 数据
- [x] 学生列表中每位学生显示：等级、streak 天数、最后活跃日期
- [x] 讲师角色的用户不 earning points

## Blocked by

None — can start immediately

## User stories addressed

- US-6: As an instructor, I can see my students' gamification profiles (XP, level, streak), so that I can identify struggling students and provide targeted support.
- US-7: As a student, my gamification data is private from other students, so that I learn at my own pace without peer comparison or pressure.
- US-30: As an instructor, I can see my students' gamification data, so that I can identify students at risk of dropping off (e.g., broken streaks, low levels).
