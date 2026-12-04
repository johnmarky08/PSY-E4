"use client";

import React, { Suspense } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ADMIN_SIDEBAR_LINKS } from "@/lib/nav-data";

function AdminSidebarInner({ pathname }: { pathname: string }) {
  return (
    <>
      {/* Mobile-first Scroll-Snap pill bar with custom botanical scrollbar (< lg) */}
      <nav
        aria-label="Admin sections"
        className="pq-scroll-x pq-snap-x mb-4 flex w-full max-w-full min-w-0 items-center gap-2 rounded-2xl border border-[#c7ddb5] bg-white px-3 pb-2.5 pt-2 shadow-2xs lg:hidden"
      >
        {ADMIN_SIDEBAR_LINKS.map((item) => {
          const active = item.exact
            ? pathname === item.href
            : pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`pq-snap-item inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                active
                  ? "bg-[#0F2E12] text-white"
                  : "border border-[#c7ddb5] bg-[#F4F7F1] text-[#245A1F] active:bg-[#ddead1]"
              }`}
            >
              <span className={active ? "text-[#A9C78B]" : "text-[#3F7A2E]"}>
                {item.num}
              </span>
              <span>{item.name}</span>
            </Link>
          );
        })}
      </nav>

      {/* Desktop (lg+) floating "Admin Console" card modeled on 4.webp */}
      <aside className="hidden overflow-hidden rounded-2xl border border-[#c7ddb5] bg-white shadow-card lg:block">
        <div className="flex items-center gap-2.5 bg-[#0F2E12] px-5 py-4 text-white">
          <svg
            className="h-4 w-4 text-[#A9C78B]"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            aria-hidden="true"
          >
            <path strokeLinecap="round" d="M4 6h16M4 12h16M4 18h10" />
          </svg>
          <span className="text-sm font-bold tracking-wide">Admin Console</span>
        </div>

        <ul className="divide-y divide-[#EEF3E9] p-2">
          {ADMIN_SIDEBAR_LINKS.map((item) => {
            const active = item.exact
              ? pathname === item.href
              : pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className={`flex min-h-11 items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm transition-colors ${
                    active
                      ? "border-l-4 border-[#3F7A2E] bg-[#ddead1]/75 font-semibold text-[#0F2E12]"
                      : "text-[#4b6043] hover:bg-[#F4F7F1] hover:text-[#0F2E12]"
                  }`}
                >
                  <span className="text-xs font-bold text-[#3F7A2E]">
                    {item.num}
                  </span>
                  <span>{item.name}</span>
                </Link>
              </li>
            );
          })}
        </ul>

        <div className="border-t border-[#EEF3E9] bg-[#F8FAF6] px-4 py-3">
          <Link
            href="/"
            className="flex items-center justify-between text-xs font-semibold text-[#245A1F] hover:text-[#3F7A2E]"
          >
            <span>← Switch to Student Portal</span>
          </Link>
        </div>
      </aside>
    </>
  );
}

function AdminSidebarWithPath() {
  const pathname = usePathname() || "/admin";
  return <AdminSidebarInner pathname={pathname} />;
}

export function AdminSidebar() {
  return (
    <Suspense fallback={<AdminSidebarInner pathname="/admin" />}>
      <AdminSidebarWithPath />
    </Suspense>
  );
}
