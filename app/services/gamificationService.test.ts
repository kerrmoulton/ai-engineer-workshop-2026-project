import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { createTestDb, seedBaseData } from "~/test/setup";
import * as schema from "~/db/schema";

let testDb: ReturnType<typeof createTestDb>;
let base: ReturnType<typeof seedBaseData>;

vi.mock("~/db", () => ({
  get db() {
    return testDb;
  },
}));

import { getUserGamificationProfile } from "./gamificationService";
import { markLessonComplete } from "./progressService";
import { computeResult } from "./quizScoringService";
import { loader as settingsLoader } from "~/routes/settings";
import { loader as instructorStudentsLoader } from "~/routes/instructor.$courseId.students";
import { setCurrentUserId } from "~/lib/session";

function createLesson() {
  const mod = testDb
    .insert(schema.modules)
    .values({
      courseId: base.course.id,
      title: "Module 1",
      position: 1,
    })
    .returning()
    .get();

  return testDb
    .insert(schema.lessons)
    .values({
      moduleId: mod.id,
      title: "Lesson 1",
      position: 1,
    })
    .returning()
    .get();
}

function createQuizFixture(passingScore = 0.7) {
  const lesson = createLesson();
  const quiz = testDb
    .insert(schema.quizzes)
    .values({
      lessonId: lesson.id,
      title: "Quiz 1",
      passingScore,
    })
    .returning()
    .get();

  const firstQuestion = testDb
    .insert(schema.quizQuestions)
    .values({
      quizId: quiz.id,
      questionText: "First question",
      questionType: schema.QuestionType.MultipleChoice,
      position: 1,
    })
    .returning()
    .get();
  const firstCorrect = testDb
    .insert(schema.quizOptions)
    .values({
      questionId: firstQuestion.id,
      optionText: "Correct",
      isCorrect: true,
    })
    .returning()
    .get();
  const firstWrong = testDb
    .insert(schema.quizOptions)
    .values({
      questionId: firstQuestion.id,
      optionText: "Wrong",
      isCorrect: false,
    })
    .returning()
    .get();

  const secondQuestion = testDb
    .insert(schema.quizQuestions)
    .values({
      quizId: quiz.id,
      questionText: "Second question",
      questionType: schema.QuestionType.MultipleChoice,
      position: 2,
    })
    .returning()
    .get();
  const secondCorrect = testDb
    .insert(schema.quizOptions)
    .values({
      questionId: secondQuestion.id,
      optionText: "Correct",
      isCorrect: true,
    })
    .returning()
    .get();
  const secondWrong = testDb
    .insert(schema.quizOptions)
    .values({
      questionId: secondQuestion.id,
      optionText: "Wrong",
      isCorrect: false,
    })
    .returning()
    .get();

  return {
    quiz,
    answers: {
      perfect: {
        [firstQuestion.id]: firstCorrect.id,
        [secondQuestion.id]: secondCorrect.id,
      },
      oneCorrect: {
        [firstQuestion.id]: firstCorrect.id,
        [secondQuestion.id]: secondWrong.id,
      },
      failed: {
        [firstQuestion.id]: firstWrong.id,
        [secondQuestion.id]: secondWrong.id,
      },
    },
  };
}

describe("gamification lesson completion", () => {
  beforeEach(() => {
    testDb = createTestDb();
    base = seedBaseData(testDb);
  });

  it("awards lesson XP once and records an auditable transaction", () => {
    const lesson = createLesson();

    const firstCompletion = markLessonComplete(base.user.id, lesson.id);
    const firstProfile = getUserGamificationProfile(base.user.id);
    const transactionsAfterFirst = testDb
      .select()
      .from(schema.pointTransactions)
      .all();

    expect(firstCompletion.xpAwarded).toBe(10);
    expect(firstProfile.totalPoints).toBe(10);
    expect(firstProfile.levelTitle).toBe("Novice");
    expect(firstProfile.xpForCurrentLevel).toBe(0);
    expect(firstProfile.xpForNextLevel).toBe(100);
    expect(transactionsAfterFirst).toMatchObject([
      {
        userId: base.user.id,
        points: 10,
        source: schema.PointTransactionSource.LessonComplete,
        sourceId: lesson.id,
      },
    ]);

    const secondCompletion = markLessonComplete(base.user.id, lesson.id);
    const secondProfile = getUserGamificationProfile(base.user.id);
    const transactionsAfterSecond = testDb
      .select()
      .from(schema.pointTransactions)
      .all();

    expect(secondCompletion.xpAwarded).toBe(0);
    expect(secondProfile.totalPoints).toBe(10);
    expect(transactionsAfterSecond).toHaveLength(1);
  });

  it("reports a level-up when a lesson award crosses a level threshold", () => {
    const lesson = createLesson();
    testDb
      .insert(schema.userPoints)
      .values({
        userId: base.user.id,
        totalPoints: 90,
        level: 1,
      })
      .run();

    const completion = markLessonComplete(base.user.id, lesson.id);

    expect(completion).toMatchObject({
      xpAwarded: 10,
      levelUp: {
        fromLevel: 1,
        toLevel: 2,
        levelTitle: "Novice",
      },
    });
  });

  it("does not report a level-up when a lesson award stays within the same level", () => {
    const lesson = createLesson();

    const completion = markLessonComplete(base.user.id, lesson.id);

    expect(completion).toMatchObject({
      xpAwarded: 10,
      levelUp: null,
    });
  });
});

describe("gamification quiz completion", () => {
  beforeEach(() => {
    testDb = createTestDb();
    base = seedBaseData(testDb);
  });

  it("records failed quiz attempts without awarding XP or point transactions", () => {
    const fixture = createQuizFixture();

    const result = computeResult(
      base.user.id,
      fixture.quiz.id,
      fixture.answers.failed
    );
    const profile = getUserGamificationProfile(base.user.id);
    const transactions = testDb.select().from(schema.pointTransactions).all();

    expect(result).toMatchObject({
      passed: false,
      xpAwarded: 0,
      perfectBonusAwarded: false,
    });
    expect(profile.totalPoints).toBe(0);
    expect(transactions).toHaveLength(0);
  });

  it("awards first-pass quiz XP once and records a quiz pass transaction", () => {
    const fixture = createQuizFixture(0.5);

    const result = computeResult(
      base.user.id,
      fixture.quiz.id,
      fixture.answers.oneCorrect
    );
    const profile = getUserGamificationProfile(base.user.id);
    const transactions = testDb.select().from(schema.pointTransactions).all();

    expect(result).toMatchObject({
      passed: true,
      score: 0.5,
      xpAwarded: 15,
      perfectBonusAwarded: false,
    });
    expect(result.gamificationProfile).toMatchObject({
      totalPoints: 15,
      levelTitle: "Novice",
      xpForNextLevel: 100,
    });
    expect(profile.totalPoints).toBe(15);
    expect(transactions).toMatchObject([
      {
        userId: base.user.id,
        points: 15,
        source: schema.PointTransactionSource.QuizPassed,
        sourceId: fixture.quiz.id,
      },
    ]);
  });

  it("awards a perfect-score bonus on the first perfect pass", () => {
    const fixture = createQuizFixture();

    const result = computeResult(
      base.user.id,
      fixture.quiz.id,
      fixture.answers.perfect
    );
    const profile = getUserGamificationProfile(base.user.id);
    const transactions = testDb
      .select()
      .from(schema.pointTransactions)
      .orderBy(schema.pointTransactions.id)
      .all();

    expect(result).toMatchObject({
      passed: true,
      score: 1,
      xpAwarded: 25,
      perfectBonusAwarded: true,
    });
    expect(profile.totalPoints).toBe(25);
    expect(transactions).toMatchObject([
      {
        userId: base.user.id,
        points: 15,
        source: schema.PointTransactionSource.QuizPassed,
        sourceId: fixture.quiz.id,
      },
      {
        userId: base.user.id,
        points: 10,
        source: schema.PointTransactionSource.QuizPerfect,
        sourceId: fixture.quiz.id,
      },
    ]);
  });

  it("does not award duplicate pass or perfect XP after quiz pass XP was earned", () => {
    const fixture = createQuizFixture(0.5);

    const firstResult = computeResult(
      base.user.id,
      fixture.quiz.id,
      fixture.answers.oneCorrect
    );
    const secondResult = computeResult(
      base.user.id,
      fixture.quiz.id,
      fixture.answers.perfect
    );
    const profile = getUserGamificationProfile(base.user.id);
    const transactions = testDb.select().from(schema.pointTransactions).all();

    expect(firstResult.xpAwarded).toBe(15);
    expect(secondResult).toMatchObject({
      passed: true,
      score: 1,
      xpAwarded: 0,
      perfectBonusAwarded: false,
    });
    expect(profile.totalPoints).toBe(15);
    expect(transactions).toHaveLength(1);
  });
});

describe("gamification daily streaks", () => {
  beforeEach(() => {
    testDb = createTestDb();
    base = seedBaseData(testDb);
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-05-01T12:00:00.000Z"));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("starts a streak on the first lesson completion activity day", () => {
    const lesson = createLesson();

    markLessonComplete(base.user.id, lesson.id);

    expect(getUserGamificationProfile(base.user.id)).toMatchObject({
      currentStreak: 1,
      longestStreak: 1,
    });
  });

  it("increments on consecutive UTC activity days without double-counting same-day activity", () => {
    const firstLesson = createLesson();
    const secondLesson = createLesson();
    const sameDayLesson = createLesson();

    markLessonComplete(base.user.id, firstLesson.id);
    vi.setSystemTime(new Date("2026-05-02T00:30:00.000Z"));
    markLessonComplete(base.user.id, secondLesson.id);
    markLessonComplete(base.user.id, sameDayLesson.id);

    expect(getUserGamificationProfile(base.user.id)).toMatchObject({
      currentStreak: 2,
      longestStreak: 2,
    });
  });

  it("resets the current streak after missing a full UTC calendar day while preserving the longest streak", () => {
    const firstLesson = createLesson();
    const secondLesson = createLesson();
    const postGapLesson = createLesson();

    markLessonComplete(base.user.id, firstLesson.id);
    vi.setSystemTime(new Date("2026-05-02T12:00:00.000Z"));
    markLessonComplete(base.user.id, secondLesson.id);
    vi.setSystemTime(new Date("2026-05-04T12:00:00.000Z"));
    markLessonComplete(base.user.id, postGapLesson.id);

    expect(getUserGamificationProfile(base.user.id)).toMatchObject({
      currentStreak: 1,
      longestStreak: 2,
    });
  });

  it("updates the streak when a quiz is passed", () => {
    const fixture = createQuizFixture();

    computeResult(base.user.id, fixture.quiz.id, fixture.answers.perfect);

    expect(getUserGamificationProfile(base.user.id)).toMatchObject({
      currentStreak: 1,
      longestStreak: 1,
    });
  });

  it("awards the 7-day streak bonus once", () => {
    for (let day = 1; day <= 7; day++) {
      vi.setSystemTime(
        new Date(`2026-05-${String(day).padStart(2, "0")}T12:00:00.000Z`)
      );
      markLessonComplete(base.user.id, createLesson().id);
    }

    const profileAfterSevenDays = getUserGamificationProfile(base.user.id);
    const transactionsAfterSevenDays = testDb
      .select()
      .from(schema.pointTransactions)
      .all();

    markLessonComplete(base.user.id, createLesson().id);

    const profileAfterSameDayActivity = getUserGamificationProfile(base.user.id);
    const streakBonusTransactions = testDb
      .select()
      .from(schema.pointTransactions)
      .all()
      .filter(
        (transaction) =>
          transaction.source === schema.PointTransactionSource.StreakBonus
      );

    expect(profileAfterSevenDays).toMatchObject({
      currentStreak: 7,
      longestStreak: 7,
      totalPoints: 90,
    });
    expect(transactionsAfterSevenDays).toHaveLength(8);
    expect(profileAfterSameDayActivity.totalPoints).toBe(100);
    expect(streakBonusTransactions).toMatchObject([
      {
        userId: base.user.id,
        points: 20,
        source: schema.PointTransactionSource.StreakBonus,
        sourceId: null,
      },
    ]);
  });
});

describe("gamification first-load backfill", () => {
  beforeEach(() => {
    testDb = createTestDb();
    base = seedBaseData(testDb);
  });

  it("recognizes completed lesson history when the profile is first loaded without creating a streak", () => {
    const firstLesson = createLesson();
    const secondLesson = createLesson();
    testDb
      .insert(schema.lessonProgress)
      .values([
        {
          userId: base.user.id,
          lessonId: firstLesson.id,
          status: schema.LessonProgressStatus.Completed,
          completedAt: "2026-04-01T12:00:00.000Z",
        },
        {
          userId: base.user.id,
          lessonId: secondLesson.id,
          status: schema.LessonProgressStatus.Completed,
          completedAt: "2026-04-02T12:00:00.000Z",
        },
      ])
      .run();

    const profile = getUserGamificationProfile(base.user.id);
    const transactions = testDb
      .select()
      .from(schema.pointTransactions)
      .orderBy(schema.pointTransactions.id)
      .all();

    expect(profile).toMatchObject({
      totalPoints: 20,
      level: 1,
      levelTitle: "Novice",
      currentStreak: 0,
      longestStreak: 0,
    });
    expect(transactions).toMatchObject([
      {
        userId: base.user.id,
        points: 10,
        source: schema.PointTransactionSource.LessonComplete,
        sourceId: firstLesson.id,
      },
      {
        userId: base.user.id,
        points: 10,
        source: schema.PointTransactionSource.LessonComplete,
        sourceId: secondLesson.id,
      },
    ]);
  });

  it("recognizes historical quiz pass XP while ignoring failed attempts", () => {
    const passedFixture = createQuizFixture(0.5);
    const perfectFixture = createQuizFixture();
    const failedFixture = createQuizFixture();

    testDb
      .insert(schema.quizAttempts)
      .values([
        {
          userId: base.user.id,
          quizId: passedFixture.quiz.id,
          score: 0.5,
          passed: true,
          attemptedAt: "2026-04-01T12:00:00.000Z",
        },
        {
          userId: base.user.id,
          quizId: perfectFixture.quiz.id,
          score: 1,
          passed: true,
          attemptedAt: "2026-04-02T12:00:00.000Z",
        },
        {
          userId: base.user.id,
          quizId: failedFixture.quiz.id,
          score: 0,
          passed: false,
          attemptedAt: "2026-04-03T12:00:00.000Z",
        },
      ])
      .run();

    const profile = getUserGamificationProfile(base.user.id);
    const transactions = testDb
      .select()
      .from(schema.pointTransactions)
      .orderBy(schema.pointTransactions.id)
      .all();

    expect(profile).toMatchObject({
      totalPoints: 40,
      currentStreak: 0,
      longestStreak: 0,
    });
    expect(transactions).toMatchObject([
      {
        userId: base.user.id,
        points: 15,
        source: schema.PointTransactionSource.QuizPassed,
        sourceId: passedFixture.quiz.id,
      },
      {
        userId: base.user.id,
        points: 15,
        source: schema.PointTransactionSource.QuizPassed,
        sourceId: perfectFixture.quiz.id,
      },
      {
        userId: base.user.id,
        points: 10,
        source: schema.PointTransactionSource.QuizPerfect,
        sourceId: perfectFixture.quiz.id,
      },
    ]);
  });

  it("does not duplicate backfilled XP or transactions on later profile loads", () => {
    const lesson = createLesson();
    testDb
      .insert(schema.lessonProgress)
      .values({
        userId: base.user.id,
        lessonId: lesson.id,
        status: schema.LessonProgressStatus.Completed,
        completedAt: "2026-04-01T12:00:00.000Z",
      })
      .run();

    const firstProfile = getUserGamificationProfile(base.user.id);
    const secondProfile = getUserGamificationProfile(base.user.id);
    const pointsRows = testDb.select().from(schema.userPoints).all();
    const transactions = testDb.select().from(schema.pointTransactions).all();

    expect(firstProfile.totalPoints).toBe(10);
    expect(secondProfile.totalPoints).toBe(10);
    expect(pointsRows).toHaveLength(1);
    expect(transactions).toHaveLength(1);
  });
});

describe("gamification profile summary", () => {
  beforeEach(() => {
    testDb = createTestDb();
    base = seedBaseData(testDb);
  });

  it.each([
    [0, 1, "Novice"],
    [100, 2, "Novice"],
    [250, 3, "Apprentice"],
    [700, 5, "Practitioner"],
    [1300, 7, "Expert"],
    [1900, 9, "Master"],
  ])(
    "returns the public profile level title for %i XP",
    (totalPoints, level, levelTitle) => {
      testDb
        .insert(schema.userPoints)
        .values({
          userId: base.user.id,
          totalPoints,
          level,
        })
        .run();

      expect(getUserGamificationProfile(base.user.id)).toMatchObject({
        totalPoints,
        level,
        levelTitle,
      });
    }
  );

  it("loads the private settings summary for only the current student", async () => {
    const otherStudent = testDb
      .insert(schema.users)
      .values({
        name: "Other Student",
        email: "other@example.com",
        role: schema.UserRole.Student,
      })
      .returning()
      .get();
    testDb
      .insert(schema.userPoints)
      .values([
        {
          userId: base.user.id,
          totalPoints: 250,
          level: 3,
          longestStreakDays: 5,
        },
        {
          userId: otherStudent.id,
          totalPoints: 1000,
          level: 6,
          longestStreakDays: 20,
        },
      ])
      .run();
    const cookie = await setCurrentUserId(
      new Request("http://localhost/settings"),
      base.user.id
    );

    const result = await settingsLoader({
      request: new Request("http://localhost/settings", {
        headers: { Cookie: cookie },
      }),
      params: {},
      context: {},
    } as Parameters<typeof settingsLoader>[0]);

    expect(result).toMatchObject({
      user: {
        id: base.user.id,
        email: "test@example.com",
      },
      gamificationProfile: {
        totalPoints: 250,
        level: 3,
        levelTitle: "Apprentice",
        longestStreak: 5,
      },
    });
  });
});

describe("instructor student gamification oversight", () => {
  beforeEach(() => {
    testDb = createTestDb();
    base = seedBaseData(testDb);
  });

  async function loadInstructorStudentsAs(userId: number) {
    const cookie = await setCurrentUserId(
      new Request(`http://localhost/instructor/${base.course.id}/students`),
      userId
    );

    return instructorStudentsLoader({
      request: new Request(
        `http://localhost/instructor/${base.course.id}/students`,
        {
          headers: { Cookie: cookie },
        }
      ),
      params: { courseId: String(base.course.id) },
      context: {},
    } as Parameters<typeof instructorStudentsLoader>[0]);
  }

  it("shows enrolled student XP, level, streak, and last active date to the course instructor", async () => {
    testDb
      .insert(schema.enrollments)
      .values({ userId: base.user.id, courseId: base.course.id })
      .run();
    testDb
      .insert(schema.userPoints)
      .values({
        userId: base.user.id,
        totalPoints: 250,
        level: 3,
        currentStreakDays: 4,
        longestStreakDays: 6,
        lastActiveDate: "2026-05-04",
      })
      .run();

    const result = await loadInstructorStudentsAs(base.instructor.id);

    expect(result.students).toMatchObject([
      {
        userId: base.user.id,
        name: "Test User",
        gamificationProfile: {
          totalPoints: 250,
          level: 3,
          levelTitle: "Apprentice",
          currentStreak: 4,
          lastActiveDate: "2026-05-04",
        },
      },
    ]);
  });

  it("denies student access to the instructor student gamification view", async () => {
    testDb
      .insert(schema.enrollments)
      .values({ userId: base.user.id, courseId: base.course.id })
      .run();

    await expect(loadInstructorStudentsAs(base.user.id)).rejects.toMatchObject({
      init: { status: 403 },
    });
  });

  it("returns an empty gamification profile for enrolled students without a points row", async () => {
    testDb
      .insert(schema.enrollments)
      .values({ userId: base.user.id, courseId: base.course.id })
      .run();

    const result = await loadInstructorStudentsAs(base.instructor.id);

    expect(result.students).toMatchObject([
      {
        userId: base.user.id,
        gamificationProfile: {
          totalPoints: 0,
          level: 1,
          levelTitle: "Novice",
          currentStreak: 0,
          lastActiveDate: null,
        },
      },
    ]);
    expect(testDb.select().from(schema.userPoints).all()).toHaveLength(1);
  });
});
