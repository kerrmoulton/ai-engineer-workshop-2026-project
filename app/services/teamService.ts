import { eq, and } from "drizzle-orm";
import { getDb } from "~/db";
import { teams, teamMembers, TeamMemberRole } from "~/db/schema";

// ─── Team Service ───
// Handles team creation, admin assignment, and team lookup by user.
// One team per user (auto-created on first team purchase).

export function createTeam() {
  return getDb().insert(teams).values({}).returning().get();
}

export function addTeamMember(
  teamId: number,
  userId: number,
  role: TeamMemberRole
) {
  return getDb()
    .insert(teamMembers)
    .values({ teamId, userId, role })
    .returning()
    .get();
}

export function getTeamForAdmin(userId: number) {
  const membership = getDb()
    .select()
    .from(teamMembers)
    .where(
      and(
        eq(teamMembers.userId, userId),
        eq(teamMembers.role, TeamMemberRole.Admin)
      )
    )
    .get();

  if (!membership) return undefined;

  return getDb().select().from(teams).where(eq(teams.id, membership.teamId)).get();
}

export function getOrCreateTeamForUser(userId: number) {
  const existingTeam = getTeamForAdmin(userId);
  if (existingTeam) return existingTeam;

  const team = createTeam();
  addTeamMember(team.id, userId, TeamMemberRole.Admin);
  return team;
}

export function isTeamAdmin(userId: number) {
  return !!getTeamForAdmin(userId);
}

export function getTeamMembers(teamId: number) {
  return getDb()
    .select()
    .from(teamMembers)
    .where(eq(teamMembers.teamId, teamId))
    .all();
}
