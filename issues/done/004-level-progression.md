## Parent PRD

`issues/prd.md`

## What to build

XP → 等级转换和升级弹窗。当学生累计 XP 达到阈值时：
1. 等级自动更新（Level 1: 0 XP, Level 2: 100 XP, Level 3: 250 XP, Level 4: 450 XP, Level 5: 700 XP, Level 6: 1000 XP，以此类推）
2. 等级标题对应（Level 1-2: Novice, 3-4: Apprentice, 5-6: Practitioner, 7-8: Expert, 9+: Master）
3. 升级时显示 "Level Up!" 弹窗（LevelUpModal），3秒自动消失
4. 只在跨入新等级时触发弹窗，同等级内 XP 累加不触发

## Acceptance criteria

- [x] 0 XP → Level 1 (Novice)
- [x] 累计 100 XP → Level 2 (Novice)
- [x] 累计 250 XP → Level 3 (Apprentice)
- [x] 累计 1000 XP → Level 6 (Practitioner)
- [x] 升级时出现 LevelUpModal，显示新等级标题，3秒自动关闭
- [x] 同等级内 XP 累加不重复触发弹窗
- [x] 等级标题正确对应（1-2: Novice, 3-4: Apprentice, 5-6: Practitioner, 7-8: Expert, 9+: Master）

## Blocked by

None — can start immediately

## User stories addressed

- US-8: As a student, I advance through named levels (Novice → Apprentice → Practitioner → Expert → Master) as I earn XP, so that I have clear milestones to aim for.
- US-10: As a student, my level is purely aspirational — no course content is locked behind level gates, so that all material remains accessible regardless of progress.
- US-11: As a student, I see a brief "Level Up!" celebration when I advance, so that advancement feels like an achievement moment.
- US-13: As a student, my XP and level are platform-wide (across all enrolled courses), so that all my learning contributes to a single sense of progress.
