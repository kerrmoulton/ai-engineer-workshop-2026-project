import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import * as schema from "~/db/schema";

/**
 * Creates a fresh in-memory SQLite database with all tables for testing.
 * Each call returns a new isolated database instance.
 *
 * Creates all required tables directly via SQL (rather than using the Drizzle
 * migrator) to avoid path-resolution issues in Vitest's module environment.
 */
export function createTestDb() {
  const sqlite = new Database(":memory:");
  sqlite.pragma("journal_mode = WAL");
  sqlite.pragma("foreign_keys = ON");

  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id integer PRIMARY KEY AUTOINCREMENT NOT NULL,
      name text NOT NULL,
      email text NOT NULL UNIQUE,
      role text NOT NULL,
      avatar_url text,
      bio text,
      created_at text NOT NULL
    );
    CREATE TABLE IF NOT EXISTS categories (
      id integer PRIMARY KEY AUTOINCREMENT NOT NULL,
      name text NOT NULL,
      slug text NOT NULL UNIQUE
    );
    CREATE TABLE IF NOT EXISTS courses (
      id integer PRIMARY KEY AUTOINCREMENT NOT NULL,
      title text NOT NULL,
      slug text NOT NULL UNIQUE,
      description text NOT NULL,
      sales_copy text,
      instructor_id integer NOT NULL REFERENCES users(id),
      category_id integer NOT NULL REFERENCES categories(id),
      status text NOT NULL,
      cover_image_url text,
      price integer NOT NULL DEFAULT 0,
      ppp_enabled integer NOT NULL DEFAULT 1,
      created_at text NOT NULL,
      updated_at text NOT NULL
    );
    CREATE TABLE IF NOT EXISTS modules (
      id integer PRIMARY KEY AUTOINCREMENT NOT NULL,
      course_id integer NOT NULL REFERENCES courses(id),
      title text NOT NULL,
      position integer NOT NULL,
      created_at text NOT NULL
    );
    CREATE TABLE IF NOT EXISTS lessons (
      id integer PRIMARY KEY AUTOINCREMENT NOT NULL,
      module_id integer NOT NULL REFERENCES modules(id),
      title text NOT NULL,
      position integer NOT NULL,
      content text,
      video_url text,
      github_repo_url text,
      duration_minutes integer,
      created_at text NOT NULL
    );
    CREATE TABLE IF NOT EXISTS quizzes (
      id integer PRIMARY KEY AUTOINCREMENT NOT NULL,
      lesson_id integer NOT NULL,
      title text NOT NULL,
      passing_score real NOT NULL
    );
    CREATE TABLE IF NOT EXISTS quiz_attempts (
      id integer PRIMARY KEY AUTOINCREMENT NOT NULL,
      user_id integer NOT NULL REFERENCES users(id),
      quiz_id integer NOT NULL,
      score real NOT NULL,
      passed integer NOT NULL,
      attempted_at text NOT NULL
    );
    CREATE TABLE IF NOT EXISTS lesson_progress (
      id integer PRIMARY KEY AUTOINCREMENT NOT NULL,
      user_id integer NOT NULL REFERENCES users(id),
      lesson_id integer NOT NULL REFERENCES lessons(id),
      status text NOT NULL,
      completed_at text
    );
    CREATE TABLE IF NOT EXISTS enrollments (
      id integer PRIMARY KEY AUTOINCREMENT NOT NULL,
      user_id integer NOT NULL REFERENCES users(id),
      course_id integer NOT NULL REFERENCES courses(id),
      enrolled_at text NOT NULL,
      completed_at text
    );
    CREATE TABLE IF NOT EXISTS teams (
      id integer PRIMARY KEY AUTOINCREMENT NOT NULL,
      created_at text NOT NULL
    );
    CREATE TABLE IF NOT EXISTS team_members (
      id integer PRIMARY KEY AUTOINCREMENT NOT NULL,
      team_id integer NOT NULL REFERENCES teams(id),
      user_id integer NOT NULL REFERENCES users(id),
      role text NOT NULL,
      created_at text NOT NULL
    );
    CREATE TABLE IF NOT EXISTS user_points (
      id integer PRIMARY KEY AUTOINCREMENT NOT NULL,
      user_id integer NOT NULL UNIQUE REFERENCES users(id),
      total_points integer NOT NULL DEFAULT 0,
      level integer NOT NULL DEFAULT 1,
      current_streak_days integer NOT NULL DEFAULT 0,
      longest_streak_days integer NOT NULL DEFAULT 0,
      last_active_date text,
      created_at text NOT NULL,
      updated_at text NOT NULL
    );
    CREATE TABLE IF NOT EXISTS point_transactions (
      id integer PRIMARY KEY AUTOINCREMENT NOT NULL,
      user_id integer NOT NULL REFERENCES users(id),
      points integer NOT NULL,
      source text NOT NULL,
      source_id integer,
      created_at text NOT NULL
    );
    CREATE TABLE IF NOT EXISTS purchases (
      id integer PRIMARY KEY AUTOINCREMENT NOT NULL,
      user_id integer NOT NULL REFERENCES users(id),
      course_id integer NOT NULL REFERENCES courses(id),
      price_paid integer NOT NULL,
      country text,
      created_at text NOT NULL
    );
    CREATE TABLE IF NOT EXISTS coupons (
      id integer PRIMARY KEY AUTOINCREMENT NOT NULL,
      team_id integer NOT NULL REFERENCES teams(id),
      course_id integer NOT NULL REFERENCES courses(id),
      code text NOT NULL UNIQUE,
      purchase_id integer NOT NULL REFERENCES purchases(id),
      redeemed_by_user_id integer REFERENCES users(id),
      redeemed_at text,
      created_at text NOT NULL
    );
    CREATE TABLE IF NOT EXISTS video_watch_events (
      id integer PRIMARY KEY AUTOINCREMENT NOT NULL,
      user_id integer NOT NULL REFERENCES users(id),
      lesson_id integer NOT NULL REFERENCES lessons(id),
      event_type text NOT NULL,
      position_seconds real NOT NULL,
      created_at text NOT NULL
    );
    CREATE TABLE IF NOT EXISTS quiz_questions (
      id integer PRIMARY KEY AUTOINCREMENT NOT NULL,
      quiz_id integer NOT NULL REFERENCES quizzes(id),
      question_text text NOT NULL,
      question_type text NOT NULL,
      position integer NOT NULL
    );
    CREATE TABLE IF NOT EXISTS quiz_options (
      id integer PRIMARY KEY AUTOINCREMENT NOT NULL,
      question_id integer NOT NULL REFERENCES quiz_questions(id),
      option_text text NOT NULL,
      is_correct integer NOT NULL
    );
  `);

  return drizzle(sqlite, { schema });
}

/**
 * Seeds a minimal set of base data (user, category, course) that most tests need.
 * Returns the created rows for use in test assertions.
 */
export function seedBaseData(testDb: ReturnType<typeof createTestDb>) {
  const instructor = testDb
    .insert(schema.users)
    .values({ name: "Test Instructor", email: "instructor@example.com", role: schema.UserRole.Instructor })
    .returning()
    .get();

  const user = testDb
    .insert(schema.users)
    .values({ name: "Test User", email: "test@example.com", role: schema.UserRole.Student })
    .returning()
    .get();

  const category = testDb
    .insert(schema.categories)
    .values({ name: "Programming", slug: "programming" })
    .returning()
    .get();

  const course = testDb
    .insert(schema.courses)
    .values({
      title: "Test Course",
      slug: "test-course",
      description: "A test course",
      instructorId: instructor.id,
      categoryId: category.id,
      status: schema.CourseStatus.Published,
    })
    .returning()
    .get();

  return { user, instructor, category, course };
}
