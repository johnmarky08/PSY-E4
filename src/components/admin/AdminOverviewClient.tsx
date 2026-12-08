import Link from "next/link";
import {
  Activity,
  ArrowRight,
  BookOpen,
  Clock,
  FileText,
  Plus,
  Tags,
  Timer,
  Users,
} from "lucide-react";
import { AdminWorkspaceTabs } from "@/components/admin/AdminWorkspaceTabs";
import type { AdminWorkspacePayload } from "@/lib/data/admin-loader";

function formatUpdatedDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Unknown date";
  return date.toLocaleDateString("en-PH", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Manila",
  });
}

export function AdminOverviewClient({
  data,
}: {
  data: AdminWorkspacePayload;
}) {
  const moduleCount = data.overview.published + data.overview.drafts;
  const publishedPercent = moduleCount
    ? Math.round((data.overview.published / moduleCount) * 100)
    : 0;
  const recentModules = [...data.modules]
    .sort((a, b) => Date.parse(b.updated_at) - Date.parse(a.updated_at))
    .slice(0, 5);

  const metrics = [
    {
      label: "Total modules",
      value: moduleCount,
      note: "Published and draft",
      icon: BookOpen,
    },
    {
      label: "Published",
      value: data.overview.published,
      note: "Visible to students",
      icon: Activity,
    },
    {
      label: "Drafts",
      value: data.overview.drafts,
      note: "Not yet published",
      icon: FileText,
    },
    {
      label: "Accounts",
      value: data.overview.users,
      note: "Students and staff",
      icon: Users,
    },
    {
      label: "Attempts this week",
      value: data.overview.attemptsThisWeek,
      note: "Quiz and challenge runs",
      icon: Clock,
    },
  ];

  const quickActions = [
    {
      href: "/admin/modules/new",
      label: "Create a module",
      description: "Start a new learning resource",
      icon: Plus,
    },
    {
      href: "/admin/modules",
      label: "Browse modules",
      description: "Edit, publish, or duplicate content",
      icon: BookOpen,
    },
    {
      href: "/admin/labels",
      label: "Manage labels",
      description: "Organize categories and subjects",
      icon: Tags,
    },
    {
      href: "/admin/challenges",
      label: "Manage challenges",
      description: "Review weekly quiz settings",
      icon: Timer,
    },
  ];

  return (
    <div className="space-y-5">
      <AdminWorkspaceTabs
        title="Admin Overview"
        description="A snapshot of your learning content, platform activity, and next steps."
        showNewModuleButton
      />

      <section
        aria-label="Platform metrics"
        className="grid grid-cols-2 gap-3 md:grid-cols-3 2xl:grid-cols-5"
      >
        {metrics.map((metric) => {
          const Icon = metric.icon;
          return (
            <article
              key={metric.label}
              className="rounded-2xl border border-[#ddead1] bg-white p-4 shadow-news sm:p-5"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-semibold text-[#606F49] sm:text-xs">
                  {metric.label}
                </p>
                <Icon
                  className="h-4 w-4 shrink-0 text-[#245A1F]"
                  strokeWidth={2}
                  aria-hidden="true"
                />
              </div>
              <p className="mt-3 text-2xl font-bold leading-none text-[#0F2E12] sm:text-3xl">
                {metric.value.toLocaleString("en-PH")}
              </p>
              <p className="mt-1.5 text-[10px] text-[#606F49] sm:text-xs">
                {metric.note}
              </p>
            </article>
          );
        })}
      </section>

      <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-12">
        <section
          aria-labelledby="admin-recent-modules"
          className="min-w-0 rounded-3xl border border-[#ddead1] bg-white p-5 shadow-card sm:p-6 xl:col-span-7"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2
                id="admin-recent-modules"
                className="text-base font-bold text-[#0F2E12] sm:text-lg"
              >
                Recent module activity
              </h2>
              <p className="mt-1 text-xs text-[#606F49]">
                The latest content updates across your workspace.
              </p>
            </div>
            <Link
              href="/admin/modules"
              className="inline-flex min-h-9 items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold text-[#245A1F] transition-colors hover:bg-[#EEF3E9]"
            >
              All modules
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>

          {recentModules.length > 0 ? (
            <ul className="mt-4 divide-y divide-[#EEF3E9]">
              {recentModules.map((module) => (
                <li key={module.id} className="py-3 first:pt-0 last:pb-0">
                  <Link
                    href={`/admin/modules/${module.id}/edit`}
                    className="group flex min-w-0 items-center justify-between gap-3 rounded-xl px-2 py-2 transition-colors hover:bg-[#F8FAF6]"
                  >
                    <span className="flex min-w-0 items-center gap-3">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#E8F1E3] text-[#245A1F]">
                        <BookOpen className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-semibold text-[#0F2E12] group-hover:text-[#245A1F]">
                          {module.title}
                        </span>
                        <span className="mt-0.5 block truncate text-[11px] text-[#606F49]">
                          {module.subject ?? "General Psychology"} ·{" "}
                          {module.sectionCount}{" "}
                          {module.sectionCount === 1 ? "section" : "sections"}
                        </span>
                      </span>
                    </span>
                    <span className="flex shrink-0 flex-col items-end gap-1">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          module.status === "published"
                            ? "bg-[#E6F0DF] text-[#245A1F]"
                            : "bg-amber-50 text-amber-800"
                        }`}
                      >
                        {module.status === "published" ? "Published" : "Draft"}
                      </span>
                      <time
                        dateTime={module.updated_at}
                        className="text-[10px] text-[#606F49]"
                      >
                        {formatUpdatedDate(module.updated_at)}
                      </time>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <div className="mt-5 rounded-2xl border border-dashed border-[#c7ddb5] bg-[#F8FAF6] px-4 py-8 text-center">
              <p className="text-sm font-semibold text-[#0F2E12]">
                No modules yet
              </p>
              <p className="mt-1 text-xs text-[#606F49]">
                Create the first module to start building your library.
              </p>
              <Link
                href="/admin/modules/new"
                className="mt-4 inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-[#245A1F] px-3.5 text-xs font-semibold text-white hover:bg-[#3F7A2E]"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Create module
              </Link>
            </div>
          )}
        </section>

        <div className="grid min-w-0 grid-cols-1 gap-5 md:grid-cols-2 xl:col-span-5 xl:grid-cols-1">
          <section
            aria-labelledby="admin-content-status"
            className="rounded-3xl border border-[#ddead1] bg-white p-5 shadow-card sm:p-6"
          >
            <div className="flex items-center gap-2">
              <Activity
                className="h-4 w-4 text-[#245A1F]"
                strokeWidth={2}
                aria-hidden="true"
              />
              <h2
                id="admin-content-status"
                className="text-base font-bold text-[#0F2E12]"
              >
                Content status
              </h2>
            </div>
            <div className="mt-4 flex items-end justify-between gap-3">
              <p className="text-sm font-semibold text-[#0F2E12]">
                {publishedPercent}% published
              </p>
              <p className="text-xs text-[#606F49]">
                {moduleCount.toLocaleString("en-PH")} total
              </p>
            </div>
            <div
              role="progressbar"
              aria-label="Share of modules published"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={publishedPercent}
              className="mt-2 h-2.5 overflow-hidden rounded-full bg-[#E8F1E3]"
            >
              <div
                className="h-full rounded-full bg-[#245A1F] transition-[width] duration-500"
                style={{ width: `${publishedPercent}%` }}
              />
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-[#F8FAF6] p-3">
                <p className="text-lg font-bold text-[#0F2E12]">
                  {data.overview.drafts.toLocaleString("en-PH")}
                </p>
                <p className="text-[11px] text-[#606F49]">Awaiting publication</p>
              </div>
              <Link
                href="/admin/trash"
                className="rounded-xl bg-[#F8FAF6] p-3 transition-colors hover:bg-[#EEF3E9]"
              >
                <p className="text-lg font-bold text-[#0F2E12]">
                  {data.overview.trashed.toLocaleString("en-PH")}
                </p>
                <p className="text-[11px] text-[#606F49]">Items in trash</p>
              </Link>
            </div>
          </section>

          <section
            aria-labelledby="admin-quick-actions"
            className="rounded-3xl border border-[#ddead1] bg-white p-5 shadow-card sm:p-6"
          >
            <h2
              id="admin-quick-actions"
              className="text-base font-bold text-[#0F2E12]"
            >
              Quick actions
            </h2>
            <div className="mt-3 grid grid-cols-1 gap-2">
              {quickActions.map((action) => {
                const Icon = action.icon;
                return (
                  <Link
                    key={action.href}
                    href={action.href}
                    className="group flex items-center gap-3 rounded-xl border border-[#EEF3E9] p-3 transition-colors hover:border-[#c7ddb5] hover:bg-[#F8FAF6]"
                  >
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#E8F1E3] text-[#245A1F]">
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-xs font-semibold text-[#0F2E12] group-hover:text-[#245A1F]">
                        {action.label}
                      </span>
                      <span className="mt-0.5 block text-[10px] text-[#606F49]">
                        {action.description}
                      </span>
                    </span>
                    <ArrowRight
                      className="h-3.5 w-3.5 shrink-0 text-[#728359] transition-transform group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </Link>
                );
              })}
            </div>
            <Link
              href="/admin/users"
              className="mt-3 inline-flex min-h-9 items-center gap-1.5 px-1 text-xs font-semibold text-[#245A1F] hover:underline"
            >
              <Users className="h-3.5 w-3.5" aria-hidden="true" />
              Manage accounts
            </Link>
          </section>
        </div>
      </div>
    </div>
  );
}
