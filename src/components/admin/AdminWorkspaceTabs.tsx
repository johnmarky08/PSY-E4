"use client";

import React from "react";
import Link from "next/link";
import { Plus } from "lucide-react";

/**
 * Admin page header: title and the New Module action. Section navigation
 * lives in AdminSidebar only (the desktop side panel and the mobile drop-down menu).
 */
export function AdminWorkspaceTabs({
  showNewModuleButton = false,
  title = "Content Management",
  description = "Create and maintain the modules powering every study activity.",
}: {
  showNewModuleButton?: boolean;
  title?: string;
  description?: string;
}) {
  return (
    <div className="mb-4 sm:mb-5">
      <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:gap-4">
        <div className="min-w-0">
          <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#245A1F] sm:text-[11px] sm:tracking-[0.15em]">
            Admin Workspace
          </p>
          <h1 className="mt-1 text-2xl font-bold leading-tight text-[#0F2E12] sm:text-2xl">
            {title}
          </h1>
          <p className="mt-1 max-w-2xl text-xs leading-relaxed text-[#606F49] sm:text-sm">
            {description}
          </p>
        </div>

        {showNewModuleButton && (
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/admin/modules/new"
              className="inline-flex min-h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#245A1F] px-3.5 py-2 text-xs font-semibold text-white transition-all duration-200 active:scale-[0.98] hover:bg-[#3F7A2E] sm:min-h-11 sm:gap-2 sm:px-4 sm:py-2.5 sm:text-sm cursor-pointer"
            >
              <Plus className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />
              <span>New Module</span>
            </Link>
          </div>
        )}
      </div>

    </div>
  );
}
