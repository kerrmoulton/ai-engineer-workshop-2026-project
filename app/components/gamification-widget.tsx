import { Trophy } from "lucide-react";
import { Card, CardContent, CardHeader } from "~/components/ui/card";

type GamificationProfile = {
  totalPoints: number;
  level: number;
  levelTitle: string;
  xpForCurrentLevel: number;
  xpForNextLevel: number;
  xpToNextLevel: number;
  progressPercent: number;
  currentStreak: number;
  longestStreak: number;
};

export function GamificationWidget({
  profile,
}: {
  profile: GamificationProfile;
}) {
  const progress = Math.min(Math.max(profile.progressPercent, 0), 100);

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold">Learning Progress</h2>
            <p className="text-sm text-muted-foreground">
              Level {profile.level} · {profile.levelTitle}
            </p>
          </div>
          <div className="flex size-11 items-center justify-center rounded-md bg-primary text-primary-foreground">
            <Trophy className="size-5" />
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <div className="mb-3 flex items-end justify-between gap-4">
          <div>
            <div className="text-3xl font-bold">{profile.totalPoints}</div>
            <div className="text-sm text-muted-foreground">total XP</div>
          </div>
          <div className="text-right text-sm">
            <div className="font-medium">{profile.xpToNextLevel} XP</div>
            <div className="text-muted-foreground">to next level</div>
          </div>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full bg-primary transition-all"
            style={{ width: `${progress}%` }}
          />
        </div>
        <div className="mt-2 flex justify-between text-xs text-muted-foreground">
          <span>{profile.xpForCurrentLevel} XP</span>
          <span>{profile.xpForNextLevel} XP</span>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
          <div className="rounded-md border p-3">
            <div className="font-medium">{profile.currentStreak} days</div>
            <div className="text-muted-foreground">Current streak</div>
          </div>
          <div className="rounded-md border p-3">
            <div className="font-medium">{profile.longestStreak} days</div>
            <div className="text-muted-foreground">Best streak</div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
