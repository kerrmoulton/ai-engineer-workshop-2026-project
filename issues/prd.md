# Gamification System — PRD

## Problem Statement

Students are signing up and completing lessons, but have no sense of accumulated progress beyond a binary "lesson complete" checkbox. One student reported completing 40 lessons with nothing to show for it. Retention suffers because learners don't feel the momentum of their effort. Quizzes exist but carry no motivational weight. The goal is to make learning feel rewarding and progress-visible, without introducing competitive or social pressure.

---

## Solution

A private gamification system for each student that surfaces visible, accumulating progress through points, levels, and streaks. Progress is visible only to the individual student (and instructors in an oversight capacity). No leaderboards, no peer comparison, no social features.

---

## User Stories

### Points System

1. As a student, I earn 10 XP each time I complete a lesson, so that my effort accumulates visibly over time.
2. As a student, I earn 15 XP when I pass a quiz (score ≥ 70%), so that quiz performance feels rewarding.
3. As a student, I earn an additional 10 XP bonus (25 total) when I achieve a perfect quiz score (100%), so that mastery is uniquely recognized.
4. As a student, I never lose XP for failed quizzes, so that attempting quizzes remains encouraging rather than punishing.
5. As a student, I can retake quizzes unlimited times, but I only earn points on my first passing attempt, so that I can learn from mistakes without farming points.
6. As an instructor, I can see my students' gamification profiles (XP, level, streak), so that I can identify struggling students and provide targeted support.
7. As a student, my gamification data is private from other students, so that I learn at my own pace without peer comparison or pressure.

### Level Progression

8. As a student, I advance through named levels (Novice → Apprentice → Practitioner → Expert → Master) as I earn XP, so that I have clear milestones to aim for.
9. As a student, I see a progress bar toward my next level on my dashboard, so that I know how close I am to the next milestone.
10. As a student, my level is purely aspirational — no course content is locked behind level gates, so that all material remains accessible regardless of progress.
11. As a student, I see a brief "Level Up!" celebration when I advance, so that advancement feels like an achievement moment.
12. As a student, my level title is displayed on my profile, so that I can share my progress (privately) if I choose.
13. As a student, my XP and level are platform-wide (across all enrolled courses), so that all my learning contributes to a single sense of progress.
14. As a student who has completed many lessons before gamification existed, I see retroactive XP calculated on my first login after launch, so that my prior effort is recognized immediately.

### Streak System

15. As a student, my streak increments each calendar day I complete at least one lesson or quiz, so that consistent daily engagement is encouraged.
16. As a student, I see my current streak count prominently displayed (e.g., "🔥 7-day streak"), so that maintaining the chain feels motivating.
17. As a student, my streak breaks if I miss a calendar day, so that the streak mechanic creates genuine daily engagement pressure.
18. As a student, I earn a +20 XP bonus once when I reach a 7-day streak, so that sustained engagement is uniquely rewarded.
19. As a student, I see milestone celebrations at 3, 7, 14, 30, 60, and 90 days, so that long streaks are specially acknowledged without celebrating every single day.
20. As a student, my longest-ever streak is tracked and displayed, so that I have a personal record to beat.
21. As a student, my streak is based on UTC midnight, so that the platform has a consistent definition of "day."
22. As a student who existed before streaks were introduced, my streak starts at 0 on launch day, so that the system is not retroactively claiming I had a streak.

### Quiz Integration

23. As a student, I cannot attempt a quiz until I have completed (or started) its parent lesson, so that the lesson-quiz sequence is preserved.
24. As a student, after completing a quiz I see a result card (not just a toast) showing my score, points earned, and updated streak status, so that quiz completion feels like a satisfying moment.
25. As a student who passed a quiz before gamification existed, that quiz counts toward my XP on first login post-launch, so that my prior quiz work is recognized.
26. As a student who achieves a perfect quiz score, I see a "Perfect score! +10 bonus XP" message, so that mastery is clearly celebrated.

### Dashboard & Visibility

27. As a student, my dashboard shows a gamification widget displaying my current level, XP progress bar, streak, and total points, so that my progress is visible at a glance on every login.
28. As a student, when I complete a lesson, I see a brief "+10 XP" floating animation and streak update, so that completion feels rewarding in the moment.
29. As a student, my profile displays my level, total XP, longest streak, and level title, so that I have a summary view of my achievements.
30. As an instructor, I can see my students' gamification data, so that I can identify students at risk of dropping off (e.g., broken streaks, low levels).

### Course Completion

31. As a student who completes all lessons in a course, I see a "Course Complete!" celebration, so that finishing a course feels like a meaningful milestone.
32. As a student who completes a course before gamification existed, that course completion is recognized on first login post-launch.

---

## Implementation Decisions

### Database Schema

**New table: `userPoints`**
- `userId` — FK to users, unique singleton per user
- `totalPoints` — integer, default 0
- `level` — integer, default 1
- `currentStreakDays` — integer, default 0
- `longestStreakDays` — integer, default 0
- `lastActiveDate` — ISO date string, nullable
- `createdAt` — timestamp
- `updatedAt` — timestamp

**New table: `pointTransactions`**
- `id` — auto-increment PK
- `userId` — FK to users
- `points` — integer (positive for earned)
- `source` — enum: `lesson_complete | quiz_passed | quiz_perfect | streak_bonus`
- `sourceId` — nullable integer (lessonId or quizId for reference)
- `createdAt` — timestamp

This is an immutable append-only log. The `userPoints` row is the source of truth for current state; transactions are for audit and history.

### Migration

A single Drizzle migration adds both tables and establishes foreign key relationships to `users`, `lessons`, and `quizzes` tables.

### Gamification Service (`gamificationService.ts`)

Core functions:

- `getOrCreateUserPoints(userId)` — upsert and return `UserPoints` row
- `awardPoints(userId, source, sourceId?, points)` — add points, update level, log transaction. All within a SQLite transaction.
- `getUserGamificationProfile(userId)` — returns `{ totalPoints, level, levelTitle, xpToNextLevel, currentStreak, longestStreak, pointsToday }`
- `updateStreak(userId)` — called after any point-earning action. Compares `lastActiveDate` to today (UTC). Increments `currentStreakDays` if contiguous, resets to 1 if new day, resets to 0 if gap > 1 day. Updates `longestStreakDays` if exceeded.
- `checkAndAwardStreakBonus(userId)` — called after streak update. Awards +20 XP if `currentStreakDays === 7`.
- `calculateLevel(totalPoints)` — piecewise linear: Level 1 at 0 XP, Level 2 at 100 XP, Level 3 at 250 XP, Level 4 at 450 XP, Level 5 at 700 XP, Level 6 at 1000 XP, and so on. Returns `{ level, xpForCurrentLevel, xpForNextLevel }`.
- `backfillPointsForUser(userId)` — on first login post-launch, sum past lesson completions and quiz passes from `lessonProgress` and `quizAttempts` tables. Awards once. Marks as backfilled so it does not run again.
- `getRecentTransactions(userId, limit)` — returns last N `pointTransactions` for display in dashboard.

### Level Titles

| Level | Title |
|-------|-------|
| 1 | Novice |
| 2 | Novice |
| 3 | Apprentice |
| 4 | Apprentice |
| 5 | Practitioner |
| 6 | Practitioner |
| 7 | Expert |
| 8 | Expert |
| 9 | Master |
| 10+ | Master |

### Points Earning Rules

| Action | Points | Source identifier |
|--------|--------|-------------------|
| Complete a lesson | 10 | lessonId |
| Pass a quiz (first time) | 15 | quizId |
| Perfect quiz score (first time) | +10 bonus (total 25) | quizId |
| Reach 7-day streak | 20 | streak |

Points are never deducted. Only the first passing attempt for a given quiz earns points.

### Streak Rules

- "Active day" = at least one lesson completed OR quiz passed on a given UTC calendar day.
- Streak increments on first qualifying action of a new consecutive UTC day.
- Streak resets to 1 (not 0) on a new consecutive day. Resets to 0 only if a full calendar day is missed.
- Streak bonus of 20 XP triggers once when `currentStreakDays === 7`.

### Retroactivity

On the first login of an existing user (detected by the absence of a `userPoints` row), the system:
1. Queries `lessonProgress` for all rows where `status = 'completed'` for this user
2. Queries `quizAttempts` for all rows where `passed = true` for this user
3. Awards 10 XP per completed lesson, 15 XP per passed quiz (25 if perfect)
4. Creates the `userPoints` row with calculated totals
5. Does NOT backfill streak — all existing users start at streak = 0 on launch day

### Service Layer Changes

- `progressService.ts` — no changes to existing logic. After `markLessonComplete()` is called, it triggers `gamificationService.awardPoints()`.
- `quizService.ts` (or wherever quiz attempts are recorded) — after a passing quiz attempt, triggers `gamificationService.awardPoints()` if this is the user's first passing attempt for this quiz.

### Route Changes

**`dashboard.tsx`**
- Calls `getUserGamificationProfile(userId)` and renders `GamificationWidget`
- Shows recent `pointTransactions` as a small activity feed

**`lessons.$lessonId.tsx`**
- On "Mark Complete" form submission, after `markLessonComplete()` succeeds, displays `XpGainToast` with "+10 XP" animation and streak update

**Quiz result route (or modal)**
- After quiz submission, displays result card with score, XP earned, streak update, and level progress bar nudge

### UI Components

**`GamificationWidget`** — displayed on dashboard
- Level badge (number + title)
- XP progress bar with "X / Y XP to next level" label
- 🔥 streak counter with day count
- Total points display

**`XpGainToast`** — brief floating "+10 XP" animation on lesson/quiz completion
- Appears inline near the completion button
- Auto-dismisses after 2 seconds
- No sound

**`LevelUpModal`** — shown when a student crosses into a new level
- Overlay with level title and celebration
- Auto-dismisses after 3 seconds
- No sound

### Instructor View

Instructors have the `instructor` role. A new section in the instructor dashboard (or a filter on the students list) shows:
- Student name + email
- Current level
- Current streak (with 🔥 indicator)
- Last active date

This is scoped to instructors only. No student can see another student's data.

---

## Testing Decisions

### What Makes a Good Test

- Test **external behavior only** — service return values, database state changes, and public API contracts.
- Do not test internal implementation details (e.g., the piecewise linear calculation formula directly — test its outputs).
- Each test should be independently runnable with a fresh database state.
- Use the existing test infrastructure (Vitest + a test database helper that runs migrations and seeds minimal data).

### Modules to Test

**`gamificationService.calculateLevel`**
- Given 0 XP → level 1
- Given 100 XP → level 2
- Given 250 XP → level 3
- Given 99 XP → level 1 (boundary)
- Given 100 XP → level 2 (boundary)
- Given 1000 XP → level 6

**`gamificationService.updateStreak`**
- First activity day → streak becomes 1
- Two consecutive days → streak becomes 2
- Miss a day → streak resets to 1
- New day, already active today → streak unchanged (no double-count)
- Beat longest streak → longestStreakDays updates

**`gamificationService.awardPoints`**
- Award points → `totalPoints` increases
- Award points → `pointTransactions` row created with correct source
- Award points → level recalculated if threshold crossed
- Second attempt on same quiz → no additional points awarded

**`gamificationService.backfillPointsForUser`**
- User with 5 completed lessons and 2 passed quizzes → correct total XP awarded
- User with existing `userPoints` row → backfill does not run again
- User with a perfect quiz score → 25 XP awarded (not 15)

**`gamificationService.getUserGamificationProfile`**
- Returns correct level title for each level range
- Returns correct XP progress values
- Returns streak = 0 for new user
- Returns streak incremented after activity

### Prior Art

The existing `progressService.test.ts` and `userService.test.ts` in the codebase follow a pattern of:
- Importing the service functions directly
- Using a test helper that manages a temporary test DB
- Calling service functions and asserting on return values and DB state

Follow the same patterns. Do not introduce a new testing convention.

---

## Out of Scope

- **Leaderboards** or any form of peer ranking — explicitly excluded per client brief
- **Badges or achievements** — deferred to v2
- **Sound effects** — not appropriate for professional context
- **Content gating** by level — levels are purely aspirational in v1
- **Grace period / streak freeze** — missing a day always breaks the streak in v1
- **Per-course XP pools** — all XP is platform-wide
- **Social sharing** of progress
- **Mobile-specific UI** — responsive adaptations deferred to when mobile usage patterns are observed
- **Certificates** upon course completion
- **Gamification onboarding tour** for new users — the widget simply appears when the user has data

---

## Further Notes

**Retroactivity one-time event:** The backfill logic must be idempotent — check for existing `userPoints` row before creating. This runs on every login for pre-existing users until the row exists, at which point it short-circuits.

**Timezone strategy:** All streak calculations use UTC dates. `lastActiveDate` is stored as an ISO date string (YYYY-MM-DD in UTC). Comparisons are done on UTC date boundaries only. This avoids complexity with user-level timezone handling in v1.

**Transactionality:** All point awards and streak updates happen inside a SQLite transaction. If streak bonus should fire but the transaction fails midway, the entire operation rolls back — no partial state.

**No caching layer in v1:** `getUserGamificationProfile` hits the database directly. With SQLite and a single-user gamification object, there is no performance need for caching. If this becomes a bottleneck in profiling, it can be added later without API changes.
