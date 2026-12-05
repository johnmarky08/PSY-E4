"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Loader2, Plus, Upload } from "lucide-react";
import { useOptimisticPathname } from "@/components/ui/NavigationFeedback";

const TABS = [
  { label: "Modules", href: "/admin/modules" },
  { label: "Categories & tags", href: "/admin/labels" },
  { label: "Challenges", href: "/admin/challenges" },
  { label: "Accounts", href: "/admin/users" },
  { label: "Trash", href: "/admin/trash" },
  { label: "Settings", href: "/admin/settings" },
  { label: "Audit", href: "/admin/audit" },
];

export function AdminWorkspaceTabs({
  showNewModuleButton = true,
}: {
  showNewModuleButton?: boolean;
}) {
  const pathname = usePathname() || "/admin";
  const { effectivePathname, pendingPath } = useOptimisticPathname(pathname);

  return (
    <div className="mb-5 rounded-3xl border border-[#ddead1] bg-white p-5 shadow-card sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-[0.15em] text-[#245A1F]">
            Admin Workspace
          </p>
          <h1 className="mt-1 text-xl font-bold text-[#0F2E12] sm:text-2xl">
            Content management
          </h1>
          <p className="mt-1 text-xs leading-relaxed text-[#606F49] sm:text-sm">
            Create, upload, and maintain the modules powering every study
            activity.
          </p>
        </div>

        {showNewModuleButton && (
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/admin/modules/new?mode=upload"
              className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl border border-[#c7ddb5] bg-white px-4 py-2.5 text-xs font-semibold text-[#245A1F] transition-all duration-200 hover:bg-[#EEF3E9] active:scale-[0.98] sm:text-sm"
            >
              <Upload
                className="h-4 w-4"
                strokeWidth={2}
                aria-hidden="true"
              />
              <span>Upload module</span>
            </Link>

            <Link
              href="/admin/modules/new?mode=blank"
              className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-[#245A1F] px-4 py-2.5 text-xs font-semibold text-white transition-all duration-200 active:scale-[0.98] hover:bg-[#3F7A2E] sm:text-sm"
            >
              <Plus className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />
              <span>New module</span>
            </Link>
          </div>
        )}
      </div>

      {/* Workspace Tab Strip */}
      <nav
        aria-label="Workspace tabs"
        className="pq-scroll-x pq-snap-x mt-5 flex items-center gap-2 border-t border-[#E5EDE0] pt-3.5"
      >
        {TABS.map((tab) => {
          const isModulesRoot =
            tab.href === "/admin/modules" && effectivePathname === "/admin";
          const active =
            isModulesRoot ||
            effectivePathname === tab.href ||
            effectivePathname.startsWith(`${tab.href}/`);
          const isLoadingTab =
            pendingPath !== null &&
            pendingPath !== pathname &&
            (pendingPath === tab.href ||
              pendingPath.startsWith(`${tab.href}/`));
          return (
            <Link
              key={tab.href}
              href={tab.href}
              aria-current={active ? "page" : undefined}
              className={`pq-snap-item inline-flex min-h-9 shrink-0 items-center justify-center gap-1.5 rounded-xl px-3.5 py-1.5 text-center text-xs font-semibold transition-colors sm:text-sm ${
                active
                  ? "pq-nav-active-pill pq-nav-active-text bg-[#DCEBCA] text-[#0F2E12]"
                  : "text-[#606F49] hover:bg-[#EEF3E9] hover:text-[#0F2E12]"
              }`}
            >
              <span>{tab.label}</span>
              {isLoadingTab && (
                <Loader2
                  className="h-3.5 w-3.5 animate-spin text-[#163F18]"
                  strokeWidth={2.2}
                  aria-hidden="true"
                />
              )}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
