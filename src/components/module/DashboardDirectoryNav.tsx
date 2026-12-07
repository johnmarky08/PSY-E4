"use client";

import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import Link from "next/link";
import {
  BookOpen,
  ChevronRight,
  Layers,
  Library,
  List,
  Loader2,
  Timer,
  Trophy,
} from "lucide-react";
import { notifyWorking } from "@/components/ui/NavigationFeedback";
import { useIsGuest } from "@/components/guest/GuestMode";
import { getPreferredScrollBehavior } from "@/lib/scroll-behavior";

export type DashboardDirectoryItem = {
  num: string;
  id: string;
  shortTitle: string;
  title: string;
  meta: string;
  href: string;
};

function getOffsetTopWithin(container: HTMLElement, target: HTMLElement): number {
  let top = 0;
  let current: HTMLElement | null = target;

  while (current && current !== container) {
    top += current.offsetTop;
    current = current.offsetParent as HTMLElement | null;
  }

  return top;
}

function DirectoryIcon({
  num,
  isSelected,
  isHovered,
}: {
  num: string;
  isSelected: boolean;
  isHovered: boolean;
}) {
  const iconProps = {
    className: `h-4 w-4 shrink-0 transition-transform duration-200 ${
      isSelected
        ? "pq-nav-active-accent-icon scale-105 text-[#DCEBCA]"
        : isHovered
          ? "scale-105 text-[#245A1F] dark:text-[#9BE086]"
          : "text-[#3F7A2E] dark:text-[#8BD97C]"
    }`,
    strokeWidth: 1.9,
    "aria-hidden": true as const,
  };
  switch (num) {
    case "01":
      return <BookOpen {...iconProps} />;
    case "02":
      return <Layers {...iconProps} />;
    case "03":
      return <Timer {...iconProps} />;
    case "04":
      return <Trophy {...iconProps} />;
    default:
      return <Library {...iconProps} />;
  }
}

export function DashboardDirectoryNav({
  items,
  overallProgress,
}: {
  items: DashboardDirectoryItem[];
  overallProgress: number;
}) {
  const isGuest = useIsGuest();
  const [entered, setEntered] = useState(false);
  // Stagger only during the entrance; afterwards color/hover respond immediately.
  const [staggerDone, setStaggerDone] = useState(false);
  const [activeIdx, setActiveIdx] = useState(0);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const [jumpingIdx, setJumpingIdx] = useState<number | null>(null);

  const activePillRef = useRef<HTMLSpanElement | null>(null);
  const hoverPillRef = useRef<HTMLSpanElement | null>(null);
  const itemRefs = useRef<(HTMLAnchorElement | null)[]>([]);
  const manualLockUntilRef = useRef<number>(0);
  const hoverEnterTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hoverLeaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const raf = requestAnimationFrame(() => setEntered(true));
    const staggerTimer = window.setTimeout(() => setStaggerDone(true), 1200);
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(staggerTimer);
    };
  }, []);

  // Sync mobile jump-rail pills (`[data-sr-spy-link]`) whenever activeIdx changes
  useEffect(() => {
    if (typeof document === "undefined") return;
    const activeId = items[activeIdx]?.id;
    if (!activeId) return;
    document
      .querySelectorAll<HTMLElement>("[data-sr-spy-link]")
      .forEach((el) => {
        el.dataset.active = el.dataset.srSpyLink === activeId ? "true" : "false";
      });
  }, [activeIdx, items]);

  // Direct scroll-spy + hash tracker so left panel ALWAYS tracks the open section
  useEffect(() => {
    if (typeof window === "undefined" || items.length === 0) return;

    let rafId = 0;
    let ticking = false;

    const computeActiveSection = () => {
      ticking = false;
      if (Date.now() < manualLockUntilRef.current) return;

      const vh = window.innerHeight || 800;
      const scrollY = window.scrollY || window.pageYOffset || 0;
      const docH = document.documentElement.scrollHeight || 1;

      // Near bottom of page -> highlight final section cleanly
      if (scrollY > 120 && scrollY + vh >= docH - 64) {
        setActiveIdx(items.length - 1);
        return;
      }

      const triggerY = Math.max(150, vh * 0.34);
      let nextIdx = 0;

      for (let i = 0; i < items.length; i++) {
        const sec = document.getElementById(items[i].id);
        if (!sec) continue;
        const rect = sec.getBoundingClientRect();
        if (rect.top <= triggerY) {
          nextIdx = i;
        }
      }

      setActiveIdx((prev) => (prev === nextIdx ? prev : nextIdx));
    };

    const onScrollOrResize = () => {
      if (!ticking) {
        ticking = true;
        rafId = window.requestAnimationFrame(computeActiveSection);
      }
    };

    const onHashChange = () => {
      const hashId = window.location.hash.replace(/^#/, "");
      if (!hashId) return;
      const found = items.findIndex((it) => it.id === hashId);
      if (found >= 0) {
        manualLockUntilRef.current = Date.now() + 720;
        setActiveIdx(found);
      }
    };

    // Initial check (respect URL #hash if present)
    onHashChange();
    computeActiveSection();

    window.addEventListener("scroll", onScrollOrResize, { passive: true });
    window.addEventListener("resize", onScrollOrResize, { passive: true });
    window.addEventListener("hashchange", onHashChange);

    return () => {
      window.removeEventListener("scroll", onScrollOrResize);
      window.removeEventListener("resize", onScrollOrResize);
      window.removeEventListener("hashchange", onHashChange);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [items]);

  useEffect(() => {
    return () => {
      if (hoverEnterTimerRef.current) clearTimeout(hoverEnterTimerRef.current);
      if (hoverLeaveTimerRef.current) clearTimeout(hoverLeaveTimerRef.current);
    };
  }, []);

  // Gliding solid active pill (tracks currently open section)
  useLayoutEffect(() => {
    const pill = activePillRef.current;
    if (!pill) return;
    const el = itemRefs.current[activeIdx];
    if (!el) {
      pill.style.opacity = "0";
      return;
    }
    pill.style.opacity = "1";
    const list = pill.parentElement;
    const top = list ? getOffsetTopWithin(list, el) : el.offsetTop;
    pill.style.transform = `translate3d(0, ${top}px, 0)`;
    pill.style.height = `${el.offsetHeight}px`;
  }, [activeIdx, entered, items.length]);

  // Subtle secondary hover preview pill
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
    const list = pill.parentElement;
    const top = list ? getOffsetTopWithin(list, el) : el.offsetTop;
    pill.style.transform = `translate3d(0, ${top}px, 0)`;
    pill.style.height = `${el.offsetHeight}px`;
  }, [hoverIdx, activeIdx, entered, items.length]);

  const handleItemClick = useCallback(
    (event: React.MouseEvent<HTMLAnchorElement>, idx: number, id: string) => {
      event.preventDefault();
      manualLockUntilRef.current = Date.now() + 800;
      setActiveIdx(idx);
      setJumpingIdx(idx);
      notifyWorking(`Opening ${items[idx]?.shortTitle ?? "section"}...`, 360);

      const targetEl = document.getElementById(id);
      if (targetEl) {
        targetEl.scrollIntoView({
          behavior: getPreferredScrollBehavior(),
          block: "start",
        });
        window.history.replaceState(null, "", `#${id}`);
      }

      window.setTimeout(() => {
        setJumpingIdx((curr) => (curr === idx ? null : curr));
      }, 420);
    },
    [items],
  );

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
    <div className="overflow-hidden rounded-2xl border border-[#ddead1] bg-white shadow-card">
      <div className="flex items-center justify-between gap-2.5 bg-[#0F2E12] px-5 py-4 text-white">
        <span className="flex items-center gap-2.5">
          <List
            className="h-4 w-4 text-[#A9C78B]"
            strokeWidth={2}
            aria-hidden="true"
          />
          <span className="text-sm font-semibold">In This Dashboard</span>
        </span>
        <span className="rounded-full border border-white/12 bg-white/8 px-2 py-0.5 text-[10.5px] font-semibold text-[#CFE1B9]">
          {items[activeIdx]?.num ?? "01"} / 0{items.length}
        </span>
      </div>

      <ul
        onMouseLeave={handleListLeave}
        className="relative space-y-0.5 p-2"
      >
        {/* Secondary hover preview pill */}
        <span
          ref={hoverPillRef}
          aria-hidden="true"
          style={{ opacity: 0, height: 0 }}
          className="pq-dashboard-hover-pill pointer-events-none absolute inset-x-2 top-0 rounded-xl transition-[transform,height,opacity] duration-180 ease-[var(--pq-ease-out)]"
        />

        {/* Primary gliding active section highlight pill */}
        <span
          ref={activePillRef}
          aria-hidden="true"
          style={{ opacity: 0, height: 0 }}
          className="pointer-events-none absolute inset-x-2 top-0 rounded-xl bg-[#245A1F] shadow-2xs transition-[transform,height,opacity] duration-240 ease-[var(--pq-ease-out)]"
        />

        {items.map((item, idx) => {
          const isSelected = activeIdx === idx;
          const isHovered = hoverIdx === idx && !isSelected;
          const isJumping = jumpingIdx === idx;

          return (
            <li key={item.num} className="relative z-10">
              <a
                ref={(el) => {
                  itemRefs.current[idx] = el;
                }}
                href={item.href}
                aria-current={isSelected ? "location" : undefined}
                onClick={(e) => handleItemClick(e, idx, item.id)}
                onMouseEnter={() => handleItemEnter(idx)}
                onFocus={() => setHoverIdx(idx)}
                onBlur={handleListLeave}
                style={{
                  transitionDelay:
                    entered && !staggerDone ? `0ms, ${20 + idx * 24}ms, ${20 + idx * 24}ms` : "0ms",
                }}
                className={`cursor-pointer pq-sidenav-item group flex min-h-10 items-center justify-between gap-2.5 rounded-xl px-3.5 py-2.5 text-sm ${
                  entered
                    ? "translate-y-0 opacity-100"
                    : "translate-y-1.5 opacity-0"
                } ${
                  isSelected
                    ? "font-semibold text-white pq-nav-active-accent-text"
                    : isHovered
                      ? "font-medium text-[#0F2E12] dark:text-white"
                      : "text-[#4b6043] dark:text-[#C4D7B6]"
                }`}
              >
                <span className="flex min-w-0 items-center gap-2.5">
                  <span
                    className={`text-xs font-bold ${
                      isSelected
                        ? "pq-nav-active-accent-text text-white"
                        : "text-[#3F7A2E] dark:text-[#8BD97C]"
                    }`}
                  >
                    {item.num}
                  </span>
                  <DirectoryIcon
                    num={item.num}
                    isSelected={isSelected}
                    isHovered={isHovered}
                  />
                  <span className="truncate">{item.title}</span>
                </span>

                <span
                  className={`inline-flex shrink-0 items-center gap-1 text-[11px] font-medium ${
                    isSelected
                      ? "pq-nav-active-accent-text text-white"
                      : "text-[#606F49] dark:text-[#9FB68E]"
                  }`}
                >
                  <span>{item.meta}</span>
                  {isJumping ? (
                    <Loader2
                      className="pq-nav-active-accent-icon h-3.5 w-3.5 animate-spin text-[#DCEBCA]"
                      strokeWidth={2.2}
                      aria-hidden="true"
                    />
                  ) : (
                    <ChevronRight
                      className={`h-3.5 w-3.5 transition-all duration-200 ${
                        isSelected
                          ? "pq-nav-active-accent-icon translate-x-0.5 text-[#DCEBCA] opacity-100"
                          : isHovered
                            ? "translate-x-0.5 text-[#3F7A2E] opacity-100"
                            : "opacity-0 group-hover:opacity-70"
                      }`}
                      strokeWidth={1.9}
                      aria-hidden="true"
                    />
                  )}
                </span>
              </a>
            </li>
          );
        })}
      </ul>

      <div className="border-t border-[#EEF3E9] bg-[#F8FAF6] px-5 py-4">
        <div className="flex items-center justify-between text-xs font-medium text-[#606F49]">
          <span className="font-semibold text-[#0F2E12]">Your Progress</span>
          {/* My Progress is an account page: hidden for guests. */}
          {!isGuest && (
            <Link
              href="/account/progress"
              className="font-semibold text-[#245A1F] hover:underline cursor-pointer"
            >
              View History
            </Link>
          )}
        </div>
        <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-[#ddead1]">
          <div
            className="h-full rounded-full bg-[#3F7A2E] transition-all duration-500"
            style={{ width: `${overallProgress}%` }}
          />
        </div>
        <p className="mt-1.5 text-right text-[11px] font-medium text-[#606F49]">
          {overallProgress}% complete
        </p>
      </div>
    </div>
  );
}
