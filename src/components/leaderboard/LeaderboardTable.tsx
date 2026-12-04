import Link from "next/link";
import type { LeaderboardRow } from "@/lib/data/quiz";

function formatDuration(ms: number) {
  const totalSeconds = Math.max(1, Math.round(ms / 1000));
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return mins > 0 ? `${mins}m ${secs}s` : `${secs}s`;
}

export function LeaderboardTable({
  rows,
  weeklyRank,
}: {
  rows: LeaderboardRow[];
  weeklyRank: { rank: number; score: number } | null;
}) {
  return (
    <div className="overflow-hidden rounded-2xl border border-[#c7ddb5] bg-[#FAFDF8]">
      {/* Mobile-first compact rank header */}
      <div className="flex items-center justify-between gap-2.5 border-b border-[#ddead1] bg-[#DCEBCA]/55 px-3.5 py-3 sm:px-5 sm:py-3.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#245A1F] text-xs font-extrabold text-[#DCEBCA]">
            {weeklyRank ? `#${weeklyRank.rank}` : "—"}
          </span>
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#245A1F]">
              Your Weekly Rank
            </p>
            <p className="truncate text-xs text-[#4b6043]">
              {weeklyRank
                ? `${weeklyRank.score} pts this week`
                : "Play a challenge to place"}
            </p>
          </div>
        </div>
        <Link
          href="/challenge/leaderboard"
          className="inline-flex min-h-9 shrink-0 items-center rounded-full border border-[#658354] bg-white px-3 py-1 text-xs font-bold text-[#245A1F] transition-colors active:scale-95 hover:bg-[#245A1F] hover:text-white"
        >
          Board →
        </Link>
      </div>

      {rows.length === 0 ? (
        <div className="px-4 py-7 text-center text-xs text-[#606F49] sm:text-sm">
          No timed challenge scores posted yet this week. Be the first on the board!
        </div>
      ) : (
        <ul className="divide-y divide-[#ddead1]">
          {rows.map((row) => (
            <li
              key={`${row.rank}-${row.user_id}`}
              className={`flex items-center justify-between gap-2.5 px-3.5 py-2.5 text-sm transition-colors sm:gap-4 sm:px-5 sm:py-3 ${
                row.is_me
                  ? "bg-[#ddead1]/75 font-bold text-[#0F2E12]"
                  : "hover:bg-[#DCEBCA]/40"
              }`}
            >
              <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:gap-3">
                <span
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-extrabold ${
                    row.rank === 1
                      ? "bg-[#245A1F] text-white"
                      : row.rank === 2
                        ? "bg-[#3F7A2E] text-white"
                        : row.rank === 3
                          ? "bg-[#6E9A47] text-white"
                          : "bg-[#ddead1] text-[#4b6043]"
                  }`}
                >
                  {row.rank}
                </span>
                <span className="truncate font-semibold text-[#0F2E12]">
                  {row.name}
                  {row.is_me ? " (You)" : ""}
                </span>
              </div>
              <div className="flex shrink-0 items-center gap-2 text-xs sm:gap-3.5">
                <span className="text-[11px] text-[#606F49] sm:text-xs">
                  {formatDuration(row.duration_ms)}
                </span>
                <span className="rounded-full bg-[#245A1F]/12 px-2.5 py-0.5 font-extrabold text-[#245A1F]">
                  {row.score} pts
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
