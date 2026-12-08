"use client";

import React, {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { useOverlayRoot } from "@/hooks/useOverlayRoot";
import { Check, ChevronDown, Search } from "lucide-react";

export type SelectOption = {
  value: string;
  label: string;
  sublabel?: string;
  colorDot?: string;
  disabled?: boolean;
};

/**
 * AnimatedSelect (inspired by reactbits.dev GlideSelect + StaggeredMenu):
 * - Smooth spring-open & animated-exit popover portaled to document.body (or the active fullscreen element)
 *   so it is never clipped inside cards, modals, or sticky headers.
 * - Gliding botanical highlight pill (#EEF3E9) follows pointer & keyboard focus.
 * - Staggered option entrance, 180deg rotating ChevronDown, full keyboard
 *   accessibility (ArrowUp, ArrowDown, Home, End, Enter, Escape), and zero
 *   mobile text truncation.
 */
export function AnimatedSelect({
  id,
  name,
  value,
  onChange,
  options,
  placeholder = "Select option",
  ariaLabel,
  disabled = false,
  size = "md",
  variant = "default",
  searchableThreshold = 8,
  align = "left",
  truncateLabel = false,
  className = "",
}: {
  id?: string;
  name?: string;
  value: string;
  onChange: (nextValue: string) => void;
  options: readonly SelectOption[];
  placeholder?: string;
  ariaLabel?: string;
  disabled?: boolean;
  size?: "sm" | "md";
  variant?: "default" | "subtle" | "dark";
  searchableThreshold?: number;
  align?: "left" | "right";
  /** Keep the closed trigger on one line with an ellipsis; the menu still shows full labels. */
  truncateLabel?: boolean;
  className?: string;
}) {
  // Inside a fullscreen surface the menu must render within it, or it opens invisibly.
  const overlayRoot = useOverlayRoot();
  const reactId = useId();
  const triggerId = id ?? `pq-select-${reactId}`;
  const listboxId = `${triggerId}-listbox`;

  const [mounted, setMounted] = useState(false);
  const [visible, setVisible] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState<number>(0);
  const [coords, setCoords] = useState<{
    top: number;
    left: number;
    width: number;
    openUpward: boolean;
  } | null>(null);

  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);
  const glidePillRef = useRef<HTMLSpanElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const optionRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const selectedOption = useMemo(
    () => options.find((o) => o.value === value) ?? null,
    [options, value],
  );

  const showSearch = options.length >= searchableThreshold;

  const filteredOptions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (o) =>
        o.label.toLowerCase().includes(q) ||
        (o.sublabel && o.sublabel.toLowerCase().includes(q)),
    );
  }, [options, query]);

  const updateCoords = useCallback(() => {
    const btn = triggerRef.current;
    if (!btn || typeof window === "undefined") return;
    const rect = btn.getBoundingClientRect();
    const vh = window.innerHeight || 800;
    const vw = window.innerWidth || 375;
    const spaceBelow = vh - rect.bottom;
    const openUpward = spaceBelow < 240 && rect.top > spaceBelow;
    const minWidth = Math.min(Math.max(rect.width, 210), vw - 24);
    const left =
      align === "right"
        ? Math.max(12, Math.min(rect.right - minWidth, vw - minWidth - 12))
        : Math.max(12, Math.min(rect.left, vw - minWidth - 12));

    setCoords({
      top: openUpward ? rect.top - 6 : rect.bottom + 6,
      left,
      width: minWidth,
      openUpward,
    });
  }, [align]);

  const openMenu = useCallback(() => {
    if (disabled) return;
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    setQuery("");
    const currentIdx = Math.max(
      0,
      options.findIndex((o) => o.value === value),
    );
    setActiveIndex(currentIdx);
    updateCoords();
    setMounted(true);
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        setVisible(true);
        if (showSearch) {
          searchInputRef.current?.focus({ preventScroll: true });
        }
      });
    });
  }, [disabled, options, showSearch, updateCoords, value]);

  const closeMenu = useCallback((restoreFocus = false) => {
    setVisible(false);
    if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    closeTimerRef.current = setTimeout(() => {
      setMounted(false);
      if (restoreFocus) {
        triggerRef.current?.focus({ preventScroll: true });
      }
    }, 185);
  }, []);

  const toggleMenu = useCallback(() => {
    if (mounted && visible) closeMenu();
    else openMenu();
  }, [closeMenu, mounted, openMenu, visible]);

  useEffect(() => {
    return () => {
      if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    };
  }, []);

  // Keep menu anchored on scroll / resize while open
  useEffect(() => {
    if (!mounted) return;
    const onReposition = () => updateCoords();
    window.addEventListener("scroll", onReposition, true);
    window.addEventListener("resize", onReposition);
    return () => {
      window.removeEventListener("scroll", onReposition, true);
      window.removeEventListener("resize", onReposition);
    };
  }, [mounted, updateCoords]);

  // Outside click & Escape handling
  useEffect(() => {
    if (!mounted) return;
    const onMouseDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        triggerRef.current?.contains(target) ||
        menuRef.current?.contains(target)
      ) {
        return;
      }
      closeMenu(false);
    };
    document.addEventListener("mousedown", onMouseDown);
    return () => document.removeEventListener("mousedown", onMouseDown);
  }, [closeMenu, mounted]);

  // Update gliding highlight pill geometry directly on DOM (zero cascading renders)
  useLayoutEffect(() => {
    const pill = glidePillRef.current;
    if (!pill) return;
    if (!mounted || filteredOptions.length === 0) {
      pill.style.opacity = "0";
      return;
    }
    const safeIdx = Math.min(activeIndex, filteredOptions.length - 1);
    const el = optionRefs.current[safeIdx];
    if (!el) {
      pill.style.opacity = "0";
      return;
    }
    pill.style.opacity = "1";
    pill.style.transform = `translate3d(0, ${el.offsetTop}px, 0)`;
    pill.style.height = `${el.offsetHeight}px`;
  }, [activeIndex, filteredOptions, mounted, visible]);

  const commitSelection = useCallback(
    (opt: SelectOption) => {
      if (opt.disabled) return;
      onChange(opt.value);
      closeMenu(true);
    },
    [closeMenu, onChange],
  );

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (disabled) return;

    if (!mounted || !visible) {
      if (
        e.key === "ArrowDown" ||
        e.key === "ArrowUp" ||
        e.key === "Enter" ||
        e.key === " "
      ) {
        e.preventDefault();
        openMenu();
      }
      return;
    }

    if (e.key === "Escape") {
      e.preventDefault();
      closeMenu(true);
      return;
    }

    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (filteredOptions.length === 0) return;
      const next = (activeIndex + 1) % filteredOptions.length;
      setActiveIndex(next);
      optionRefs.current[next]?.scrollIntoView({ block: "nearest" });
      return;
    }

    if (e.key === "ArrowUp") {
      e.preventDefault();
      if (filteredOptions.length === 0) return;
      const prev =
        (activeIndex - 1 + filteredOptions.length) % filteredOptions.length;
      setActiveIndex(prev);
      optionRefs.current[prev]?.scrollIntoView({ block: "nearest" });
      return;
    }

    if (e.key === "Home") {
      e.preventDefault();
      setActiveIndex(0);
      optionRefs.current[0]?.scrollIntoView({ block: "nearest" });
      return;
    }

    if (e.key === "End") {
      e.preventDefault();
      const last = Math.max(0, filteredOptions.length - 1);
      setActiveIndex(last);
      optionRefs.current[last]?.scrollIntoView({ block: "nearest" });
      return;
    }

    if (e.key === "Enter") {
      e.preventDefault();
      const picked = filteredOptions[activeIndex];
      if (picked) commitSelection(picked);
    }
  };

  const hasActiveFilterValue = Boolean(value);

  const triggerTone =
    variant === "dark"
      ? "border-white/15 bg-[#163B19] text-white hover:bg-[#1C4720] focus-visible:ring-[#A9C78B]"
      : variant === "subtle"
        ? "border-[#ddead1] bg-[#F8FAF6] text-[#0F2E12] hover:border-[#95bb72] hover:bg-white focus-visible:ring-[#A9C78B]/60"
        : hasActiveFilterValue
          ? "border-[#87ab69] bg-white font-semibold text-[#0F2E12] hover:border-[#3F7A2E] focus-visible:ring-[#A9C78B]/60"
          : "border-[#c7ddb5] bg-white font-medium text-[#2F3E2B] hover:border-[#87ab69] focus-visible:ring-[#A9C78B]/60";

  const sizeClass =
    size === "sm"
      ? "min-h-9 rounded-xl px-3 py-1.5 text-xs"
      : "min-h-11 rounded-xl px-3.5 py-2 text-sm";

  const popover =
    mounted && coords && overlayRoot
      ? createPortal(
          <div
            ref={menuRef}
            onKeyDown={handleKeyDown}
            style={{
              position: "fixed",
              top: coords.openUpward ? undefined : `${coords.top}px`,
              bottom: coords.openUpward
                ? `${window.innerHeight - coords.top}px`
                : undefined,
              left: `${coords.left}px`,
              width: `${coords.width}px`,
            }}
            data-variant={variant}
            className={`pq-animated-select-popover z-[10070] rounded-2xl border p-1.5 shadow-overlay transition-all duration-200 ease-[var(--pq-ease-out)] ${
              variant === "dark"
                ? "border-white/12 bg-[#162C19] text-[#E6F5DE]"
                : "border-[#c7ddb5] bg-white text-[#0F2E12]"
            } ${
              coords.openUpward ? "origin-bottom" : "origin-top"
            } ${
              visible
                ? "translate-y-0 scale-100 opacity-100"
                : coords.openUpward
                  ? "translate-y-1.5 scale-[0.96] opacity-0"
                  : "-translate-y-1.5 scale-[0.96] opacity-0"
            }`}
          >
            {showSearch && (
              <div
                className={`relative mb-1.5 border-b pb-1.5 ${
                  variant === "dark" ? "border-white/10" : "border-[#EEF3E9]"
                }`}
              >
                <Search
                  className={`pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 ${
                    variant === "dark"
                      ? "text-[#9FB88C]"
                      : "text-[#606F49]"
                  }`}
                  strokeWidth={2}
                  aria-hidden="true"
                />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setActiveIndex(0);
                  }}
                  placeholder="Filter options..."
                  aria-label="Filter dropdown options"
                  className={`pq-animated-select-search h-8 w-full rounded-lg pl-8 pr-2.5 text-xs focus:outline-none focus:ring-1 focus:ring-[#6CC25E] ${
                    variant === "dark"
                      ? "bg-[#1F3A23] text-white placeholder:text-[#9FB88C]"
                      : "bg-[#F4F7F1] text-[#0F2E12] placeholder:text-[#606F49]"
                  }`}
                />
              </div>
            )}

            <div
              ref={listRef}
              id={listboxId}
              role="listbox"
              aria-label={ariaLabel ?? placeholder}
              className="pq-scroll-y relative max-h-64 overflow-y-auto py-0.5"
            >
              {/* Gliding highlight pill (GlideSelect signature interaction) */}
              <span
                ref={glidePillRef}
                aria-hidden="true"
                style={{ opacity: 0, height: 0 }}
                className="pq-animated-select-hover-pill pointer-events-none absolute inset-x-0.5 top-0 rounded-xl transition-[transform,height,opacity] duration-200 ease-[var(--pq-ease-out)]"
              />

              {filteredOptions.length === 0 ? (
                <p className={`px-3 py-4 text-center text-xs ${
                  variant === "dark"
                    ? "text-[#9FB88C]"
                    : "text-[#606F49]"
                }`}>
                  No matching options
                </p>
              ) : (
                filteredOptions.map((opt, idx) => {
                  const isSelected = opt.value === value;
                  return (
                    <button
                      key={`${opt.value || "__empty"}-${idx}`}
                      ref={(el) => {
                        optionRefs.current[idx] = el;
                      }}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      disabled={opt.disabled}
                      onMouseEnter={() => setActiveIndex(idx)}
                      onClick={() => commitSelection(opt)}
                      style={{
                        transitionDelay: visible
                          ? `${Math.min(idx * 16, 120)}ms`
                          : "0ms",
                      }}
                      className={`pq-animated-select-option relative z-10 flex min-h-9.5 w-full items-center justify-between gap-2.5 rounded-xl px-3 py-2 text-left text-xs transition-all duration-180 sm:text-sm ${
                        visible
                          ? "translate-y-0 opacity-100"
                          : "translate-y-1 opacity-0"
                      } ${
                        opt.disabled
                          ? "cursor-not-allowed opacity-45"
                          : "cursor-pointer"
                      } ${
                        isSelected
                          ? variant === "dark"
                            ? "font-semibold text-white"
                            : "font-semibold text-[#0F2E12]"
                          : variant === "dark"
                            ? "font-medium text-[#D2E4C2]"
                            : "font-medium text-[#2F3E2B]"
                      }`}
                    >
                      <span className="flex min-w-0 flex-1 items-start gap-2.5">
                        {opt.colorDot && (
                          <span
                            aria-hidden="true"
                            className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full border border-black/15 shadow-sm"
                            style={{ backgroundColor: opt.colorDot }}
                          />
                        )}
                        <span className="min-w-0 flex-1 break-words leading-snug">
                          <span className="block">{opt.label}</span>
                          {opt.sublabel && (
                            <span
                              className={`mt-0.5 block text-[11px] font-normal ${
                                variant === "dark"
                                  ? "text-[#9FB88C]"
                                  : "text-[#606F49]"
                              }`}
                            >
                              {opt.sublabel}
                            </span>
                          )}
                        </span>
                      </span>
                      <span
                        className={`pq-animated-select-selected-indicator flex h-4 w-4 shrink-0 items-center justify-center rounded-full transition-all duration-200 ${
                          isSelected
                            ? "scale-100 opacity-100"
                            : "scale-75 opacity-0"
                        }`}
                      >
                        <Check
                          className="h-2.5 w-2.5"
                          strokeWidth={2.6}
                          aria-hidden="true"
                        />
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </div>,
          overlayRoot,
        )
      : null;

  return (
    <div className={`relative min-w-0 ${className}`}>
      {name && <input type="hidden" name={name} value={value} />}
      <button
        ref={triggerRef}
        id={triggerId}
        type="button"
        data-variant={variant}
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={visible}
        aria-controls={visible ? listboxId : undefined}
        aria-label={ariaLabel}
        onClick={toggleMenu}
        onKeyDown={handleKeyDown}
        className={`pq-animated-select-trigger flex w-full items-center justify-between gap-2 border text-left transition-all duration-200 ease-[var(--pq-ease-out)] active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 disabled:cursor-not-allowed disabled:opacity-55 cursor-pointer ${sizeClass} ${triggerTone} ${
          visible ? "border-[#245A1F] ring-2 ring-[#A9C78B]/45" : ""
        }`}
      >
        <span
          title={truncateLabel ? selectedOption?.label : undefined}
          className={`min-w-0 flex-1 leading-snug ${truncateLabel ? "truncate" : "break-words"}`}
        >
          {selectedOption ? selectedOption.label : placeholder}
        </span>
        <ChevronDown
          aria-hidden="true"
          strokeWidth={2}
          className={`h-4 w-4 shrink-0 transition-transform duration-250 ease-[var(--pq-ease-out)] ${
            variant === "dark" ? "text-[#B5C99A]" : "text-[#606F49]"
          } ${visible ? "rotate-180 text-[#245A1F]" : ""}`}
        />
      </button>

      {popover}
    </div>
  );
}
