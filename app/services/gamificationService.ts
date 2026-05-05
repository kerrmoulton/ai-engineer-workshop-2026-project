import { eq, and, desc, inArray, like } from "drizzle-orm";
import { getDb } from "~/db";
import {
  userPoints,
  pointTransactions,
  PointSource,
  lessonProgress,
  LessonProgressStatus,
  quizAttempts,
} from "~/db/schema";

// ─── Level Calculation ───────────────────────────────────────────────────────

const LEVEL_THRESHOLDS = [0, 100, 250, 450, 700, 1000];

function calculateLevel(totalPoints: number): { level: number; xpForCurrentLevel: number; xpForNextLevel: number } {
  let level = 1;
  for (let i = LEVEL_THRESHOLDS.length - 1; i >= 0; i--) {
    if (totalPoints >= LEVEL_THRESHOLDS[i]) {
      level = i + 1;
      break;
    }
  }
  const xpForCurrentLevel = LEVEL_THRESHOLDS[level - 1] ?? 0;
  const xpForNextLevel = LEVEL_THRESHOLDS[level] ?? LEVEL_THRESHOLDS[LEVEL_THRESHOLDS.length - 1] + 500;
  return { level, xpForCurrentLevel, xpForNextLevel };
}

export function getLevelTitle(level: number): string {
  if (level <= 2) return "Novice";
  if (level <= 4) return "Apprentice";
  if (level <= 6) return "Practitioner";
  if (level <= 8) return "Expert";
  return "Master";
}

// ─── Streak Utilities ─────────────────────────────────────────────────────────

function getTodayUtc(): string {
  const now = new Date();
  return now.toISOString().slice(0, 10); // YYYY-MM-DD in UTC
}

function getYesterdayUtc(): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

// ─── Core Service ────────────────────────────────────────────────────────────

export function getOrCreateUserPoints(userId: number) {
  const existing = getDb()
    .select()
    .from(userPoints)
    .where(eq(userPoints.userId, userId))
    .get();

  if (existing) return existing;

  const now = new Date().toISOString();
  return getDb()
    .insert(userPoints)
    .values({ userId, totalPoints: 0, level: 1, currentStreakDays: 0, longestStreakDays: 0, createdAt: now, updatedAt: now })
    .returning()
    .get();
}

export function updateStreak(userId: number): { currentStreakDays: number; longestStreakDays: number } {
  const row = getOrCreateUserPoints(userId);
  const today = getTodayUtc();
  const yesterday = getYesterdayUtc();

  if (row.lastActiveDate === today) {
    // Already active today, no streak change
    return { currentStreakDays: row.currentStreakDays, longestStreakDays: row.longestStreakDays };
  }

  let newStreak = 1;
  if (row.lastActiveDate === yesterday) {
    newStreak = row.currentStreakDays + 1;
  } else if (row.lastActiveDate !== null) {
    // Gap of more than 1 day
    newStreak = 1;
  }

  const newLongest = Math.max(newStreak, row.longestStreakDays);
  const now = new Date().toISOString();

  getDb().update(userPoints)
    .set({ currentStreakDays: newStreak, longestStreakDays: newLongest, lastActiveDate: today, updatedAt: now })
    .where(eq(userPoints.userId, userId))
    .run();

  return { currentStreakDays: newStreak, longestStreakDays: newLongest };
}

export function checkAndAwardStreakBonus(userId: number): boolean {
  const row = getOrCreateUserPoints(userId);
  if (row.currentStreakDays === 7) {
    // Only award if we haven't already awarded this bonus
    const existing = getDb()
      .select()
      .from(pointTransactions)
      .where(
        and(
          eq(pointTransactions.userId, userId),
          eq(pointTransactions.source, PointSource.StreakBonus)
        )
      )
      .get();
    if (!existing) {
      awardPoints(userId, PointSource.StreakBonus, undefined, 20);
      return true;
    }
  }
  return false;
}

export function awardPoints(
  userId: number,
  source: PointSource,
  sourceId: number | undefined,
  points: number
) {
  const row = getOrCreateUserPoints(userId);
  const prevLevel = row.level;
  const newTotal = row.totalPoints + points;
  const { level: newLevel } = calculateLevel(newTotal);
  const now = new Date().toISOString();

  getDb().insert(pointTransactions)
    .values({ userId, points, source, sourceId: sourceId ?? null, createdAt: now })
    .run();

  getDb().update(userPoints)
    .set({ totalPoints: newTotal, level: newLevel, updatedAt: now })
    .where(eq(userPoints.userId, userId))
    .run();

  return { prevLevel, newLevel, leveledUp: newLevel > prevLevel };
}

export function getUserGamificationProfile(userId: number) {
  const row = getOrCreateUserPoints(userId);
  const { level, xpForCurrentLevel, xpForNextLevel } = calculateLevel(row.totalPoints);
  const title = getLevelTitle(level);

  const today = getTodayUtc();
  const todayTxns = getDb()
    .select()
    .from(pointTransactions)
    .where(and(
      eq(pointTransactions.userId, userId),
      like(pointTransactions.createdAt, today + '%')
    ))
    .all();

  return {
    totalPoints: row.totalPoints,
    level,
    levelTitle: title,
    xpForCurrentLevel,
    xpForNextLevel,
    xpToNextLevel: xpForNextLevel - row.totalPoints,
    xpInCurrentLevel: row.totalPoints - xpForCurrentLevel,
    xpForLevel: xpForNextLevel - xpForCurrentLevel,
    currentStreak: row.currentStreakDays,
    longestStreak: row.longestStreakDays,
    pointsToday: todayTxns.reduce((sum: number, t: { points: number }) => sum + t.points, 0),
    lastActiveDate: row.lastActiveDate,
  };
}

export function getRecentTransactions(userId: number, limit: number = 5) {
  return getDb()
    .select()
    .from(pointTransactions)
    .where(eq(pointTransactions.userId, userId))
    .orderBy(desc(pointTransactions.createdAt), desc(pointTransactions.id))
    .limit(limit)
    .all();
}

export function getUserGamificationProfiles(userIds: number[]) {
  if (userIds.length === 0) return [];
  return getDb()
    .select()
    .from(userPoints)
    .where(inArray(userPoints.userId, userIds))
    .all();
}

export { getTodayUtc, getYesterdayUtc };

export function hasPassedQuiz(userId: number, quizId: number): boolean {
  const attempt = getDb()
    .select()
    .from(quizAttempts)
    .where(
      and(
        eq(quizAttempts.userId, userId),
        eq(quizAttempts.quizId, quizId),
        eq(quizAttempts.passed, true)
      )
    )
    .get();
  return !!attempt;
}

export function hasEarnedLessonPoints(userId: number, lessonId: number): boolean {
  const txn = getDb()
    .select()
    .from(pointTransactions)
    .where(
      and(
        eq(pointTransactions.userId, userId),
        eq(pointTransactions.source, PointSource.LessonComplete),
        eq(pointTransactions.sourceId, lessonId)
      )
    )
    .get();
  return !!txn;
}

export function backfillPointsForUser(userId: number) {
  const existing = getDb()
    .select()
    .from(userPoints)
    .where(eq(userPoints.userId, userId))
    .get();

  if (existing) return; // already exists — skip

  const now = new Date().toISOString();

  // Count completed lessons
  const completedLessons = getDb()
    .select()
    .from(lessonProgress)
    .where(
      and(
        eq(lessonProgress.userId, userId),
        eq(lessonProgress.status, LessonProgressStatus.Completed)
      )
    )
    .all();

  let totalPoints = completedLessons.length * 10;

  // Count passed quizzes (only first pass counts)
  const passedAttempts = getDb()
    .select()
    .from(quizAttempts)
    .where(
      and(eq(quizAttempts.userId, userId), eq(quizAttempts.passed, true))
    )
    .all();

  // Group by quizId, keep first passing attempt
  const seenQuizzes = new Set<number>();
  for (const attempt of passedAttempts) {
    if (!seenQuizzes.has(attempt.quizId)) {
      seenQuizzes.add(attempt.quizId);
      const points = attempt.score >= 1.0 ? 25 : 15;
      totalPoints += points;
    }
  }

  const { level } = calculateLevel(totalPoints);

  getDb().insert(userPoints)
    .values({
      userId,
      totalPoints,
      level,
      currentStreakDays: 0,
      longestStreakDays: 0,
      createdAt: now,
      updatedAt: now,
    })
    .run();

  // Log backfill transactions
  for (const lesson of completedLessons) {
    getDb().insert(pointTransactions)
      .values({
        userId,
        points: 10,
        source: PointSource.Backfill,
        sourceId: lesson.lessonId,
        createdAt: now,
      })
      .run();
  }

  const quizSeen = new Set<number>();
  for (const attempt of passedAttempts) {
    if (!quizSeen.has(attempt.quizId)) {
      quizSeen.add(attempt.quizId);
      const points = attempt.score >= 1.0 ? 25 : 15;
      getDb().insert(pointTransactions)
        .values({
          userId,
          points,
          source: PointSource.Backfill,
          sourceId: attempt.quizId,
          createdAt: now,
        })
        .run();
    }
  }
}
