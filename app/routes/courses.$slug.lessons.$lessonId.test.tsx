import { describe, it, expect, beforeEach, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { createTestDb, seedBaseData } from "~/test/setup";
import * as schema from "~/db/schema";

let testDb: ReturnType<typeof createTestDb>;
let base: ReturnType<typeof seedBaseData>;

vi.mock("~/db", () => ({
  get db() {
    return testDb;
  },
}));

import {
  action,
  CourseCompletionCelebration,
  QuizSection,
} from "./courses.$slug.lessons.$lessonId";
import { setCurrentUserId } from "~/lib/session";
import {
  markLessonComplete,
  markLessonInProgress,
} from "~/services/progressService";

function createQuizFixture() {
  const mod = testDb
    .insert(schema.modules)
    .values({
      courseId: base.course.id,
      title: "Module 1",
      position: 1,
    })
    .returning()
    .get();

  const lesson = testDb
    .insert(schema.lessons)
    .values({
      moduleId: mod.id,
      title: "Lesson 1",
      position: 1,
    })
    .returning()
    .get();

  const quiz = testDb
    .insert(schema.quizzes)
    .values({
      lessonId: lesson.id,
      title: "Quiz 1",
      passingScore: 0.7,
    })
    .returning()
    .get();

  const question = testDb
    .insert(schema.quizQuestions)
    .values({
      quizId: quiz.id,
      questionText: "Question 1",
      questionType: schema.QuestionType.MultipleChoice,
      position: 1,
    })
    .returning()
    .get();

  const correctOption = testDb
    .insert(schema.quizOptions)
    .values({
      questionId: question.id,
      optionText: "Correct",
      isCorrect: true,
    })
    .returning()
    .get();

  return { lesson, quiz, question, correctOption };
}

function createLessonFixture(lessonCount: number) {
  const mod = testDb
    .insert(schema.modules)
    .values({
      courseId: base.course.id,
      title: "Module 1",
      position: 1,
    })
    .returning()
    .get();

  const lessons = [];
  for (let index = 0; index < lessonCount; index++) {
    lessons.push(
      testDb
        .insert(schema.lessons)
        .values({
          moduleId: mod.id,
          title: `Lesson ${index + 1}`,
          position: index + 1,
        })
        .returning()
        .get()
    );
  }

  return { mod, lessons };
}

async function createAuthenticatedPost(body: URLSearchParams) {
  const sessionRequest = new Request("http://localhost");
  const cookie = await setCurrentUserId(sessionRequest, base.user.id);

  return new Request(
    `http://localhost/courses/${base.course.slug}/lessons/1`,
    {
      method: "POST",
      headers: {
        Cookie: cookie,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body,
    }
  );
}

function submitLessonAction(lessonId: number, request: Request) {
  return action({
    params: { slug: base.course.slug, lessonId: String(lessonId) },
    request,
    context: {},
  } as Parameters<typeof action>[0]);
}

describe("lesson quiz submission gate", () => {
  beforeEach(() => {
    testDb = createTestDb();
    base = seedBaseData(testDb);
  });

  it("rejects a forged quiz submission before the parent lesson is engaged", async () => {
    const { lesson, quiz, question, correctOption } = createQuizFixture();
    const request = await createAuthenticatedPost(
      new URLSearchParams({
        intent: "submit-quiz",
        quizId: String(quiz.id),
        [`question-${question.id}`]: String(correctOption.id),
      })
    );

    await expect(
      submitLessonAction(lesson.id, request)
    ).rejects.toMatchObject({ init: { status: 403 } });

    expect(testDb.select().from(schema.quizAttempts).all()).toHaveLength(0);
  });

  it("allows quiz submission after the parent lesson is in progress", async () => {
    const { lesson, quiz, question, correctOption } = createQuizFixture();
    markLessonInProgress(base.user.id, lesson.id);
    const request = await createAuthenticatedPost(
      new URLSearchParams({
        intent: "submit-quiz",
        quizId: String(quiz.id),
        [`question-${question.id}`]: String(correctOption.id),
      })
    );

    const response = await submitLessonAction(lesson.id, request);

    expect(response).toMatchObject({
      quizResult: {
        passed: true,
        xpAwarded: 25,
        perfectBonusAwarded: true,
      },
    });
    expect(testDb.select().from(schema.quizAttempts).all()).toHaveLength(1);
  });

  it("allows quiz submission after the parent lesson is completed", async () => {
    const { lesson, quiz, question, correctOption } = createQuizFixture();
    markLessonComplete(base.user.id, lesson.id);
    const request = await createAuthenticatedPost(
      new URLSearchParams({
        intent: "submit-quiz",
        quizId: String(quiz.id),
        [`question-${question.id}`]: String(correctOption.id),
      })
    );

    const response = await submitLessonAction(lesson.id, request);

    expect(response).toMatchObject({
      quizResult: {
        passed: true,
        xpAwarded: 25,
        gamificationProfile: {
          totalPoints: 35,
        },
      },
    });
  });

  it("shows a locked quiz state instead of the submission form before lesson engagement", () => {
    const { quiz, question, correctOption } = createQuizFixture();
    const html = renderToStaticMarkup(
      <QuizSection
        quiz={{
          id: quiz.id,
          title: quiz.title,
          passingScore: quiz.passingScore,
          questions: [
            {
              id: question.id,
              questionText: question.questionText,
              questionType: question.questionType,
              position: question.position,
              options: [
                {
                  id: correctOption.id,
                  optionText: correctOption.optionText,
                },
              ],
            },
          ],
        }}
        bestAttempt={null}
        quizResult={null}
        quizFetcher={{} as any}
        isSubmitting={false}
        canAttempt={false}
      />
    );

    expect(html).toContain("Start this lesson before taking the quiz.");
    expect(html).not.toContain("Submit Quiz");
  });
});

describe("lesson course completion", () => {
  beforeEach(() => {
    testDb = createTestDb();
    base = seedBaseData(testDb);
  });

  it("returns courseComplete when marking the final incomplete lesson complete", async () => {
    const { lessons } = createLessonFixture(2);
    markLessonComplete(base.user.id, lessons[0].id);
    const request = await createAuthenticatedPost(
      new URLSearchParams({ intent: "mark-complete" })
    );

    const response = await submitLessonAction(lessons[1].id, request);

    expect(response).toMatchObject({
      success: true,
      xpAwarded: 10,
      courseComplete: true,
      gamificationProfile: {
        totalPoints: 20,
      },
    });
  });

  it("does not return courseComplete for a non-final lesson completion", async () => {
    const { lessons } = createLessonFixture(2);
    const request = await createAuthenticatedPost(
      new URLSearchParams({ intent: "mark-complete" })
    );

    const response = await submitLessonAction(lessons[0].id, request);

    expect(response).toMatchObject({
      success: true,
      xpAwarded: 10,
      courseComplete: false,
    });
  });

  it("does not repeat courseComplete when re-submitting an already completed final lesson", async () => {
    const { lessons } = createLessonFixture(1);
    markLessonComplete(base.user.id, lessons[0].id);
    const request = await createAuthenticatedPost(
      new URLSearchParams({ intent: "mark-complete" })
    );

    const response = await submitLessonAction(lessons[0].id, request);

    expect(response).toMatchObject({
      success: true,
      xpAwarded: 0,
      courseComplete: false,
    });
  });

  it("renders the course completion celebration text", () => {
    const html = renderToStaticMarkup(<CourseCompletionCelebration />);

    expect(html).toContain("Course Complete!");
  });
});
