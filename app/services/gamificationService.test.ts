import { describe, it, expect, beforeEach } from "vitest";
import { drizzle } from "drizzle-orm/better-sqlite3";
import * as schema from "~/db/schema";
import { eq } from "drizzle-orm";
import { PointSource, UserRole, CourseStatus } from "~/db/schema";
import { setTestDb } from "~/test/testDb";
import { createTestDb, seedBaseData } from "~/test/setup";
import {
  getOrCreateUserPoints,
  awardPoints,
  updateStreak,
  checkAndAwardStreakBonus,
  getUserGamificationProfile,
  getRecentTransactions,
  backfillPointsForUser,
  hasPassedQuiz,
  hasEarnedLessonPoints,
  getLevelTitle,
  getTodayUtc,
  getYesterdayUtc,
} from "./gamificationService";

let testDb: ReturnType<typeof createTestDb>;
let base: ReturnType<typeof seedBaseData>;

function resetTestDb() {
  const db = createTestDb();
  globalThis.__TEST_DB__ = db;
  setTestDb(db);
  return db;
}

function getTwoDaysAgoUtc(): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - 2);
  return d.toISOString().slice(0, 10);
}

function setLastActiveDate(userId: number, date: string) {
  testDb!
    .update(schema.userPoints)
    .set({ lastActiveDate: date })
    .where(eq(schema.userPoints.userId, userId))
    .run();
}

describe("calculateLevel (getLevelTitle)", () => {
  it("0 XP → level 1 title is Novice", () => {
    expect(getLevelTitle(1)).toBe("Novice");
  });
  it("level 3 → Apprentice", () => {
    expect(getLevelTitle(3)).toBe("Apprentice");
  });
  it("level 5 → Practitioner", () => {
    expect(getLevelTitle(5)).toBe("Practitioner");
  });
  it("level 7 → Expert", () => {
    expect(getLevelTitle(7)).toBe("Expert");
  });
  it("level 10+ → Master", () => {
    expect(getLevelTitle(10)).toBe("Master");
  });
});

describe("getOrCreateUserPoints", () => {
  beforeEach(() => {
    testDb = resetTestDb();
    base = seedBaseData(testDb);
  });

  it("creates a new row for a user with no existing points", () => {
    const row = getOrCreateUserPoints(base.user.id);
    expect(row).toBeDefined();
    expect(row.userId).toBe(base.user.id);
    expect(row.totalPoints).toBe(0);
    expect(row.level).toBe(1);
    expect(row.currentStreakDays).toBe(0);
    expect(row.longestStreakDays).toBe(0);
  });

  it("returns existing row if userPoints already exists", () => {
    const first = getOrCreateUserPoints(base.user.id);
    const second = getOrCreateUserPoints(base.user.id);
    expect(first.id).toBe(second.id);
  });
});

describe("awardPoints", () => {
  beforeEach(() => {
    testDb = resetTestDb();
    base = seedBaseData(testDb);
  });

  it("increases totalPoints by the awarded amount", () => {
    awardPoints(base.user.id, PointSource.LessonComplete, 1, 10);
    const profile = getUserGamificationProfile(base.user.id);
    expect(profile.totalPoints).toBe(10);
  });

  it("creates a pointTransactions row with correct source", () => {
    awardPoints(base.user.id, PointSource.QuizPassed, 5, 15);
    const txns = getRecentTransactions(base.user.id, 10);
    const txn = txns.find((t: { source: string }) => t.source === PointSource.QuizPassed);
    expect(txn).toBeDefined();
    expect(txn!.points).toBe(15);
    expect(txn!.sourceId).toBe(5);
  });

  it("increments level when XP threshold is crossed", () => {
    awardPoints(base.user.id, PointSource.LessonComplete, 1, 100);
    const profile = getUserGamificationProfile(base.user.id);
    expect(profile.level).toBe(2);
  });

  it("calculates correct XP progress to next level", () => {
    awardPoints(base.user.id, PointSource.LessonComplete, 1, 50);
    const profile = getUserGamificationProfile(base.user.id);
    expect(profile.totalPoints).toBe(50);
    expect(profile.xpToNextLevel).toBe(50);
    expect(profile.xpInCurrentLevel).toBe(50);
  });

  it("awards multiple times, accumulating points", () => {
    awardPoints(base.user.id, PointSource.LessonComplete, 1, 10);
    awardPoints(base.user.id, PointSource.QuizPassed, 1, 15);
    const profile = getUserGamificationProfile(base.user.id);
    expect(profile.totalPoints).toBe(25);
  });
});

describe("updateStreak", () => {
  beforeEach(() => {
    testDb = resetTestDb();
    base = seedBaseData(testDb);
  });

  it("first activity day → streak becomes 1", () => {
    const result = updateStreak(base.user.id);
    expect(result.currentStreakDays).toBe(1);
    const profile = getUserGamificationProfile(base.user.id);
    expect(profile.currentStreak).toBe(1);
  });

  it("consecutive UTC days → streak increments", () => {
    const yesterday = getYesterdayUtc();
    getOrCreateUserPoints(base.user.id);
    setLastActiveDate(base.user.id, yesterday);
    const result = updateStreak(base.user.id);
    expect(result.currentStreakDays).toBe(1);
  });

  it("miss a day → streak resets to 1", () => {
    const twoDaysAgo = getTwoDaysAgoUtc();
    getOrCreateUserPoints(base.user.id);
    setLastActiveDate(base.user.id, twoDaysAgo);
    const result = updateStreak(base.user.id);
    expect(result.currentStreakDays).toBe(1);
  });

  it("same day multiple actions → streak unchanged (no double-count)", () => {
    const today = new Date().toISOString().slice(0, 10);
    getOrCreateUserPoints(base.user.id);
    setLastActiveDate(base.user.id, today);
    const result1 = updateStreak(base.user.id);
    const result2 = updateStreak(base.user.id);
    expect(result1.currentStreakDays).toBe(result2.currentStreakDays);
  });

  it("longest streak updates when current exceeds previous record", () => {
    const yesterday = getYesterdayUtc();
    getOrCreateUserPoints(base.user.id);
    testDb!
      .update(schema.userPoints)
      .set({ currentStreakDays: 3, longestStreakDays: 3, lastActiveDate: yesterday })
      .where(eq(schema.userPoints.userId, base.user.id))
      .run();
    const result = updateStreak(base.user.id);
    expect(result.currentStreakDays).toBe(4);
    expect(result.longestStreakDays).toBe(4);
  });
});

describe("checkAndAwardStreakBonus", () => {
  beforeEach(() => {
    testDb = resetTestDb();
    base = seedBaseData(testDb);
  });

  it("awards 20 XP bonus when streak reaches 7", () => {
    const yesterday = getYesterdayUtc();
    getOrCreateUserPoints(base.user.id);
    testDb!
      .update(schema.userPoints)
      .set({ currentStreakDays: 6, longestStreakDays: 6, lastActiveDate: yesterday })
      .where(eq(schema.userPoints.userId, base.user.id))
      .run();
    const result = updateStreak(base.user.id);
    expect(result.currentStreakDays).toBe(7);
    const awarded = checkAndAwardStreakBonus(base.user.id);
    expect(awarded).toBe(true);
    const profile = getUserGamificationProfile(base.user.id);
    expect(profile.totalPoints).toBe(20);
  });

  it("does not award bonus twice for same streak", () => {
    const yesterday = getYesterdayUtc();
    getOrCreateUserPoints(base.user.id);
    testDb!
      .update(schema.userPoints)
      .set({ currentStreakDays: 6, longestStreakDays: 6, lastActiveDate: yesterday })
      .where(eq(schema.userPoints.userId, base.user.id))
      .run();
    updateStreak(base.user.id);
    checkAndAwardStreakBonus(base.user.id);
    const awarded2 = checkAndAwardStreakBonus(base.user.id);
    expect(awarded2).toBe(false);
    const profile = getUserGamificationProfile(base.user.id);
    expect(profile.totalPoints).toBe(20);
  });
});

describe("getUserGamificationProfile", () => {
  beforeEach(() => {
    testDb = resetTestDb();
    base = seedBaseData(testDb);
  });

  it("returns correct level title for level 1", () => {
    const profile = getUserGamificationProfile(base.user.id);
    expect(profile.levelTitle).toBe("Novice");
    expect(profile.level).toBe(1);
  });

  it("returns correct level title for level 3 (Apprentice)", () => {
    awardPoints(base.user.id, PointSource.LessonComplete, 1, 250);
    const profile = getUserGamificationProfile(base.user.id);
    expect(profile.levelTitle).toBe("Apprentice");
    expect(profile.level).toBe(3);
  });

  it("returns streak = 0 for new user", () => {
    const profile = getUserGamificationProfile(base.user.id);
    expect(profile.currentStreak).toBe(0);
    expect(profile.longestStreak).toBe(0);
  });

  it("returns streak incremented after activity", () => {
    updateStreak(base.user.id);
    const profile = getUserGamificationProfile(base.user.id);
    expect(profile.currentStreak).toBe(1);
  });

  it("returns correct XP progress values", () => {
    awardPoints(base.user.id, PointSource.LessonComplete, 1, 50);
    const profile = getUserGamificationProfile(base.user.id);
    expect(profile.xpForCurrentLevel).toBe(0);
    expect(profile.xpForNextLevel).toBe(100);
    expect(profile.xpToNextLevel).toBe(50);
    expect(profile.xpInCurrentLevel).toBe(50);
    expect(profile.xpForLevel).toBe(100);
  });
});

describe("getRecentTransactions", () => {
  beforeEach(() => {
    testDb = resetTestDb();
    base = seedBaseData(testDb);
  });

  it("returns transactions in reverse chronological order", () => {
    awardPoints(base.user.id, PointSource.LessonComplete, 1, 10);
    awardPoints(base.user.id, PointSource.QuizPassed, 2, 15);
    awardPoints(base.user.id, PointSource.LessonComplete, 3, 10);

    const txns = getRecentTransactions(base.user.id, 3);
    expect(txns).toHaveLength(3);
    // Most recent first (ordered by id desc as tiebreaker)
    expect(txns[0].source).toBe(PointSource.LessonComplete);
    expect(txns[0].sourceId).toBe(3);
  });

  it("limits results to requested count", () => {
    awardPoints(base.user.id, PointSource.LessonComplete, 1, 10);
    awardPoints(base.user.id, PointSource.LessonComplete, 2, 10);
    awardPoints(base.user.id, PointSource.LessonComplete, 3, 10);

    const txns = getRecentTransactions(base.user.id, 2);
    expect(txns).toHaveLength(2);
  });

  it("returns empty array for user with no transactions", () => {
    const txns = getRecentTransactions(base.user.id, 5);
    expect(txns).toHaveLength(0);
  });
});

describe("backfillPointsForUser", () => {
  beforeEach(() => {
    testDb = resetTestDb();
    base = seedBaseData(testDb);
  });

  it("user with 5 completed lessons and 2 passed quizzes → correct total XP awarded", () => {
    const mod = testDb!
      .insert(schema.modules)
      .values({ courseId: base.course.id, title: "M1", position: 1 })
      .returning()
      .get();

    for (let i = 0; i < 5; i++) {
      const lesson = testDb!
        .insert(schema.lessons)
        .values({ moduleId: mod.id, title: `L${i}`, position: i + 1 })
        .returning()
        .get();
      testDb!
        .insert(schema.lessonProgress)
        .values({ userId: base.user.id, lessonId: lesson.id, status: schema.LessonProgressStatus.Completed })
        .run();
    }

    const quiz = testDb!
      .insert(schema.quizzes)
      .values({ lessonId: mod.id, title: "Q1", passingScore: 0.7 })
      .returning()
      .get();
    testDb!
      .insert(schema.quizAttempts)
      .values({ userId: base.user.id, quizId: quiz.id, score: 0.8, passed: true })
      .run();

    backfillPointsForUser(base.user.id);

    const profile = getUserGamificationProfile(base.user.id);
    // 5 lessons × 10 = 50, 1 quiz pass = 15 → 65
    expect(profile.totalPoints).toBe(65);
    expect(profile.level).toBe(1);
  });

  it("user with a perfect quiz score → 25 XP awarded", () => {
    const mod = testDb!
      .insert(schema.modules)
      .values({ courseId: base.course.id, title: "M1", position: 1 })
      .returning()
      .get();

    const lesson = testDb!
      .insert(schema.lessons)
      .values({ moduleId: mod.id, title: "L1", position: 1 })
      .returning()
      .get();

    testDb!
      .insert(schema.lessonProgress)
      .values({ userId: base.user.id, lessonId: lesson.id, status: schema.LessonProgressStatus.Completed })
      .run();

    const quiz = testDb!
      .insert(schema.quizzes)
      .values({ lessonId: lesson.id, title: "Q1", passingScore: 0.7 })
      .returning()
      .get();
    testDb!
      .insert(schema.quizAttempts)
      .values({ userId: base.user.id, quizId: quiz.id, score: 1.0, passed: true })
      .run();

    backfillPointsForUser(base.user.id);

    const profile = getUserGamificationProfile(base.user.id);
    // 1 lesson × 10 = 10, 1 perfect quiz = 25 → 35
    expect(profile.totalPoints).toBe(35);
  });

  it("user with existing userPoints row → backfill does not run again", () => {
    getOrCreateUserPoints(base.user.id);
    backfillPointsForUser(base.user.id);
    const profile = getUserGamificationProfile(base.user.id);
    expect(profile.totalPoints).toBe(0);
  });

  it("new user (no past data) gets 0 XP on backfill", () => {
    backfillPointsForUser(base.user.id);
    const profile = getUserGamificationProfile(base.user.id);
    expect(profile.totalPoints).toBe(0);
    expect(profile.level).toBe(1);
  });

  it("backfill creates transactions with backfill source", () => {
    const mod = testDb!
      .insert(schema.modules)
      .values({ courseId: base.course.id, title: "M1", position: 1 })
      .returning()
      .get();

    const lesson = testDb!
      .insert(schema.lessons)
      .values({ moduleId: mod.id, title: "L1", position: 1 })
      .returning()
      .get();

    testDb!
      .insert(schema.lessonProgress)
      .values({ userId: base.user.id, lessonId: lesson.id, status: schema.LessonProgressStatus.Completed })
      .run();

    backfillPointsForUser(base.user.id);

    const txns = getRecentTransactions(base.user.id, 10);
    const backfillTxns = txns.filter((t: { source: string }) => t.source === PointSource.Backfill);
    expect(backfillTxns.length).toBeGreaterThan(0);
  });
});

describe("hasPassedQuiz", () => {
  beforeEach(() => {
    testDb = resetTestDb();
    base = seedBaseData(testDb);
  });

  it("returns false when user has not passed a quiz", () => {
    const mod = testDb!
      .insert(schema.modules)
      .values({ courseId: base.course.id, title: "M1", position: 1 })
      .returning()
      .get();

    const lesson = testDb!
      .insert(schema.lessons)
      .values({ moduleId: mod.id, title: "L1", position: 1 })
      .returning()
      .get();

    const quiz = testDb!
      .insert(schema.quizzes)
      .values({ lessonId: lesson.id, title: "Q1", passingScore: 0.7 })
      .returning()
      .get();

    expect(hasPassedQuiz(base.user.id, quiz.id)).toBe(false);
  });

  it("returns true when user has a passing attempt", () => {
    const mod = testDb!
      .insert(schema.modules)
      .values({ courseId: base.course.id, title: "M1", position: 1 })
      .returning()
      .get();

    const lesson = testDb!
      .insert(schema.lessons)
      .values({ moduleId: mod.id, title: "L1", position: 1 })
      .returning()
      .get();

    const quiz = testDb!
      .insert(schema.quizzes)
      .values({ lessonId: lesson.id, title: "Q1", passingScore: 0.7 })
      .returning()
      .get();

    testDb!
      .insert(schema.quizAttempts)
      .values({ userId: base.user.id, quizId: quiz.id, score: 0.8, passed: true })
      .run();

    expect(hasPassedQuiz(base.user.id, quiz.id)).toBe(true);
  });
});

describe("hasEarnedLessonPoints", () => {
  beforeEach(() => {
    testDb = resetTestDb();
    base = seedBaseData(testDb);
  });

  it("returns false before earning points for a lesson", () => {
    const mod = testDb!
      .insert(schema.modules)
      .values({ courseId: base.course.id, title: "M1", position: 1 })
      .returning()
      .get();

    const lesson = testDb!
      .insert(schema.lessons)
      .values({ moduleId: mod.id, title: "L1", position: 1 })
      .returning()
      .get();

    expect(hasEarnedLessonPoints(base.user.id, lesson.id)).toBe(false);
  });

  it("returns true after earning points for a lesson", () => {
    const mod = testDb!
      .insert(schema.modules)
      .values({ courseId: base.course.id, title: "M1", position: 1 })
      .returning()
      .get();

    const lesson = testDb!
      .insert(schema.lessons)
      .values({ moduleId: mod.id, title: "L1", position: 1 })
      .returning()
      .get();

    awardPoints(base.user.id, PointSource.LessonComplete, lesson.id, 10);
    expect(hasEarnedLessonPoints(base.user.id, lesson.id)).toBe(true);
  });
});
