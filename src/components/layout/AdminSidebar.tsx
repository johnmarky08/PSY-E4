"use client";

import React, {
  Suspense,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ArrowLeft,
  BookOpen,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  LayoutDashboard,
  Loader2,
  Palette,
  Settings,
  SlidersHorizontal,
  Tags,
  Timer,
  Trash2,
  Users,
} from "lucide-react";
import { useOptimisticPathname } from "@/components/ui/NavigationFeedback";
import { ADMIN_SIDEBAR_LINKS } from "@/lib/nav-data";

function AdminNavIcon({
  href,
  active,
  highlighted,
}: {
  href: string;
  active: boolean;
  highlighted?: boolean;
}) {
  const iconProps = {
    className: `h-4 w-4 shrink-0 transition-transform duration-200 ${
      active
        ? "pq-nav-active-icon pq-nav-active-accent-icon scale-105 text-[#163F18]"
        : highlighted
          ? "scale-105 text-[#245A1F] dark:text-[#9BE086]"
          : "text-[#3F7A2E] dark:text-[#8BD97C]"
    }`,
    strokeWidth: active ? 2.15 : 1.9,
    "aria-hidden": true as const,
  };
  switch (href) {
    case "/admin":
      return <LayoutDashboard {...iconProps} />;
    case "/admin/modules":
      return <BookOpen {...iconProps} />;
    case "/admin/labels":
      return <Tags {...iconProps} />;
    case "/admin/challenges":
      return <Timer {...iconProps} />;
    case "/admin/users":
      return <Users {...iconProps} />;
    case "/admin/trash":
      return <Trash2 {...iconProps} />;
    case "/admin/settings":
      return <Settings {...iconProps} />;
    case "/admin/customize":
      return <Palette {...iconProps} />;
    default:
      return <ClipboardList {...iconProps} />;
  }
}

function AdminSidebarInner({ pathname }: { pathname: string }) {
  const { effectivePathname, pendingPath } = useOptimisticPathname(pathname);
  const [entered, setEntered] = useState(false);
  // Stagger only during the entrance; afterwards color/hover respond immediately.
  const [staggerDone, setStaggerDone] = useState(false);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const [mobileSectionsExpanded, setMobileSectionsExpanded] = useState(false);

  const activePillRef = useRef<HTMLSpanElement | null>(null);
  const hoverPillRef = useRef<HTMLSpanElement | null>(null);
  const itemRefs = useRef<(HTMLLIElement | null)[]>([]);
  const hoverEnterTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hoverLeaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const activeIdx = useMemo(() => {
    const found = ADMIN_SIDEBAR_LINKS.findIndex((item) =>
      item.exact
        ? effectivePathname === item.href
        : effectivePathname === item.href ||
          effectivePathname.startsWith(`${item.href}/`),
    );
    return found >= 0 ? found : 0;
  }, [effectivePathname]);
  const activeItem = ADMIN_SIDEBAR_LINKS[activeIdx];

  useEffect(() => {
    const raf = requestAnimationFrame(() => setEntered(true));
    const staggerTimer = window.setTimeout(() => setStaggerDone(true), 1200);
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(staggerTimer);
    };
  }, []);

  useEffect(() => {
    return () => {
      if (hoverEnterTimerRef.current) clearTimeout(hoverEnterTimerRef.current);
      if (hoverLeaveTimerRef.current) clearTimeout(hoverLeaveTimerRef.current);
    };
  }, []);

  // Measure each positioned <li> against the <ul>; an anchor's offsetParent is its <li>.
  // Using the anchor offsetTop therefore pins the pill to the first row on every page.
  useLayoutEffect(() => {
    const pill = activePillRef.current;
    if (!pill) return;
    const el = itemRefs.current[activeIdx];
    if (!el) {
      pill.style.opacity = "0";
      return;
    }
    pill.style.opacity = "1";
    pill.style.transform = `translate3d(0, ${el.offsetTop}px, 0)`;
    pill.style.height = `${el.offsetHeight}px`;
  }, [activeIdx, entered]);

  // Secondary hover preview pill
  useLayoutEffect(() => {
    const pill = hoverPillRef.current;
    if (!pill) return;
    if (hoverIdx === null || hoverIdx === activeIdx) {
      pill.style.opacity = "0";
      return;
    }
    const el = itemRefs.current[hoverIdx];
    if (!el) {
      pill.style.opacity = "0";
      return;
    }
    pill.style.opacity = "1";
    pill.style.transform = `translate3d(0, ${el.offsetTop}px, 0)`;
    pill.style.height = `${el.offsetHeight}px`;
  }, [hoverIdx, activeIdx, entered]);

  const handleItemEnter = (idx: number) => {
    if (hoverLeaveTimerRef.current) {
      clearTimeout(hoverLeaveTimerRef.current);
      hoverLeaveTimerRef.current = null;
    }
    if (hoverEnterTimerRef.current) clearTimeout(hoverEnterTimerRef.current);
    hoverEnterTimerRef.current = setTimeout(() => {
      setHoverIdx(idx);
    }, 30);
  };

  const handleListLeave = () => {
    if (hoverEnterTimerRef.current) {
      clearTimeout(hoverEnterTimerRef.current);
      hoverEnterTimerRef.current = null;
    }
    if (hoverLeaveTimerRef.current) clearTimeout(hoverLeaveTimerRef.current);
    hoverLeaveTimerRef.current = setTimeout(() => {
      setHoverIdx(null);
    }, 120);
  };

  return (
    <>
      {/* Keep the compact mobile admin navigator sticky below the app bar; its section list expands on demand. */}
      <div className="pq-admin-mobile-sticky sticky top-[calc(var(--pq-header-h,56px)+0.5rem)] z-40 w-full min-w-0 rounded-2xl border border-[#ddead1] bg-white p-2.5 shadow-news lg:hidden">
        <div className="flex items-center justify-between gap-3 px-1 py-0.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-[#E6F0DF] text-[#245A1F]">
              <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#606F49]">Admin Sections</p>
              <p className="truncate text-sm font-bold text-[#0F2E12]">{activeItem?.name ?? "Overview"}</p>
            </div>
          </div>
          <button
            type="button"
            aria-expanded={mobileSectionsExpanded}
            aria-controls="pq-admin-mobile-section-panel"
            onClick={() => setMobileSectionsExpanded((expanded) => !expanded)}
            className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-xl border border-[#c7ddb5] bg-[#F8FAF6] px-3 text-xs font-semibold text-[#245A1F] transition-colors hover:border-[#87ab69] hover:bg-[#E6F0DF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3F7A2E]"
          >
            <span>{mobileSectionsExpanded ? "Collapse" : "Expand"}</span>
            <ChevronDown
              className={`h-4 w-4 transition-transform duration-200 ${mobileSectionsExpanded ? "rotate-180" : "rotate-0"}`}
              aria-hidden="true"
            />
          </button>
        </div>

        <div
          id="pq-admin-mobile-section-panel"
          className="pq-admin-mobile-section-panel"
          data-open={mobileSectionsExpanded ? "true" : "false"}
          aria-hidden={!mobileSectionsExpanded}
          inert={!mobileSectionsExpanded}
        >
          <div className="pq-admin-mobile-section-panel-inner rounded-2xl border border-[#ddead1] bg-white p-2.5 shadow-news">
            <nav
              aria-label="Admin sections"
              className="pq-admin-mobile-sections grid grid-cols-2 gap-2 sm:grid-cols-3"
            >
              {ADMIN_SIDEBAR_LINKS.map((item, idx) => {
                const active = idx === activeIdx;
                const isLoadingItem =
                  pendingPath !== null &&
                  pendingPath !== pathname &&
                  (item.exact
                    ? pendingPath === item.href
                    : pendingPath === item.href ||
                      pendingPath.startsWith(`${item.href}/`));
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    onClick={() => setMobileSectionsExpanded(false)}
                    data-pq-admin-unpaired={
                      idx === ADMIN_SIDEBAR_LINKS.length - 1 && ADMIN_SIDEBAR_LINKS.length % 2 === 1
                        ? "true"
                        : undefined
                    }
                    className={`pq-admin-mobile-section-link cursor-pointer inline-flex min-h-10 w-full min-w-0 items-center justify-start gap-2 rounded-xl border px-3 py-2 text-left text-xs font-semibold transition-[color,background-color,transform,border-color,box-shadow] duration-200 outline-none focus-visible:ring-2 focus-visible:ring-[#3F7A2E] hover:-translate-y-0.5 hover:shadow-sm active:scale-[0.98] motion-reduce:transition-none motion-reduce:transform-none ${
                      active
                        ? "pq-nav-active-pill pq-nav-active-text border-transparent bg-[#DCEBCA] text-[#0F2E12] shadow-2xs"
                        : "border-[#ddead1] bg-[#F4F7F1] text-[#245A1F] hover:bg-[#DCEBCA] hover:text-[#0F2E12] active:bg-[#ddead1]"
                    }`}
                  >
                    {isLoadingItem ? (
                      <Loader2
                        className="pq-nav-active-icon pq-nav-active-accent-icon h-3.5 w-3.5 animate-spin text-[#163F18]"
                        strokeWidth={2.2}
                        aria-hidden="true"
                      />
                    ) : (
                      <AdminNavIcon href={item.href} active={active} />
                    )}
                    <span>{item.name}</span>
                  </Link>
                );
              })}
            </nav>
          </div>
        </div>
      </div>

      {/* Desktop (lg+) floating "Admin Console" left panel with unmistakable gliding active highlight */}
      <aside
        data-sr="left" suppressHydrationWarning
        className="hidden max-h-[calc(100dvh-6.5rem)] min-h-0 overflow-hidden rounded-2xl border border-[#ddead1] bg-white shadow-card lg:flex lg:flex-col"
      >
        <div className="z-20 flex shrink-0 items-center gap-2.5 bg-[#0F2E12] px-5 py-4 text-white">
          <SlidersHorizontal
            className="h-4 w-4 text-[#A9C78B]"
            strokeWidth={2}
            aria-hidden="true"
          />
          <span className="text-sm font-semibold">Admin Console</span>
        </div>

        <ul
          onMouseLeave={handleListLeave}
          className="pq-subtle-panel-scrollbar relative min-h-0 space-y-0.5 overflow-y-auto overscroll-contain p-2"
        >
          {/* Hover preview pill */}
          <span
            ref={hoverPillRef}
            aria-hidden="true"
            style={{ opacity: 0, height: 0 }}
            className="pq-admin-hover-pill pointer-events-none absolute inset-x-2 top-0 rounded-xl transition-[transform,height,opacity] duration-180 ease-[var(--pq-ease-out)]"
          />

          {/* Light-green gliding active page highlight pill */}
          <span
            ref={activePillRef}
            aria-hidden="true"
            style={{ opacity: 0, height: 0 }}
            className="pq-nav-active-pill pointer-events-none absolute inset-x-2 top-0 rounded-xl bg-[#DCEBCA] shadow-2xs transition-[transform,height,opacity] duration-240 ease-[var(--pq-ease-out)]"
          />

          {ADMIN_SIDEBAR_LINKS.map((item, idx) => {
            const active = idx === activeIdx;
            const isHovered = idx === hoverIdx && !active;
            const isLoadingItem =
              pendingPath !== null &&
              pendingPath !== pathname &&
              (item.exact
                ? pendingPath === item.href
                : pendingPath === item.href ||
                  pendingPath.startsWith(`${item.href}/`));

            return (
              <li
                key={item.href}
                ref={(el) => {
                  itemRefs.current[idx] = el;
                }}
                className="relative z-10"
              >
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  onMouseEnter={() => handleItemEnter(idx)}
                  onFocus={() => setHoverIdx(idx)}
                  onBlur={handleListLeave}
                  style={{
                    transitionDelay:
                    entered && !staggerDone ? `0ms, ${20 + idx * 24}ms, ${20 + idx * 24}ms` : "0ms",
                  }}
                  className={`cursor-pointer pq-sidenav-item group flex min-h-10 items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-sm outline-none focus:outline-none ${
                    entered
                      ? "translate-y-0 opacity-100"
                      : "translate-y-1.5 opacity-0"
                  } ${
                    active
                      ? "pq-nav-active-text pq-nav-active-accent-text font-semibold text-white"
                      : isHovered
                        ? "font-medium text-[#0F2E12] dark:text-white"
                        : "text-[#4b6043] dark:text-[#C4D7B6]"
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <AdminNavIcon
                      href={item.href}
                      active={active}
                      highlighted={isHovered}
                    />
                    <span>{item.name}</span>
                  </span>

                  {isLoadingItem ? (
                    <Loader2
                      className="pq-nav-active-icon pq-nav-active-accent-icon h-4 w-4 shrink-0 animate-spin text-[#163F18]"
                      strokeWidth={2.2}
                      aria-hidden="true"
                    />
                  ) : (
                    <ChevronRight
                      className={`h-4 w-4 shrink-0 transition-all duration-200 ${
                        active
                          ? "pq-nav-active-icon pq-nav-active-accent-icon translate-x-0.5 text-[#163F18] opacity-100"
                          : isHovered
                            ? "translate-x-0.5 text-[#3F7A2E] opacity-100"
                            : "text-[#728359] opacity-0 group-hover:opacity-70"
                      }`}
                      strokeWidth={1.9}
                      aria-hidden="true"
                    />
                  )}
                </Link>
              </li>
            );
          })}
        </ul>

        <div className="shrink-0 border-t border-[#EEF3E9] bg-[#F8FAF6] px-4 py-3">
          <Link
            href="/"
            className="group inline-flex items-center gap-1.5 text-xs font-semibold text-[#245A1F] transition-colors hover:text-[#3F7A2E] cursor-pointer"
          >
            <ArrowLeft
              className="h-3.5 w-3.5 transition-transform duration-200 group-hover:-translate-x-0.5"
              strokeWidth={2}
              aria-hidden="true"
            />
            <span>Switch to Student Portal</span>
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
