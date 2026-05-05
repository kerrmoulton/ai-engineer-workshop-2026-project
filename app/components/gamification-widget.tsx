interface GamificationWidgetProps {
  totalPoints: number;
  level: number;
  levelTitle: string;
  xpForCurrentLevel: number;
  xpForNextLevel: number;
  currentStreak: number;
  longestStreak: number;
  recentTransactions?: Array<{
    id: number;
    points: number;
    source: string;
    createdAt: string;
  }>;
}

function sourceLabel(source: string): string {
  switch (source) {
    case "lesson_complete": return "Lesson";
    case "quiz_passed": return "Quiz";
    case "quiz_perfect": return "Quiz (Perfect)";
    case "streak_bonus": return "Streak Bonus";
    case "backfill": return "Backfill";
    default: return source;
  }
}

export function GamificationWidget({
  totalPoints,
  level,
  levelTitle,
  xpForCurrentLevel,
  xpForNextLevel,
  currentStreak,
  longestStreak,
  recentTransactions = [],
}: GamificationWidgetProps) {
  const xpForLevel = xpForNextLevel - xpForCurrentLevel;
  const xpInCurrentLevel = totalPoints - xpForCurrentLevel;
  const progressPercent = xpForLevel > 0
    ? Math.min(100, Math.round((xpInCurrentLevel / xpForLevel) * 100))
    : 0;
  const xpToNext = xpForNextLevel - totalPoints;

  return (
    <div className="rounded-xl border bg-card p-4 shadow-sm">
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 text-lg font-bold text-primary">
            {level}
          </div>
          <div>
            <div className="text-sm font-medium text-muted-foreground">{levelTitle}</div>
            <div className="text-xs text-muted-foreground">Level {level}</div>
          </div>
        </div>
        <div className="text-right">
          <div className="text-lg font-bold tabular-nums">{totalPoints}</div>
          <div className="text-xs text-muted-foreground">Total XP</div>
        </div>
      </div>

      <div className="mb-4">
        <div className="mb-1 flex justify-between text-xs text-muted-foreground">
          <span>{xpInCurrentLevel} / {xpForLevel} XP</span>
          <span>{xpToNext} to next level</span>
        </div>
        <div className="h-2.5 overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full bg-primary transition-all"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      </div>

      <div className="flex items-center gap-4 text-sm">
        {currentStreak > 0 ? (
          <div className="flex items-center gap-1 font-medium">
            <span>🔥</span>
            <span>{currentStreak}-day streak</span>
          </div>
        ) : (
          <div className="text-muted-foreground">No active streak</div>
        )}
        {longestStreak > 0 && (
          <div className="text-xs text-muted-foreground">
            Best: {longestStreak} days
          </div>
        )}
      </div>

      {recentTransactions.length > 0 && (
        <div className="mt-4 border-t pt-3">
          <div className="mb-2 text-xs font-medium text-muted-foreground uppercase tracking-wider">
            Recent Activity
          </div>
          <div className="space-y-1.5">
            {recentTransactions.slice(0, 5).map((txn) => (
              <div key={txn.id} className="flex items-center justify-between text-xs">
                <span className="text-muted-foreground">
                  {sourceLabel(txn.source)}
                </span>
                <span className="font-medium text-green-600 dark:text-green-400">
                  +{txn.points} XP
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}