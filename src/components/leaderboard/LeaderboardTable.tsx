import Link from "next/link";
import { ArrowRight, Clock, Trophy } from "lucide-react";
import type { LeaderboardRow } from "@/lib/data/quiz";
import { leaderboardHandle } from "@/lib/leaderboard-handle";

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
    <div className="overflow-hidden rounded-2xl border border-[#ddead1] bg-white shadow-news">
      {/* Mobile-first compact rank header */}
      <div className="flex items-center justify-between gap-3 border-b border-[#EEF3E9] bg-[#F8FAF6] px-4 py-3 sm:px-5 sm:py-3.5">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#EEF3E9] text-xs font-bold text-[#245A1F]">
            {weeklyRank ? (
              `#${weeklyRank.rank}`
            ) : (
              <Trophy className="h-4 w-4" strokeWidth={1.9} aria-hidden="true" />
            )}
          </span>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[#0F2E12]">
              Your Weekly Rank
            </p>
            <p className="text-xs leading-snug text-[#606F49]">
              {weeklyRank
                ? `${weeklyRank.score} pts this week`
                : "Play a challenge to place"}
            </p>
          </div>
        </div>
        <Link
          href="/challenge/leaderboard"
          className="group inline-flex min-h-9 shrink-0 items-center gap-1 rounded-xl border border-[#c7ddb5] bg-white px-3 py-1.5 text-xs font-semibold text-[#245A1F] transition-colors active:scale-95 hover:bg-[#EEF3E9] cursor-pointer"
        >
          <span>Board</span>
          <ArrowRight
            className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5"
            strokeWidth={2}
            aria-hidden="true"
          />
        </Link>
      </div>

      {rows.length === 0 ? (
        <div className="px-5 py-8 text-center">
          <span className="pq-lb-idle-trophy mx-auto flex h-11 w-11 items-center justify-center rounded-2xl border border-[#c7ddb5] bg-[#F8FAF6] text-[#245A1F]">
            <Trophy className="h-5 w-5" strokeWidth={1.9} aria-hidden="true" />
          </span>
          <p className="mt-3 text-sm font-bold text-[#0F2E12]">
            The Weekly Podium Is Open
          </p>
          <p className="mx-auto mt-1 max-w-xs text-xs leading-relaxed text-[#606F49]">
            No timed challenge scores posted yet this week. Complete a run to claim #1.
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-[#EEF3E9]">
          {rows.map((row, idx) => (
            <li
              key={`${row.rank}-${row.user_id}`}
              style={{ animationDelay: `${Math.min(idx, 6) * 45}ms` }}
              className={`pq-lb-row flex items-center justify-between gap-2.5 px-4 py-3 text-sm transition-colors sm:gap-4 sm:px-5 ${
                row.is_me
                  ? "bg-[#EEF3E9]/80 font-semibold text-[#0F2E12]"
                  : "hover:bg-[#F8FAF6]"
              }`}
            >
              <div className="flex min-w-0 flex-1 items-center gap-3">
                <span
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-bold ${
                    row.rank === 1
                      ? "bg-[#245A1F] text-white"
                      : row.rank === 2
                        ? "bg-[#3F7A2E] text-white"
                        : row.rank === 3
                          ? "bg-[#6E9A47] text-[#0B220E] dark:text-[#ECF6E5]"
                          : "bg-[#EEF3E9] text-[#4b6043]"
                  }`}
                >
                  {row.rank}
                </span>
                <span className="min-w-0 flex-1 font-medium leading-snug text-[#0F2E12]">
                  <span className="flex min-w-0">
                    <span className="min-w-0 truncate" title={row.name}>
                      {row.name}
                    </span>
                    {row.is_me && <span className="shrink-0 whitespace-pre"> (You)</span>}
                  </span>
                  {leaderboardHandle(row) && (
                    <span className="block truncate text-[11px] font-normal text-[#606F49]">
                      {leaderboardHandle(row)}
                    </span>
                  )}
                </span>
              </div>
              <div className="flex shrink-0 items-center gap-2.5 text-xs sm:gap-3.5">
                <span className="inline-flex items-center gap-1 text-[11px] text-[#606F49] sm:text-xs">
                  <Clock className="h-3 w-3 opacity-75" strokeWidth={2} aria-hidden="true" />
                  <span>{formatDuration(row.duration_ms)}</span>
                </span>
                <span className="rounded-full bg-[#EEF3E9] px-2.5 py-0.5 font-semibold text-[#245A1F]">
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
