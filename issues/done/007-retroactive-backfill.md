## Parent PRD

`issues/prd.md`

## What to build

历史数据补发。现有用户（launch 前已有 `lessonProgress` 和 `quizAttempts` 记录）首次登录 gamification 系统时：
1. 检测 `userPoints` 行是否已存在（不存在才触发）
2. 查询该用户所有 `lessonProgress.status = 'completed'` → 每条 +10 XP
3. 查询该用户所有 `quizAttempts.passed = true`（首次 passing attempt）→ 每条 +15 XP（或 +25 若满分）
4. 创建 `userPoints` 行，填入计算后的 totalPoints 和 level
5. 写入对应 transaction 日志（source 标注为 backfill）
6. Streak 不补发，从 0 开始
7. 幂等：已存在 `userPoints` 行的用户不再触发

## Acceptance criteria

- [x] 首次登录的现有用户看到历史 lesson completions 换算的 XP
- [x] 首次登录的现有用户看到历史 passed quizzes 换算的 XP（含 perfect score 加成）
- [x] 已有 `userPoints` 行的用户登录不重复补发
- [x] 补发的 transaction 有明确标记（source = `backfill` 或类似）
- [x] Streak 不做补发，从 0 开始
- [x] 补发 XP 正确计入等级（可能一次性升到较高等级）
- [x] 新注册用户不受影响（走正常流程）

## Blocked by

None — can start immediately

## User stories addressed

- US-14: As a student who has completed many lessons before gamification existed, I see retroactive XP calculated on my first login after launch, so that my prior effort is recognized immediately.
- US-22: As a student who existed before streaks were introduced, my streak starts at 0 on launch day, so that the system is not retroactively claiming I had a streak.
- US-25: As a student who passed a quiz before gamification existed, that quiz counts toward my XP on first login post-launch, so that my prior quiz work is recognized.
