import Link from "next/link";
import { ArrowLeft, BookOpenCheck, CircleDashed, Clock3, Trophy } from "lucide-react";
import { AdminWorkspaceTabs } from "@/components/admin/AdminWorkspaceTabs";
import { ProgressRing } from "@/components/module/ProgressRing";
import type { AdminUserLearningProgress } from "@/types/admin-progress";

export function AdminUserProgressDetails({
  user,
  progress,
  passPercent,
  isPreviewMode,
}: {
  user: {
    id: string;
    username: string;
    display_name: string;
    email: string | null;
    role: "student" | "admin";
    is_active: boolean;
    course: string | null;
    year_level: number | null;
    section: string | null;
  };
  progress: AdminUserLearningProgress;
  passPercent: number;
  isPreviewMode: boolean;
}) {
  const summary = progress.summary;

  return (
    <div className="space-y-5">
      <AdminWorkspaceTabs />
      <Link
        href="/admin/users"
        className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-[#c7ddb5] bg-white px-3.5 text-xs font-semibold text-[#245A1F] transition-colors hover:bg-[#EEF3E9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3F7A2E]"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Back to accounts
      </Link>

      <section className="rounded-3xl border border-[#ddead1] bg-white p-5 shadow-card sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#3F7A2E]">Account details</p>
            <h1 className="mt-1 break-words text-2xl font-bold text-[#0F2E12]">{user.display_name}</h1>
            <p className="mt-1 text-sm text-[#606F49]">
              @{user.username} · {user.email ?? "No email"}
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
              <span className={`rounded-full px-2.5 py-1 font-semibold ${user.role === "admin" ? "bg-[#0F2E12] text-white" : "bg-[#EEF3E9] text-[#245A1F]"}`}>
                {user.role}
              </span>
              <span className={`rounded-full px-2.5 py-1 font-semibold ${user.is_active ? "bg-[#E6F0DF] text-[#245A1F]" : "bg-red-50 text-red-700"}`}>
                {user.is_active ? "Active" : "Deactivated"}
              </span>
              {user.course && <span className="text-[#606F49]">{user.course}</span>}
              {user.year_level && <span className="text-[#606F49]">Year {user.year_level}{user.section ? ` · Section ${user.section}` : ""}</span>}
              {isPreviewMode && <span className="rounded-full bg-amber-50 px-2.5 py-1 font-semibold text-amber-800">Preview data</span>}
            </div>
          </div>
          <div className="flex items-center gap-3 rounded-2xl border border-[#ddead1] bg-[#F8FAF6] p-3.5">
            <ProgressRing
              percent={summary.progressPercent}
              size={72}
              strokeWidth={6}
              ariaLabel={`Average reading progress: ${summary.progressPercent}%`}
            />
            <div>
              <p className="text-sm font-bold text-[#0F2E12]">Average reading progress</p>
              <p className="mt-1 text-xs text-[#606F49]">
                Across {summary.totalModules} published modules
              </p>
              <p className="mt-0.5 text-xs text-[#606F49]">
                {summary.completedModules} modules complete with a passing challenge
              </p>
              <p className="mt-0.5 text-xs text-[#606F49]">
                {summary.startedModules} module{summary.startedModules === 1 ? "" : "s"} started
              </p>
            </div>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-2xl border border-[#EEF3E9] bg-[#FAFDF8] p-4">
            <div className="flex items-center gap-2 text-[#245A1F]">
              <BookOpenCheck className="h-4 w-4" aria-hidden="true" />
              <span className="text-xs font-semibold">Started</span>
            </div>
            <p className="mt-2 text-2xl font-bold text-[#0F2E12]">{summary.startedModules}<span className="ml-1 text-sm font-semibold text-[#728359]">/ {summary.totalModules}</span></p>
          </div>
          <div className="rounded-2xl border border-[#EEF3E9] bg-[#FAFDF8] p-4">
            <div className="flex items-center gap-2 text-[#245A1F]">
              <Trophy className="h-4 w-4" aria-hidden="true" />
              <span className="text-xs font-semibold">Challenge points</span>
            </div>
            <p className="mt-2 text-2xl font-bold text-[#0F2E12]">{summary.challengePoints.toLocaleString()}</p>
            <p className="mt-0.5 text-[11px] text-[#728359]">Best score per active challenge</p>
          </div>
          <div className="rounded-2xl border border-[#EEF3E9] bg-[#FAFDF8] p-4">
            <div className="flex items-center gap-2 text-[#245A1F]">
              <Clock3 className="h-4 w-4" aria-hidden="true" />
              <span className="text-xs font-semibold">Finished challenge runs</span>
            </div>
            <p className="mt-2 text-2xl font-bold text-[#0F2E12]">{summary.completedChallengeAttempts}</p>
          </div>
        </div>
      </section>

      <section className="rounded-3xl border border-[#ddead1] bg-white p-5 shadow-card sm:p-7">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-[#0F2E12]">Module progress</h2>
            <p className="mt-1 max-w-2xl text-xs leading-relaxed text-[#606F49]">
              A module is complete only when reading reaches 100% and the user gets at least {passPercent}% of that module’s questions correct in a finished challenge run that included it.
            </p>
          </div>
          <p className="text-xs font-semibold text-[#606F49]">{progress.modules.length} published modules</p>
        </div>

        {progress.modules.length === 0 ? (
          <div className="mt-5 rounded-2xl border border-dashed border-[#c7ddb5] bg-[#FAFDF8] p-6 text-center text-sm text-[#606F49]">
            No published modules to report yet.
          </div>
        ) : (
          <ul className="mt-5 divide-y divide-[#EEF3E9]">
            {progress.modules.map((module) => {
              const status = module.completed
                ? { label: "Completed", style: "bg-[#E6F0DF] text-[#245A1F]" }
                : module.readingPercent >= 100 && !module.challengePassed
                  ? { label: "Challenge required", style: "bg-amber-50 text-amber-800" }
                  : module.challengePassed && module.readingPercent < 100
                    ? { label: "Challenge passed · keep reading", style: "bg-blue-50 text-blue-800" }
                    : module.hasReadingProgress || module.challengeStarted
                      ? { label: "In progress", style: "bg-[#EEF3E9] text-[#4b6043]" }
                      : { label: "Not started", style: "bg-slate-100 text-slate-600" };
              return (
                <li key={module.moduleId} className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center">
                  <ProgressRing
                    percent={module.readingPercent}
                    size={56}
                    strokeWidth={5}
                    ariaLabel={`${module.title} reading progress: ${module.readingPercent}%`}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link href={`/study/${module.slug}`} className="break-words text-sm font-bold text-[#0F2E12] underline decoration-transparent underline-offset-2 transition-colors hover:text-[#245A1F] hover:decoration-[#95bb72]">
                        {module.title}
                      </Link>
                      <span className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${status.style}`}>{status.label}</span>
                    </div>
                    <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-[#606F49]">
                      <span>Reading: {module.readingPercent}%</span>
                      <span>Challenge attempts: {module.challengeAttempts}</span>
                      <span>
                        {module.challengeBestPercent === null
                          ? "No finished module challenge yet"
                          : `Best module challenge: ${module.challengeBestPercent}%${module.challengePassed ? " · passed" : ""}`}
                      </span>
                    </div>
                    <div className="mt-2 h-2 overflow-hidden rounded-full bg-[#E8F1E3]" role="progressbar" aria-label={`${module.title} reading progress`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={module.readingPercent}>
                      <div className="h-full rounded-full bg-[#3F7A2E] transition-[width]" style={{ width: `${module.readingPercent}%` }} />
                    </div>
                  </div>
                  {module.completed ? (
                    <BookOpenCheck className="h-5 w-5 shrink-0 text-[#3F7A2E]" aria-label="Module completed" />
                  ) : (
                    <CircleDashed className="h-5 w-5 shrink-0 text-[#97A97C]" aria-hidden="true" />
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
