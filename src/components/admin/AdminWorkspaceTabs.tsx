"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Loader2, Plus, Upload } from "lucide-react";
import { useOptimisticPathname } from "@/components/ui/NavigationFeedback";

const TABS = [
  { label: "Modules", href: "/admin/modules" },
  { label: "Categories & Tags", href: "/admin/labels" },
  { label: "Challenges", href: "/admin/challenges" },
  { label: "Accounts", href: "/admin/users" },
  { label: "Trash", href: "/admin/trash" },
  { label: "Settings", href: "/admin/settings", desktopOnly: true },
  { label: "Audit", href: "/admin/audit", desktopOnly: true },
];

export function AdminWorkspaceTabs({
  showNewModuleButton = true,
}: {
  showNewModuleButton?: boolean;
}) {
  const pathname = usePathname() || "/admin";
  const { effectivePathname, pendingPath } = useOptimisticPathname(pathname);

  return (
    <div className="mb-4 space-y-3 sm:mb-5">
      <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:gap-4">
        <div className="min-w-0">
          <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#245A1F] sm:text-[11px] sm:tracking-[0.15em]">
            Admin Workspace
          </p>
          <h1 className="mt-1 text-2xl font-bold leading-tight text-[#0F2E12] sm:text-2xl">
            Content Management
          </h1>
          <p className="mt-1 max-w-2xl text-xs leading-relaxed text-[#606F49] sm:text-sm">
            Create, upload, and maintain the modules powering every study
            activity.
          </p>
        </div>

        {showNewModuleButton && (
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/admin/modules/new?mode=upload"
              className="hidden min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl border border-[#c7ddb5] bg-white px-4 py-2.5 text-xs font-semibold text-[#245A1F] transition-all duration-200 hover:bg-[#EEF3E9] active:scale-[0.98] sm:inline-flex sm:text-sm cursor-pointer"
            >
              <Upload className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
              <span>Upload Module</span>
            </Link>

            <Link
              href="/admin/modules/new?mode=blank"
              className="inline-flex min-h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#245A1F] px-3.5 py-2 text-xs font-semibold text-white transition-all duration-200 active:scale-[0.98] hover:bg-[#3F7A2E] sm:min-h-11 sm:gap-2 sm:px-4 sm:py-2.5 sm:text-sm cursor-pointer"
            >
              <Plus className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />
              <span>New module</span>
            </Link>
          </div>
        )}
      </div>

      <nav
        aria-label="Workspace tabs"
        className="flex flex-wrap items-center gap-1.5 border-b border-[#E5EDE0] pb-2.5 sm:mt-5 sm:gap-2 sm:border-b-0 sm:border-t sm:pb-0 sm:pt-3.5"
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
              className={`${tab.desktopOnly ? "hidden sm:inline-flex" : "inline-flex"} cursor-pointer min-h-9 shrink-0 items-center justify-center gap-1.5 rounded-xl px-2.5 py-1.5 text-center text-[11px] font-semibold transition-colors sm:px-3.5 sm:text-sm ${
                active
                  ? "pq-nav-active-pill pq-nav-active-text bg-[#DCEBCA] text-[#0F2E12]"
                  : "text-[#606F49] hover:bg-[#DCEBCA] hover:text-[#0F2E12]"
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
