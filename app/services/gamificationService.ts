import { and, eq } from "drizzle-orm";
import { db } from "~/db";
import {
  lessonProgress,
  LessonProgressStatus,
  pointTransactions,
  PointTransactionSource,
  quizAttempts,
  userPoints,
} from "~/db/schema";

const LEVEL_THRESHOLDS = [0, 100, 250, 450, 700, 1000];
const ONE_DAY_MS = 24 * 60 * 60 * 1000;

export function calculateLevel(totalPoints: number) {
  let level = 1;

  for (let i = 0; i < LEVEL_THRESHOLDS.length; i++) {
    if (totalPoints >= LEVEL_THRESHOLDS[i]) {
      level = i + 1;
    }
  }

  const finalDefinedThreshold = LEVEL_THRESHOLDS.at(-1)!;

  if (totalPoints >= finalDefinedThreshold) {
    level =
      LEVEL_THRESHOLDS.length +
      Math.floor((totalPoints - finalDefinedThreshold) / 300);
  }

  const xpForCurrentLevel =
    LEVEL_THRESHOLDS[level - 1] ??
    finalDefinedThreshold + (level - LEVEL_THRESHOLDS.length) * 300;
  const xpForNextLevel =
    LEVEL_THRESHOLDS[level] ?? xpForCurrentLevel + 300;

  return { level, xpForCurrentLevel, xpForNextLevel };
}

export function getLevelTitle(level: number) {
  if (level >= 9) return "Master";
  if (level >= 7) return "Expert";
  if (level >= 5) return "Practitioner";
  if (level >= 3) return "Apprentice";
  return "Novice";
}

export function getOrCreateUserPoints(userId: number) {
  const existing = db
    .select()
    .from(userPoints)
    .where(eq(userPoints.userId, userId))
    .get();

  if (existing) return existing;

  return backfillPointsForUser(userId);
}

export function backfillPointsForUser(userId: number) {
  const existing = db
    .select()
    .from(userPoints)
    .where(eq(userPoints.userId, userId))
    .get();

  if (existing) return existing;

  return db.transaction((tx) => {
    const completedLessons = tx
      .select()
      .from(lessonProgress)
      .where(
        and(
          eq(lessonProgress.userId, userId),
          eq(lessonProgress.status, LessonProgressStatus.Completed)
        )
      )
      .orderBy(lessonProgress.id)
      .all();
    const passedAttempts = tx
      .select()
      .from(quizAttempts)
      .where(
        and(eq(quizAttempts.userId, userId), eq(quizAttempts.passed, true))
      )
      .orderBy(quizAttempts.id)
      .all();
    const passedQuizzes = new Map<number, { isPerfect: boolean }>();

    for (const attempt of passedAttempts) {
      const existingQuiz = passedQuizzes.get(attempt.quizId);
      passedQuizzes.set(attempt.quizId, {
        isPerfect: (existingQuiz?.isPerfect ?? false) || attempt.score === 1,
      });
    }

    const lessonPoints = completedLessons.length * 10;
    const quizPoints = Array.from(passedQuizzes.values()).reduce(
      (sum, quiz) => sum + (quiz.isPerfect ? 25 : 15),
      0
    );
    const totalPoints = lessonPoints + quizPoints;
    const { level } = calculateLevel(totalPoints);
    const now = new Date().toISOString();
    const created = tx
      .insert(userPoints)
      .values({
        userId,
        totalPoints,
        level,
        currentStreakDays: 0,
        longestStreakDays: 0,
        lastActiveDate: null,
        createdAt: now,
        updatedAt: now,
      })
      .returning()
      .get();

    for (const progress of completedLessons) {
      tx.insert(pointTransactions)
        .values({
          userId,
          points: 10,
          source: PointTransactionSource.LessonComplete,
          sourceId: progress.lessonId,
          createdAt: progress.completedAt ?? now,
        })
        .run();
    }

    for (const [quizId, quiz] of passedQuizzes) {
      tx.insert(pointTransactions)
        .values({
          userId,
          points: 15,
          source: PointTransactionSource.QuizPassed,
          sourceId: quizId,
          createdAt: now,
        })
        .run();

      if (quiz.isPerfect) {
        tx.insert(pointTransactions)
          .values({
            userId,
            points: 10,
            source: PointTransactionSource.QuizPerfect,
            sourceId: quizId,
            createdAt: now,
          })
          .run();
      }
    }

    return created;
  });
}

export function awardPoints(
  userId: number,
  source: PointTransactionSource,
  sourceId: number | null,
  points: number
) {
  const existingTransaction =
    sourceId === null
      ? undefined
      : db
          .select()
          .from(pointTransactions)
          .where(
            and(
              eq(pointTransactions.userId, userId),
              eq(pointTransactions.source, source),
              eq(pointTransactions.sourceId, sourceId)
            )
          )
          .get();

  if (existingTransaction) {
    return {
      pointsAwarded: 0,
      profile: getUserGamificationProfile(userId),
      levelUp: null,
    };
  }

  const result = db.transaction((tx) => {
    const current =
      tx
        .select()
        .from(userPoints)
        .where(eq(userPoints.userId, userId))
        .get() ??
      tx
        .insert(userPoints)
        .values({ userId })
        .returning()
        .get();

    const now = new Date().toISOString();
    const previousLevel = calculateLevel(current.totalPoints).level;
    const streak = calculateNextStreak(current, now);
    const existingStreakBonus = tx
      .select()
      .from(pointTransactions)
      .where(
        and(
          eq(pointTransactions.userId, userId),
          eq(pointTransactions.source, PointTransactionSource.StreakBonus)
        )
      )
      .get();
    const streakBonusPoints =
      streak.currentStreakDays === 7 && !existingStreakBonus ? 20 : 0;
    const totalPoints = current.totalPoints + points + streakBonusPoints;
    const { level } = calculateLevel(totalPoints);

    const updated = tx
      .update(userPoints)
      .set({
        totalPoints,
        level,
        currentStreakDays: streak.currentStreakDays,
        longestStreakDays: streak.longestStreakDays,
        lastActiveDate: streak.lastActiveDate,
        updatedAt: now,
      })
      .where(eq(userPoints.id, current.id))
      .returning()
      .get();

    tx.insert(pointTransactions)
      .values({
        userId,
        points,
        source,
        sourceId,
        createdAt: now,
      })
      .run();

    if (streakBonusPoints > 0) {
      tx.insert(pointTransactions)
        .values({
          userId,
          points: streakBonusPoints,
          source: PointTransactionSource.StreakBonus,
          sourceId: null,
          createdAt: now,
        })
          .run();
    }

    return { updated, previousLevel };
  });

  const profile = toProfile(result.updated);
  const levelUp =
    profile.level > result.previousLevel
      ? {
          fromLevel: result.previousLevel,
          toLevel: profile.level,
          levelTitle: profile.levelTitle,
        }
      : null;

  return {
    pointsAwarded: points,
    profile,
    levelUp,
  };
}

function calculateNextStreak(
  points: typeof userPoints.$inferSelect,
  timestamp: string
) {
  const today = toUtcDate(timestamp);

  if (points.lastActiveDate === today) {
    return {
      currentStreakDays: points.currentStreakDays,
      longestStreakDays: points.longestStreakDays,
      lastActiveDate: points.lastActiveDate,
    };
  }

  const nextCurrentStreak =
    points.lastActiveDate && daysBetween(points.lastActiveDate, today) === 1
      ? points.currentStreakDays + 1
      : 1;

  return {
    currentStreakDays: nextCurrentStreak,
    longestStreakDays: Math.max(points.longestStreakDays, nextCurrentStreak),
    lastActiveDate: today,
  };
}

function toUtcDate(timestamp: string) {
  return new Date(timestamp).toISOString().slice(0, 10);
}

function daysBetween(startDate: string, endDate: string) {
  const start = Date.parse(`${startDate}T00:00:00.000Z`);
  const end = Date.parse(`${endDate}T00:00:00.000Z`);
  return Math.round((end - start) / ONE_DAY_MS);
}

export function awardLessonCompletionPoints(userId: number, lessonId: number) {
  return awardPoints(
    userId,
    PointTransactionSource.LessonComplete,
    lessonId,
    10
  );
}

export function awardQuizPassingPoints(
  userId: number,
  quizId: number,
  isPerfect: boolean
) {
  const passAward = awardPoints(
    userId,
    PointTransactionSource.QuizPassed,
    quizId,
    15
  );

  if (passAward.pointsAwarded === 0 || !isPerfect) {
    return {
      pointsAwarded: passAward.pointsAwarded,
      perfectBonusAwarded: false,
      profile: passAward.profile,
      levelUp: passAward.levelUp,
    };
  }

  const perfectAward = awardPoints(
    userId,
    PointTransactionSource.QuizPerfect,
    quizId,
    10
  );

  return {
    pointsAwarded: passAward.pointsAwarded + perfectAward.pointsAwarded,
    perfectBonusAwarded: perfectAward.pointsAwarded > 0,
    profile: perfectAward.profile,
    levelUp: perfectAward.levelUp ?? passAward.levelUp,
  };
}

export function getUserGamificationProfile(userId: number) {
  return toProfile(getOrCreateUserPoints(userId));
}

function toProfile(points: typeof userPoints.$inferSelect) {
  const levelProgress = calculateLevel(points.totalPoints);

  return {
    totalPoints: points.totalPoints,
    level: levelProgress.level,
    levelTitle: getLevelTitle(levelProgress.level),
    xpForCurrentLevel: levelProgress.xpForCurrentLevel,
    xpForNextLevel: levelProgress.xpForNextLevel,
    xpToNextLevel: Math.max(
      levelProgress.xpForNextLevel - points.totalPoints,
      0
    ),
    progressPercent:
      ((points.totalPoints - levelProgress.xpForCurrentLevel) /
        (levelProgress.xpForNextLevel - levelProgress.xpForCurrentLevel)) *
      100,
    currentStreak: points.currentStreakDays,
    longestStreak: points.longestStreakDays,
    lastActiveDate: points.lastActiveDate,
  };
}
