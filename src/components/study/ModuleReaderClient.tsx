"use client";

import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  AlertCircle,
  BookMarked,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Download,
  FileText,
  Layers,
  LayoutGrid,
  Link2,
  List,
  Loader2,
  Maximize2,
  Minimize2,
  Tag,
  X,
} from "lucide-react";
import { useTheme } from "@/components/layout/ThemeProvider";
import { useFullscreenSurface } from "@/hooks/useFullscreenSurface";
import { useOverlayRoot } from "@/hooks/useOverlayRoot";
import { ReadingTracker } from "@/components/module/ReadingTracker";
import { useIsGuest } from "@/components/guest/GuestMode";
import { useGuestReading } from "@/components/guest/GuestProgressViews";
import { RichText } from "@/components/module/RichText";
import { FullscreenSectionNavigation } from "@/components/study/FullscreenSectionNavigation";
import { AnimatedSelect } from "@/components/ui/AnimatedSelect";
import {
  AnimatedContentSwap,
  BlurText,
  CountUp,
  GlidingTabs,
} from "@/components/ui/MotionPrimitives";
import { notifyWorking } from "@/components/ui/NavigationFeedback";
import type { DocNode } from "@/lib/content/schema";
import type {
  EnrichedReaderModule,
  ReaderKeyTerm,
  ReaderPeerModule,
} from "@/lib/data/study";
import { getPreferredScrollBehavior } from "@/lib/scroll-behavior";
import {
  getPreviewModuleMutations,
  getPreviewUploadedModules,
  isPreviewModuleHiddenFromStudents,
  MODULES_MUTATED_EVENT,
} from "@/lib/preview-store";
import {
  getUploadedOriginalFormatRecord,
  loadUploadedOriginalFormatRecordAsync,
  type UploadedOriginalFormat,
} from "@/lib/content/original-format";

function formatOrdinalYear(year: number) {
  if (year === 1) return "1st year";
  if (year === 2) return "2nd year";
  if (year === 3) return "3rd year";
  if (year === 4) return "4th year";
  return `Year ${year}`;
}

function capitalize(val: string) {
  return val.charAt(0).toUpperCase() + val.slice(1);
}

function hasFooterBlocks(footer: unknown): boolean {
  const d = footer as DocNode | null;
  return Boolean(
    d && d.type === "doc" && Array.isArray(d.content) && d.content.length > 0,
  );
}

const noopSub = () => () => {};
const FULLSCREEN_TOC_WIDE_QUERY = "(min-width: 640px)";

function subscribeToFullscreenTocBreakpoint(onChange: () => void) {
  const media = window.matchMedia(FULLSCREEN_TOC_WIDE_QUERY);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

function getFullscreenTocBreakpoint() {
  return window.matchMedia(FULLSCREEN_TOC_WIDE_QUERY).matches;
}

function useHydrated() {
  return useSyncExternalStore(
    noopSub,
    () => true,
    () => false,
  );
}

export function ModuleReaderClient({
  module: serverModule,
  peerModules = [],
  requestedSlug,
  initialSectionId,
  initialViewMode = "full",
  initialFormatMode = "web",
  isPreviewMode,
  adminPreviewBackHref,
}: {
  module: EnrichedReaderModule;
  peerModules?: ReaderPeerModule[];
  requestedSlug?: string;
  initialSectionId?: string;
  initialViewMode?: "full" | "cards";
  initialFormatMode?: "web" | "original";
  isPreviewMode: boolean;
  adminPreviewBackHref?: string;
}) {
  const hydrated = useHydrated();
  // Fullscreen reader: the key-term modal must render inside the fullscreen surface.
  const overlayRoot = useOverlayRoot();
  const isGuest = useIsGuest();
  const guestReading = useGuestReading();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { dark: darkReader } = useTheme();
  const [mutationTick, setMutationTick] = useState(0);
  const formatMode: "web" | "original" = searchParams
    ? searchParams.get("format") === "original"
      ? "original"
      : "web"
    : initialFormatMode;
  const [loadedOriginalState, setLoadedOriginalState] = useState<{
    key: string;
    format: UploadedOriginalFormat | null;
  } | null>(null);
  const [frameState, setFrameState] = useState<{
    mode: "web" | "original";
    src: string | undefined;
    srcDoc: string | undefined;
    loaded: boolean;
    error: boolean;
  } | null>(null);
  const readerSurfaceRef = useRef<HTMLDivElement | null>(null);
  const readerContentScrollRef = useRef<HTMLDivElement | null>(null);
  const {
    isFullscreen,
    isFallbackFullscreen,
    toggleFullscreen: toggleReaderFullscreen,
  } = useFullscreenSurface(readerSurfaceRef);

  // Section jumps must stop below the site header and sticky "Reading Progress"
  // bar, whose height can change with screen size and wrapping.
  const readerStickyBarRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const surface = readerSurfaceRef.current;
    const bar = readerStickyBarRef.current;
    if (!surface) return;
    const update = () => {
      const fullscreen = Boolean(document.fullscreenElement) || isFullscreen;
      const headerH = fullscreen
        ? 0
        : parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--pq-header-h")) || 56;
      const barH = bar?.offsetHeight ?? 0;
      surface.style.setProperty(
        "--pq-reader-anchor-offset",
        `${Math.round(headerH + barH + 16)}px`,
      );
    };
    update();
    const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(update) : null;
    if (bar) observer?.observe(bar);
    window.addEventListener("resize", update);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", update);
    };
  }, [isFullscreen]);

  useEffect(() => {
    const onMutated = () => setMutationTick((t) => t + 1);
    window.addEventListener(MODULES_MUTATED_EVENT, onMutated);
    window.addEventListener("storage", onMutated);
    return () => {
      window.removeEventListener(MODULES_MUTATED_EVENT, onMutated);
      window.removeEventListener("storage", onMutated);
    };
  }, []);

  // Hydrate custom module in preview mode if requestedSlug matches localStorage
  const customUploadedList = useMemo(() => {
    void mutationTick;
    return isPreviewMode && hydrated ? getPreviewUploadedModules() : [];
  }, [hydrated, isPreviewMode, mutationTick]);

  const matchedUploadedEntry = useMemo(() => {
    if (!hydrated) return null;
    const slugToCheck = requestedSlug ?? serverModule.slug;
    return (
      customUploadedList.find(
        (u) => u.slug === slugToCheck || u.id === serverModule.id,
      ) ?? null
    );
  }, [customUploadedList, hydrated, requestedSlug, serverModule.id, serverModule.slug]);

  const previewOriginalKey = matchedUploadedEntry
    ? `${matchedUploadedEntry.id}::${matchedUploadedEntry.slug}`
    : "";
  const cachedOriginalFormat = useMemo(() => {
    if (!matchedUploadedEntry) return null;
    return (
      matchedUploadedEntry.originalFormat ??
      getUploadedOriginalFormatRecord(matchedUploadedEntry.id) ??
      getUploadedOriginalFormatRecord(matchedUploadedEntry.slug)
    );
  }, [matchedUploadedEntry]);
  const loadedOriginalFormat =
    loadedOriginalState?.key === previewOriginalKey
      ? loadedOriginalState.format
      : null;
  const originalRecordLoading = Boolean(
    isPreviewMode &&
      (!hydrated ||
        (matchedUploadedEntry && loadedOriginalState?.key !== previewOriginalKey)),
  );

  useEffect(() => {
    if (!isPreviewMode || !matchedUploadedEntry || !previewOriginalKey) return;

    let cancelled = false;
    void loadUploadedOriginalFormatRecordAsync(matchedUploadedEntry.id)
      .then((format) => {
        if (!cancelled) {
          setLoadedOriginalState({
            key: previewOriginalKey,
            format: format ?? cachedOriginalFormat,
          });
        }
      })
      .catch(() => {
        if (!cancelled) {
          setLoadedOriginalState({
            key: previewOriginalKey,
            format: cachedOriginalFormat,
          });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [
    cachedOriginalFormat,
    isPreviewMode,
    matchedUploadedEntry,
    previewOriginalKey,
  ]);

  const isDeletedOrHiddenInPreview = useMemo(() => {
    void mutationTick;
    if (!isPreviewMode || !hydrated || adminPreviewBackHref) return false;
    const targetId = matchedUploadedEntry?.id ?? serverModule.id;
    return isPreviewModuleHiddenFromStudents(targetId);
  }, [
    adminPreviewBackHref,
    hydrated,
    isPreviewMode,
    matchedUploadedEntry?.id,
    mutationTick,
    serverModule.id,
  ]);

  const effectiveModule = useMemo<EnrichedReaderModule>(() => {
    void mutationTick;
    const originalKind = matchedUploadedEntry?.originalFormat?.kind;
    const base: EnrichedReaderModule =
      !isPreviewMode || !hydrated || !matchedUploadedEntry
        ? serverModule
        : {
            id: matchedUploadedEntry.id,
            slug: matchedUploadedEntry.slug,
            title: matchedUploadedEntry.title,
            subtitle: matchedUploadedEntry.subtitle,
            subject_id: "sub-uploaded",
            difficulty: matchedUploadedEntry.difficulty,
            year_levels: matchedUploadedEntry.year_levels,
            exam_periods: matchedUploadedEntry.exam_periods,
            cover_path: null,
            original_format_kind:
              originalKind === "docx" || originalKind === "pdf" || originalKind === "pptx"
                ? originalKind
                : null,
            original_file_path: null,
            original_file_name: matchedUploadedEntry.originalFormat?.fileName ?? null,
            original_file_mime_type: null,
            original_file_size: null,
            original_projection_path: null,
            originalFormat: loadedOriginalFormat ?? matchedUploadedEntry.originalFormat ?? null,
            footer: null,
            status: matchedUploadedEntry.status,
            question_mix: "auto_and_manual",
            published_at: matchedUploadedEntry.created_at,
            deleted_at: null,
            editing_by: null,
            editing_heartbeat_at: null,
            created_at: matchedUploadedEntry.created_at,
            updated_at: matchedUploadedEntry.created_at,
            subject: {
              id: "sub-uploaded",
              name: matchedUploadedEntry.subjectName,
              category: {
                id: "cat-uploaded",
                name: matchedUploadedEntry.categoryName,
              },
            },
            authors: matchedUploadedEntry.authors.map((name, position) => ({
              name,
              position,
            })),
            tags: matchedUploadedEntry.tags.map((name, idx) => ({
              id: `up-tag-${idx}`,
              name,
              slug: name.toLowerCase().replace(/\s+/g, "-"),
            })),
            sections: matchedUploadedEntry.sections,
            termNormalized: matchedUploadedEntry.terms.map((t) => t.normalized),
            progress: { percent: 0, last_section_id: null },
            keyTerms: matchedUploadedEntry.terms,
          };

    if (!isPreviewMode || !hydrated) {
      // Guests: their reading progress lives on this device.
      const guestProgress = isGuest && hydrated ? guestReading[base.id] : undefined;
      return guestProgress
        ? {
            ...base,
            progress: {
              percent: Math.max(guestProgress.percent, base.progress?.percent ?? 0),
              last_section_id: guestProgress.last_section_id,
            },
          }
        : base;
    }
    const mut = getPreviewModuleMutations();
    const edit = mut.editsById[base.id];
    if (!edit) return base;
    return {
      ...base,
      ...(edit.title ? { title: edit.title } : {}),
      ...(edit.subtitle !== undefined ? { subtitle: edit.subtitle } : {}),
      ...(edit.sections ? { sections: edit.sections } : {}),
    };
  }, [
    guestReading,
    hydrated,
    isGuest,
    isPreviewMode,
    loadedOriginalFormat,
    matchedUploadedEntry,
    mutationTick,
    serverModule,
  ]);

  const effectivePeerModules = useMemo<ReaderPeerModule[]>(() => {
    void mutationTick;
    if (!isPreviewMode || !hydrated) return peerModules;
    const mut = getPreviewModuleMutations();
    const extra: ReaderPeerModule[] = customUploadedList
      .filter((u) => u.status === "published")
      .map((u) => ({
        id: u.id,
        slug: u.slug,
        title: u.title,
        subjectName: u.subjectName,
      }));
    const existingSlugs = new Set(extra.map((e) => e.slug));
    const merged = [
      ...extra,
      ...peerModules.filter((p) => !existingSlugs.has(p.slug)),
    ];
    return merged
      .filter((p) => !isPreviewModuleHiddenFromStudents(p.id))
      .map((p) => {
        const edit = mut.editsById[p.id];
        return edit?.title ? { ...p, title: edit.title } : p;
      });
  }, [customUploadedList, hydrated, isPreviewMode, mutationTick, peerModules]);

  const sections = effectiveModule.sections;
  const sectionIds = useMemo(() => sections.map((s) => s.id), [sections]);

  const initialIndex = useMemo(() => {
    const targetId = initialSectionId ?? effectiveModule.progress?.last_section_id;
    if (!targetId) return 0;
    const found = sections.findIndex((s) => s.id === targetId);
    return found >= 0 ? found : 0;
  }, [effectiveModule.progress?.last_section_id, initialSectionId, sections]);

  const [viewMode, setViewMode] = useState<"full" | "cards">(initialViewMode);
  const fullscreenAlignmentStateRef = useRef({
    isFullscreen: false,
    viewMode: initialViewMode,
  });
  const [microNotice, setMicroNotice] = useState<string | null>(null);
  const [activeIndex, setActiveIndex] = useState<number>(initialIndex);
  const [jumpingTocIdx, setJumpingTocIdx] = useState<number | null>(null);
  const [swapDirection, setSwapDirection] = useState<"forward" | "backward">(
    "forward",
  );
  const [maxReachedIndex, setMaxReachedIndex] = useState<number>(initialIndex);
  const [selectedTerm, setSelectedTerm] = useState<ReaderKeyTerm | null>(null);
  const [termModalMounted, setTermModalMounted] = useState(false);
  const [termModalVisible, setTermModalVisible] = useState(false);
  const termModalCloseTimerRef = useRef<number | null>(null);
  const [showGlossary, setShowGlossary] = useState(false);
  const [mobileTocExpanded, setMobileTocExpanded] = useState(false);
  const wideViewport = useSyncExternalStore(
    subscribeToFullscreenTocBreakpoint,
    getFullscreenTocBreakpoint,
    () => false,
  );
  const [fullscreenTocPreference, setFullscreenTocPreference] = useState<boolean | null>(null);
  const fullscreenTocExpanded = fullscreenTocPreference ?? wideViewport;

  // Left-side TOC gliding active + hover state
  const [tocEntered, setTocEntered] = useState(false);
  // The staggered entrance delays only apply while it plays; afterwards colors and
  // hover respond immediately (a lingering per-item delay made lower items recolor late).
  const [tocStaggerDone, setTocStaggerDone] = useState(false);
  const [tocHoverIdx, setTocHoverIdx] = useState<number | null>(null);
  const tocActivePillRef = useRef<HTMLSpanElement | null>(null);
  const tocGlidePillRef = useRef<HTMLSpanElement | null>(null);
  const tocItemRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const tocEnterTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const tocLeaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scrollClickLockRef = useRef<number>(0);
  /** Section the reader just jumped to; the scroll spy keeps it until the jump settles. */
  const jumpTargetIdxRef = useRef<number | null>(null);

  useEffect(() => {
    const raf = requestAnimationFrame(() => setTocEntered(true));
    const staggerTimer = window.setTimeout(() => setTocStaggerDone(true), 1200);
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(staggerTimer);
      if (tocEnterTimerRef.current) clearTimeout(tocEnterTimerRef.current);
      if (tocLeaveTimerRef.current) clearTimeout(tocLeaveTimerRef.current);
    };
  }, []);

  const tocTargetIdx = tocHoverIdx !== null ? tocHoverIdx : activeIndex;

  // Each button sits in a `position: relative` <li>, so its own offsetTop is
  // always 0; the pill (absolute in the <ol>) needs the <li>'s offset.
  const tocItemOffset = (el: HTMLElement) =>
    (el.offsetParent instanceof HTMLLIElement ? el.offsetParent.offsetTop : 0) + el.offsetTop;

  // Gliding light-green active section pill
  useLayoutEffect(() => {
    const pill = tocActivePillRef.current;
    if (!pill) return;
    const el = tocItemRefs.current[activeIndex];
    if (!el) {
      pill.style.opacity = "0";
      return;
    }
    pill.style.opacity = "1";
    pill.style.transform = `translate3d(0, ${tocItemOffset(el)}px, 0)`;
    pill.style.height = `${el.offsetHeight}px`;
  }, [activeIndex, tocEntered, sections.length]);

  useLayoutEffect(() => {
    const pill = tocGlidePillRef.current;
    if (!pill) return;
    if (tocHoverIdx === null || tocHoverIdx === activeIndex) {
      pill.style.opacity = "0";
      return;
    }
    const el = tocItemRefs.current[tocHoverIdx];
    if (!el) {
      pill.style.opacity = "0";
      return;
    }
    pill.style.opacity = "1";
    pill.style.transform = `translate3d(0, ${tocItemOffset(el)}px, 0)`;
    pill.style.height = `${el.offsetHeight}px`;
  }, [tocHoverIdx, activeIndex, tocEntered, sections.length]);

  const handleTocEnter = (idx: number) => {
    if (tocLeaveTimerRef.current) {
      clearTimeout(tocLeaveTimerRef.current);
      tocLeaveTimerRef.current = null;
    }
    if (tocEnterTimerRef.current) clearTimeout(tocEnterTimerRef.current);
    tocEnterTimerRef.current = setTimeout(() => {
      setTocHoverIdx(idx);
    }, 35);
  };

  const handleTocLeave = () => {
    if (tocEnterTimerRef.current) {
      clearTimeout(tocEnterTimerRef.current);
      tocEnterTimerRef.current = null;
    }
    if (tocLeaveTimerRef.current) clearTimeout(tocLeaveTimerRef.current);
    tocLeaveTimerRef.current = setTimeout(() => {
      setTocHoverIdx(null);
    }, 135);
  };

  const termSet = useMemo(
    () => new Set(effectiveModule.termNormalized),
    [effectiveModule.termNormalized],
  );

  const termsByNormalized = useMemo(() => {
    const map = new Map<string, ReaderKeyTerm>();
    for (const t of effectiveModule.keyTerms) {
      if (!map.has(t.normalized)) map.set(t.normalized, t);
    }
    return map;
  }, [effectiveModule.keyTerms]);

  const activeSectionId = sections[activeIndex]?.id;
  const originalFormat = effectiveModule.originalFormat ?? null;
  const originalKind =
    originalFormat?.kind ?? effectiveModule.original_format_kind ?? null;
  const originalFrameSrcDoc = originalFormat?.srcDoc ?? undefined;
  const originalFrameSrc =
    originalFormat?.pdfDataUrl ??
    (originalKind === "pdf"
      ? effectiveModule.originalFileUrl
      : effectiveModule.originalProjectionUrl) ??
    undefined;
  const originalFileName =
    originalFormat?.fileName ?? effectiveModule.original_file_name ?? "Original source document";
  const hasOriginalFormat = Boolean(originalFrameSrcDoc || originalFrameSrc);
  const displayFormatMode: "web" | "original" =
    formatMode === "original" && (hasOriginalFormat || originalRecordLoading)
      ? "original"
      : "web";
  const frameStateIsCurrent = Boolean(
    frameState &&
      frameState.mode === displayFormatMode &&
      frameState.src === originalFrameSrc &&
      frameState.srcDoc === originalFrameSrcDoc,
  );
  const frameLoaded = Boolean(frameStateIsCurrent && frameState?.loaded);
  const frameError = Boolean(frameStateIsCurrent && frameState?.error);

  useEffect(() => {
    if (formatMode !== "original" || originalRecordLoading || hasOriginalFormat) return;
    const url = new URL(window.location.href);
    if (url.searchParams.get("format") !== "original") return;
    url.searchParams.delete("format");
    window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
  }, [formatMode, hasOriginalFormat, originalRecordLoading]);

  useEffect(() => {
    if (
      displayFormatMode !== "original" ||
      originalRecordLoading ||
      (!originalFrameSrc && !originalFrameSrcDoc) ||
      frameLoaded ||
      frameError
    ) {
      return;
    }
    const frameIdentity = {
      mode: displayFormatMode,
      src: originalFrameSrc,
      srcDoc: originalFrameSrcDoc,
    };
    const timeout = window.setTimeout(() => {
      setFrameState({ ...frameIdentity, loaded: true, error: true });
    }, 30_000);
    return () => window.clearTimeout(timeout);
  }, [
    displayFormatMode,
    frameError,
    frameLoaded,
    originalFrameSrc,
    originalFrameSrcDoc,
    originalRecordLoading,
  ]);

  const computedPercent = useMemo(() => {
    const saved = effectiveModule.progress?.percent ?? 0;
    if (sections.length === 0) return saved;
    const live = Math.round(((maxReachedIndex + 1) / sections.length) * 100);
    return Math.max(saved, Math.min(100, live));
  }, [effectiveModule.progress?.percent, maxReachedIndex, sections.length]);

  useEffect(() => {
    if (!initialSectionId || viewMode !== "full") return;
    const el = document.getElementById(`section-${initialSectionId}`);
    if (el) {
      window.requestAnimationFrame(() => {
        el.scrollIntoView({ behavior: getPreferredScrollBehavior(), block: "start" });
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialSectionId]);

  useEffect(() => {
    if (viewMode !== "full" || sections.length === 0) {
      return;
    }

    const fullscreenScroller = isFullscreen ? readerContentScrollRef.current : null;
    let frame = 0;

    const updateActiveOnScroll = () => {
      if (Date.now() < scrollClickLockRef.current) return;

      const viewportTop = fullscreenScroller?.getBoundingClientRect().top ?? 0;
      const viewportHeight = fullscreenScroller?.clientHeight ?? window.innerHeight;
      const atBottom = fullscreenScroller
        ? fullscreenScroller.scrollHeight > fullscreenScroller.clientHeight + 48 &&
          fullscreenScroller.scrollTop + fullscreenScroller.clientHeight >=
            fullscreenScroller.scrollHeight - 48
        : window.innerHeight + window.scrollY >=
            document.documentElement.scrollHeight - 48 &&
          window.scrollY > 40;

      if (atBottom) {
        const lastIdx = sections.length - 1;
        setActiveIndex((prev) => prev === lastIdx ? prev : lastIdx);
        setMaxReachedIndex((prev) => prev >= lastIdx ? prev : lastIdx);
        return;
      }

      // A section is "current" once its heading passes below the pinned bars; never
      // above where a jump lands it, or a jump would highlight the previous section.
      const anchorOffset =
        parseFloat(readerSurfaceRef.current?.style.getPropertyValue("--pq-reader-anchor-offset") ?? "") || 0;
      const anchor =
        viewportTop +
        Math.max(Math.min(220, Math.round(viewportHeight * 0.28)), anchorOffset - viewportTop + 112);
      let current = 0;
      sections.forEach((sec, idx) => {
        const el = document.getElementById(`section-${sec.id}`);
        if (!el) return;
        if (el.getBoundingClientRect().top <= anchor) current = idx;
      });
      // Right after a jump, keep the chosen section while its heading is still on screen:
      // near the end of a module the page can't scroll far enough to lift it to the anchor.
      const jumpTarget = jumpTargetIdxRef.current;
      if (jumpTarget !== null) {
        const targetEl = sections[jumpTarget]
          ? document.getElementById(`section-${sections[jumpTarget].id}`)
          : null;
        const targetTop = targetEl?.getBoundingClientRect().top ?? Infinity;
        if (current < jumpTarget && targetTop < viewportTop + viewportHeight - 48) {
          current = jumpTarget;
        } else {
          jumpTargetIdxRef.current = null;
        }
      }
      setActiveIndex((prev) => prev === current ? prev : current);
      setMaxReachedIndex((prev) => prev >= current ? prev : current);
    };

    const scheduleActiveUpdate = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(() => {
        frame = 0;
        updateActiveOnScroll();
      });
    };

    if (!fullscreenScroller || fullscreenScroller.scrollTop > 1) {
      updateActiveOnScroll();
    }
    if (fullscreenScroller) {
      fullscreenScroller.addEventListener("scroll", scheduleActiveUpdate, { passive: true });
    } else {
      window.addEventListener("scroll", scheduleActiveUpdate, { passive: true });
    }
    window.addEventListener("resize", scheduleActiveUpdate, { passive: true });
    return () => {
      if (fullscreenScroller) {
        fullscreenScroller.removeEventListener("scroll", scheduleActiveUpdate);
      } else {
        window.removeEventListener("scroll", scheduleActiveUpdate);
      }
      window.removeEventListener("resize", scheduleActiveUpdate);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [isFullscreen, sections, viewMode]);

  // The fullscreen reader has its own scrollport. Carry the section the learner
  // was reading into that scrollport when it starts at the top of the new surface.
  useEffect(() => {
    const previousState = fullscreenAlignmentStateRef.current;
    const shouldAlignActiveSection =
      isFullscreen &&
      viewMode === "full" &&
      (!previousState.isFullscreen || previousState.viewMode !== "full");
    fullscreenAlignmentStateRef.current = { isFullscreen, viewMode };
    if (!shouldAlignActiveSection) return;

    const scroller = readerContentScrollRef.current;
    const section = sections[activeIndex];
    if (!scroller || !section || activeIndex === 0 || scroller.scrollTop > 1) return;
    const heading = document.getElementById(`section-${section.id}`);
    if (!heading) return;

    const frame = window.requestAnimationFrame(() => {
      if (scroller.scrollTop > 1) return;
      const headingTop =
        heading.getBoundingClientRect().top - scroller.getBoundingClientRect().top;
      scroller.scrollTop = Math.max(0, scroller.scrollTop + headingTop - 150);
    });
    return () => window.cancelAnimationFrame(frame);
  }, [activeIndex, isFullscreen, sections, viewMode]);

  // Toggle the key-terms drawer. Opening it always scrolls the drawer into view
  // (up or down, phone or desktop, page or fullscreen): on phones the toggle sits
  // above the reader, so the drawer would otherwise open off-screen.
  const glossaryRef = useRef<HTMLDivElement | null>(null);
  const glossaryScrollTimerRef = useRef<number | null>(null);
  const toggleGlossary = useCallback(() => {
    const opening = !showGlossary;
    setShowGlossary(opening);
    if (glossaryScrollTimerRef.current) window.clearTimeout(glossaryScrollTimerRef.current);
    if (!opening) return;

    const reveal = () => {
      const el = glossaryRef.current;
      if (!el) return;
      // scroll-margin-top (set on the drawer) keeps it clear of the sticky header and
      // the sticky "Reading Progress" bar;
      // scrollIntoView also scrolls the fullscreen surface when that is the scroller.
      el.scrollIntoView({ behavior: getPreferredScrollBehavior(), block: "start" });
    };
    // Wait a frame for the drawer to start opening, then correct once it has grown
    // (near the bottom of the page the first scroll can fall short).
    window.requestAnimationFrame(() => window.requestAnimationFrame(reveal));
    glossaryScrollTimerRef.current = window.setTimeout(() => {
      const el = glossaryRef.current;
      if (!el) return;
      // Same measured offset as section jumps: header (not in fullscreen) + sticky bar.
      const offset =
        parseFloat(readerSurfaceRef.current?.style.getPropertyValue("--pq-reader-anchor-offset") ?? "") || 144;
      const top = el.getBoundingClientRect().top;
      if (top < offset - 8 || top > offset + 48) reveal();
    }, 380);
  }, [showGlossary]);

  useEffect(
    () => () => {
      if (glossaryScrollTimerRef.current) window.clearTimeout(glossaryScrollTimerRef.current);
    },
    [],
  );

  const jumpToSection = useCallback(
    (index: number) => {
      // Hold the highlight on the chosen section for the whole (possibly long) smooth scroll.
      scrollClickLockRef.current = Date.now() + 1400;
      jumpTargetIdxRef.current = index;
      setJumpingTocIdx(index);
      window.setTimeout(() => {
        setJumpingTocIdx((curr) => (curr === index ? null : curr));
      }, 420);

      setSwapDirection(index >= activeIndex ? "forward" : "backward");
      setActiveIndex(index);
      setMaxReachedIndex((prev) => Math.max(prev, index));

      if (viewMode === "full") {
        const target = sections[index];
        if (!target) return;
        const el = document.getElementById(`section-${target.id}`);
        if (el) {
          el.scrollIntoView({ behavior: getPreferredScrollBehavior(), block: "start" });
        }
      }
    },
    [activeIndex, sections, viewMode],
  );

  // Keyboard navigation in Cards mode (ArrowLeft / ArrowRight)
  useEffect(() => {
    if (viewMode !== "cards" || sections.length <= 1) return;
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      if (e.key === "ArrowRight" && activeIndex < sections.length - 1) {
        jumpToSection(activeIndex + 1);
      } else if (e.key === "ArrowLeft" && activeIndex > 0) {
        jumpToSection(activeIndex - 1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [activeIndex, jumpToSection, sections.length, viewMode]);

  const closeTermModal = useCallback(() => {
    setTermModalVisible(false);
    if (termModalCloseTimerRef.current) {
      window.clearTimeout(termModalCloseTimerRef.current);
    }
    termModalCloseTimerRef.current = window.setTimeout(() => {
      setTermModalMounted(false);
      setSelectedTerm(null);
    }, 220);
  }, []);

  const openTermModal = useCallback((termObj: ReaderKeyTerm) => {
    if (termModalCloseTimerRef.current) {
      window.clearTimeout(termModalCloseTimerRef.current);
      termModalCloseTimerRef.current = null;
    }
    setSelectedTerm(termObj);
    setTermModalMounted(true);
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        setTermModalVisible(true);
      });
    });
  }, []);

  useEffect(() => {
    return () => {
      if (termModalCloseTimerRef.current) {
        window.clearTimeout(termModalCloseTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!termModalMounted) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        closeTermModal();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [closeTermModal, termModalMounted]);

  const handleTermSelect = useCallback(
    (normalized: string, rawText: string) => {
      const existing = termsByNormalized.get(normalized);

      // Extract surrounding sentence context from module sections if `sentence` isn't stored
      let fallbackSentence: string | null = existing?.sentence ?? null;
      let fallbackSectionId = existing?.section_id ?? activeSectionId ?? "";

      if (!fallbackSentence) {
        const collectPlain = (node: unknown): string => {
          if (!node || typeof node !== "object") return "";
          const rec = node as { text?: string; content?: unknown[] };
          if (typeof rec.text === "string") return rec.text;
          if (Array.isArray(rec.content)) {
            return rec.content.map(collectPlain).join(" ");
          }
          return "";
        };

        const needle = (existing?.term ?? rawText).trim().toLowerCase();
        for (const sec of sections) {
          const text = collectPlain(sec.content).replace(/\s+/g, " ").trim();
          if (!text) continue;
          const sentences = text.split(/(?<=[.!?])\s+/);
          const hit = sentences.find((s) => s.toLowerCase().includes(needle));
          if (hit) {
            fallbackSentence = hit.trim();
            if (!existing?.section_id) fallbackSectionId = sec.id;
            break;
          }
        }
      }

      const match: ReaderKeyTerm = existing
        ? {
            ...existing,
            section_id: fallbackSectionId,
            sentence: fallbackSentence,
          }
        : {
            id: normalized,
            section_id: fallbackSectionId,
            term: rawText,
            normalized,
            definition: null,
            sentence: fallbackSentence,
          };

      openTermModal(match);
    },
    [activeSectionId, openTermModal, sections, termsByNormalized],
  );

  const subjectBadge =
    effectiveModule.subject?.name ??
    effectiveModule.subject?.category?.name ??
    "Psychology Module";

  const currentCardSection = sections[activeIndex] ?? null;

  const termModalMeta = useMemo(() => {
    if (!selectedTerm) return null;
    const termSectionIdx = sections.findIndex(
      (s) => s.id === selectedTerm.section_id,
    );
    const termSection =
      termSectionIdx >= 0 ? sections[termSectionIdx] : null;
    const termListIdx = effectiveModule.keyTerms.findIndex(
      (k) => k.normalized === selectedTerm.normalized,
    );
    const prevTerm =
      termListIdx > 0 ? effectiveModule.keyTerms[termListIdx - 1] : null;
    const nextTerm =
      termListIdx >= 0 && termListIdx < effectiveModule.keyTerms.length - 1
        ? effectiveModule.keyTerms[termListIdx + 1]
        : null;
    return { termSectionIdx, termSection, prevTerm, nextTerm };
  }, [effectiveModule.keyTerms, sections, selectedTerm]);

  const viewTabs = useMemo(
    () => [
      {
        id: "full" as const,
        label: "Full Page",
        icon: <List className="h-4 w-4" strokeWidth={2} aria-hidden="true" />,
      },
      {
        id: "cards" as const,
        label: "Cards",
        icon: (
          <LayoutGrid className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
        ),
      },
    ],
    [],
  );

  const formatTabs = useMemo(
    () => [
      {
        id: "web" as const,
        label: "Web Format",
        icon: <BookMarked className="h-4 w-4" strokeWidth={2} aria-hidden="true" />,
      },
      {
        id: "original" as const,
        label: originalKind ? `Original · ${originalKind.toUpperCase()}` : "Original format",
        icon: <FileText className="h-4 w-4" strokeWidth={2} aria-hidden="true" />,
      },
    ],
    [originalKind],
  );

  const triggerMicroNotice = useCallback((msg: string) => {
    setMicroNotice(msg);
    window.setTimeout(() => {
      setMicroNotice((prev) => (prev === msg ? null : prev));
    }, 2200);
  }, []);

  const handleFormatModeChange = useCallback(
    (next: "web" | "original") => {
      if (next === "original" && !hasOriginalFormat && !originalRecordLoading) return;
      const url = new URL(window.location.href);
      if (next === "original") url.searchParams.set("format", "original");
      else url.searchParams.delete("format");
      window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
    },
    [hasOriginalFormat, originalRecordLoading],
  );

  const handleOriginalFrameLoad = useCallback(() => {
    const frameIdentity = {
      mode: displayFormatMode,
      src: originalFrameSrc,
      srcDoc: originalFrameSrcDoc,
    };
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        setFrameState({ ...frameIdentity, loaded: true, error: false });
      });
    });
  }, [displayFormatMode, originalFrameSrc, originalFrameSrcDoc]);

  const handleOriginalFrameError = useCallback(() => {
    setFrameState({
      mode: displayFormatMode,
      src: originalFrameSrc,
      srcDoc: originalFrameSrcDoc,
      loaded: true,
      error: true,
    });
  }, [displayFormatMode, originalFrameSrc, originalFrameSrcDoc]);

  const handleCopySectionLink = useCallback(() => {
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    if (activeSectionId) url.searchParams.set("s", activeSectionId);
    navigator.clipboard?.writeText(url.toString()).catch(() => {});
    triggerMicroNotice("Section link copied");
  }, [activeSectionId, triggerMicroNotice]);

  if (isDeletedOrHiddenInPreview) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <div className="rounded-3xl border border-[#ddead1] bg-white p-8 shadow-card">
          <h1 className="text-xl font-bold text-[#0F2E12]">
            Module Unavailable
          </h1>
          <p className="mt-2 text-sm text-[#606F49]">
            This module has been unpublished or removed from the Study Library.
          </p>
          <Link
            href="/study"
            className="mt-5 inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#245A1F] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#3F7A2E] cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
            <span>Back to Study Library</span>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`w-full max-w-full overflow-x-clip pb-10 transition-colors duration-250 sm:pb-16 ${
        darkReader ? "bg-[#0D1A0F]" : "bg-[#EEF3E9]/55"
      }`}
    >
      {sections.length > 0 && (
        <ReadingTracker
          moduleId={effectiveModule.id}
          sectionIds={sectionIds}
          currentSectionId={activeSectionId}
          disabled={isPreviewMode}
        />
      )}

      {/* DARK MOSS MODULE HERO HEADER */}
      <section data-pq-page-header className="relative overflow-hidden bg-[#0F2E12] px-4 pb-8 pt-4 text-white sm:px-6 sm:pb-12 sm:pt-6 lg:px-8">
        <div
          aria-hidden="true"
          data-sr-parallax="0.24" suppressHydrationWarning
          className="pq-page-header-glow pointer-events-none absolute -inset-y-10 inset-x-0"
          style={{
            backgroundImage:
              "radial-gradient(circle at 85% 22%, rgba(169,199,139,0.14) 0%, transparent 46%), linear-gradient(180deg, #0B240E 0%, #0F2E12 100%)",
          }}
        />

        <div
          data-sr="up" suppressHydrationWarning
          className="relative mx-auto max-w-6xl space-y-4"
        >
          {adminPreviewBackHref && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Link
                href={adminPreviewBackHref}
                title="Back to the Module Editor"
                className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[#3F7A2E] bg-[#163B19] px-3.5 py-2 text-xs font-semibold text-[#DCEBCA] transition-colors hover:bg-[#1E4D1B] sm:text-sm cursor-pointer"
              >
                <ArrowLeft className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                <span>Back to Editor</span>
              </Link>
              <span className="rounded-full border border-[#3F7A2E] px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#A9C78B]">
                Student Preview
              </span>
            </div>
          )}

          {/* Optional module switcher; keep the page title as the first header element. */}
          {!adminPreviewBackHref && effectivePeerModules.length > 1 && (
            <div className="flex justify-end">
              <div className="w-full sm:w-72">
                <AnimatedSelect
                  size="sm"
                  variant="dark"
                  align="right"
                  ariaLabel="Switch module"
                  value={effectiveModule.slug}
                  onChange={(nextSlug) => {
                    if (nextSlug && nextSlug !== effectiveModule.slug) {
                      notifyWorking("Switching module…");
                      const suffix = viewMode === "cards" ? "?view=cards" : "";
                      router.push(`/study/${nextSlug}${suffix}`);
                    }
                  }}
                  options={effectivePeerModules.map((pm) => ({
                    value: pm.slug,
                    label: pm.title,
                    sublabel: pm.subjectName ?? undefined,
                  }))}
                />
              </div>
            </div>
          )}

          {/* Rounded Elevated Dark Module Identity Card */}
          <div
            data-sr="up" suppressHydrationWarning
            className="rounded-3xl border border-white/12 bg-[#163B19] p-5 shadow-card sm:p-8"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center rounded-full bg-[#E6F0DF] px-3.5 py-1 text-xs font-semibold text-[#0F2E12]">
                  {subjectBadge}
                </span>
              </div>
            </div>

            <BlurText
              as="h1"
              text={effectiveModule.title}
              triggerKey={effectiveModule.id}
              className="mt-4 block text-2xl font-bold leading-tight text-white sm:text-3xl lg:text-4xl"
            />

            {effectiveModule.subtitle && (
              <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#CFE1B9] sm:text-base">
                {effectiveModule.subtitle}
              </p>
            )}

            {effectiveModule.authors.length > 0 && (
              <p className="mt-1.5 text-xs font-medium text-[#CFE1B9]">
                By {effectiveModule.authors.map((a) => a.name).join(", ")}
              </p>
            )}

            {/* Metadata & Tag Pills */}
            <div className="mt-5 flex flex-wrap gap-2">
              {effectiveModule.difficulty && (
                <span className="inline-flex items-center rounded-full bg-[#E6F0DF] px-3.5 py-1 text-xs font-semibold text-[#0F2E12]">
                  {capitalize(effectiveModule.difficulty)}
                </span>
              )}
              {effectiveModule.year_levels.map((yr) => (
                <span
                  key={yr}
                  className="inline-flex items-center rounded-full bg-[#E6F0DF] px-3.5 py-1 text-xs font-semibold text-[#0F2E12]"
                >
                  {formatOrdinalYear(yr)}
                </span>
              ))}
              {effectiveModule.tags.map((tag) => (
                <Link
                  key={tag.id}
                  href={`/study?tag=${encodeURIComponent(tag.slug)}`}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#E6F0DF] px-3.5 py-1 text-xs font-semibold text-[#0F2E12] transition-colors hover:bg-white cursor-pointer"
                >
                  <Tag
                    className="h-3.5 w-3.5 text-[#245A1F]"
                    strokeWidth={2}
                    aria-hidden="true"
                  />
                  <span>{tag.name}</span>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* READER WORKSPACE */}
      <div className="relative z-10 mx-auto mt-4 max-w-6xl px-4 sm:-mt-5 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-12 lg:gap-6">
          {/* "IN THIS MODULE" CARD — Left-Side Navigation with Gliding & Delayed Hover */}
          <aside
            data-sr="left" suppressHydrationWarning
            aria-label="Module sections"
            className={`pq-subtle-panel-scrollbar min-w-0 rounded-3xl border p-4 shadow-card transition-colors duration-250 max-sm:hidden sm:p-5 lg:sticky lg:top-22 lg:col-span-4 lg:max-h-[calc(100dvh-6.5rem)] lg:overflow-y-auto lg:overscroll-contain ${
              darkReader
                ? "border-white/10 bg-[#142517] text-[#E6F2DC]"
                : "border-[#ddead1] bg-white text-[#0F2E12]"
            }`}
          >
            <div className="flex items-center justify-between gap-2 px-1">
              <h2
                className={`text-sm font-bold ${
                  darkReader ? "text-[#F1F8EB]" : "text-[#0F2E12]"
                }`}
              >
                In This Module
              </h2>
              <span
                className={`text-[11px] font-semibold ${
                  darkReader ? "text-[#9FB88C]" : "text-[#606F49]"
                }`}
              >
                {sections.length}{" "}
                {sections.length === 1 ? "section" : "sections"}
              </span>
            </div>

            {/* Quick Key-Terms Count & Animated Toggle */}
            {effectiveModule.keyTerms.length > 0 && (
              <div
                className={`mt-3 border-b pb-3.5 ${
                  darkReader ? "border-white/10" : "border-[#EEF3E9]"
                }`}
              >
                <button
                  type="button"
                  onClick={toggleGlossary}
                  aria-expanded={showGlossary}
                  className={`flex min-h-10 w-full items-center justify-between rounded-xl border px-3.5 py-2 text-xs font-semibold transition-all cursor-pointer ${
                    showGlossary
                      ? "border-[#245A1F] bg-[#245A1F] text-white shadow-2xs"
                      : darkReader
                        ? "border-white/10 bg-[#1B311F] text-[#DCEBCA] hover:bg-[#223D27]"
                        : "border-[#ddead1] bg-[#F8FAF6] text-[#245A1F] hover:bg-[#EEF3E9]"
                  }`}
                >
                  <span className="inline-flex items-center gap-2">
                    <BookMarked
                      className="h-4 w-4"
                      strokeWidth={1.9}
                      aria-hidden="true"
                    />
                    <span>Key Terms in Module</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10.5px] font-bold ${
                        showGlossary
                          ? "bg-white/20 text-white"
                          : "bg-[#245A1F] text-white"
                      }`}
                    >
                      {effectiveModule.keyTerms.length}
                    </span>
                    <ChevronDown
                      className={`h-3.5 w-3.5 transition-transform duration-250 ease-[var(--pq-ease-out)] ${
                        showGlossary ? "rotate-180" : ""
                      }`}
                      strokeWidth={2}
                      aria-hidden="true"
                    />
                  </span>
                </button>
              </div>
            )}

            {sections.length === 0 ? (
              <p
                className={`mt-3 px-1 text-xs ${
                  darkReader ? "text-[#9FB88C]" : "text-[#606F49]"
                }`}
              >
                No sections published yet.
              </p>
            ) : (
              <ol
                onMouseLeave={handleTocLeave}
                className="relative mt-3 space-y-1"
              >
                {/* Light-green gliding active section pill */}
                <span
                  ref={tocActivePillRef}
                  aria-hidden="true"
                  style={{ opacity: 0, height: 0 }}
                  className="pq-nav-active-pill pointer-events-none absolute inset-x-0 top-0 rounded-xl bg-[#DCEBCA] shadow-2xs transition-[transform,height,opacity] duration-260 ease-[var(--pq-ease-out)]"
                />

                {/* Gliding hover highlight pill */}
                <span
                  ref={tocGlidePillRef}
                  aria-hidden="true"
                  style={{ opacity: 0, height: 0 }}
                  className={`pq-reader-toc-hover-pill pointer-events-none absolute inset-x-0 top-0 rounded-xl border transition-[transform,height,opacity] duration-220 ease-[var(--pq-ease-out)] ${
                    darkReader
                      ? "border-white/10 bg-[#1E3622]"
                      : "border-[#c7ddb5]/75 bg-[#EEF3E9]"
                  }`}
                />

                {sections.map((sec, idx) => {
                  const isActive = idx === activeIndex;
                  const isHovered = tocTargetIdx === idx && !isActive;
                  const isJumping = jumpingTocIdx === idx;
                  const num = String(idx + 1).padStart(2, "0");
                  return (
                    <li key={sec.id} className="relative z-10">
                      <button
                        ref={(el) => {
                          tocItemRefs.current[idx] = el;
                        }}
                        type="button"
                        onClick={() => jumpToSection(idx)}
                        title={sec.title ?? `Section ${idx + 1}`}
                        onMouseEnter={() => handleTocEnter(idx)}
                        onFocus={() => setTocHoverIdx(idx)}
                        onBlur={handleTocLeave}
                        aria-current={isActive ? "location" : undefined}
                        style={
                          // Order matches .pq-sidenav-item: color, transform, opacity. Color is
                          // never delayed, so it changes together with the gliding highlight.
                          tocEntered && !tocStaggerDone
                            ? { transitionDelay: `0ms, ${20 + idx * 24}ms, ${20 + idx * 24}ms` }
                            : undefined
                        }
                        className={`pq-reader-toc-item pq-sidenav-item group flex min-h-11 w-full items-center gap-2 rounded-xl px-3.5 py-2.5 text-left text-sm cursor-pointer ${
                          tocEntered
                            ? "translate-y-0 opacity-100"
                            : "translate-y-1.5 opacity-0"
                        } ${
                          isActive
                            ? "pq-nav-active-text pq-nav-active-accent-text font-semibold"
                            : isHovered
                              ? darkReader
                                ? "font-medium text-white"
                                : "font-medium text-[#0F2E12]"
                              : darkReader
                                ? "font-medium text-[#C5D8B5]"
                                : "font-medium text-[#4b6043]"
                        }`}
                      >
                        <span
                          className={`shrink-0 text-xs font-bold ${
                            isActive
                              ? "pq-nav-active-accent-text"
                              : darkReader
                                ? "text-[#8BD97C]"
                                : "text-[#3F7A2E]"
                          }`}
                        >
                          {num}
                        </span>
                        {/* Long section names: two lines here, the full title on hover and in the text. */}
                        <span className="line-clamp-2 min-w-0 flex-1 break-words leading-snug">
                          {sec.title ?? `Section ${idx + 1}`}
                        </span>
                        {isJumping ? (
                          <Loader2
                            className={`h-3.5 w-3.5 shrink-0 animate-spin ${
                              isActive
                                ? "pq-nav-active-icon pq-nav-active-accent-icon"
                                : "text-[#245A1F]"
                            }`}
                            strokeWidth={2.2}
                            aria-hidden="true"
                          />
                        ) : (
                          <ChevronRight
                            className={`h-3.5 w-3.5 shrink-0 transition-all duration-200 ${
                              isActive
                                ? "pq-nav-active-icon pq-nav-active-accent-icon opacity-100"
                                : isHovered
                                  ? "translate-x-0.5 text-[#6E9A47] opacity-100"
                                  : "text-[#728359] opacity-0 group-hover:opacity-70"
                            }`}
                            strokeWidth={1.9}
                            aria-hidden="true"
                          />
                        )}
                      </button>
                    </li>
                  );
                })}
              </ol>
            )}
          </aside>

          {/* MAIN READING SURFACE CARD */}
          <div
            ref={readerSurfaceRef}
            data-pq-reader-surface=""
            className={`pq-reader-surface min-w-0 rounded-3xl border p-5 shadow-card transition-colors duration-250 sm:p-8 lg:col-span-8 ${
              isFallbackFullscreen ? "pq-fullscreen-fallback" : ""
            } ${
              darkReader
                ? "border-white/10 bg-[#142517] text-[#E6F2DC]"
                : "border-[#ddead1] bg-white text-[#0F2E12]"
            }`}
          >
            <div
              className="pq-reader-fullscreen-layout"
              data-has-nav={displayFormatMode === "web" && sections.length > 0 ? "true" : "false"}
            >
              {displayFormatMode === "web" && sections.length > 0 && (
                <FullscreenSectionNavigation
                  sections={sections}
                  activeIndex={activeIndex}
                  expanded={fullscreenTocExpanded}
                  darkSurface={darkReader}
                  onToggle={() => setFullscreenTocPreference(!fullscreenTocExpanded)}
                  onJump={jumpToSection}
                />
              )}
              <div ref={readerContentScrollRef} className="pq-reader-fullscreen-main">
                {/* Restore module identity when the outer hero/TOC leave fullscreen. */}
                <div className="pq-reader-fullscreen-context">
                  <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#3F7A2E] dark:text-[#9BE086]">
                    Module Reader
                  </p>
                  <h2 className="mt-1 text-xl font-bold leading-tight text-[#0F2E12] dark:text-[#F1F8EB] sm:text-2xl">
                    {effectiveModule.title}
                  </h2>
                  {effectiveModule.subtitle && (
                    <p className="mt-1 max-w-3xl text-xs leading-relaxed text-[#606F49] dark:text-[#A8C293] sm:text-sm">
                      {effectiveModule.subtitle}
                    </p>
                  )}
                </div>

                {/* Sticky Reading Progress + Format Switcher + Reader Controls */}
            <div
              ref={readerStickyBarRef}
              className={`pq-sticky-handoff border-b pb-4 pt-1 backdrop-blur-md ${
                darkReader
                  ? "border-white/10 bg-[#142517]/95"
                  : "border-[#EEF3E9] bg-white/95"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <span
                    className={`shrink-0 whitespace-nowrap text-xs font-medium sm:text-sm ${
                      darkReader ? "text-[#A8C293]" : "text-[#606F49]"
                    }`}
                  >
                    Reading Progress
                  </span>
                  <div
                    className={`h-2 max-w-44 flex-1 overflow-hidden rounded-full ${
                      darkReader ? "bg-white/10" : "bg-[#EEF3E9]"
                    }`}
                  >
                    <div
                      className="h-full rounded-full bg-[#4CA644] transition-all duration-350 ease-[var(--pq-ease-out)]"
                      style={{ width: `${computedPercent}%` }}
                    />
                  </div>
                  <CountUp
                    value={computedPercent}
                    suffix="%"
                    className={`text-xs font-bold sm:text-sm ${
                      darkReader ? "text-[#F1F8EB]" : "text-[#0F2E12]"
                    }`}
                  />
                </div>

                {/* Reader utility controls: fullscreen and copy section link */}
                <div className="flex flex-wrap items-center gap-1.5">
                  {microNotice && (
                    <span
                      role="status"
                      className="pq-micro-chip inline-flex items-center gap-1 rounded-full bg-[#245A1F] px-2.5 py-1 text-[11px] font-semibold text-white shadow-2xs"
                    >
                      <Check className="h-3 w-3 text-[#9BE086]" strokeWidth={2.3} aria-hidden="true" />
                      <span>{microNotice}</span>
                    </span>
                  )}

                  <button
                    type="button"
                    onClick={() => void toggleReaderFullscreen()}
                    title={
                      isFullscreen
                        ? "Exit fullscreen"
                        : displayFormatMode === "original"
                          ? "Open original document fullscreen"
                          : "Open web reader fullscreen"
                    }
                    aria-label={
                      isFullscreen
                        ? "Exit fullscreen reader"
                        : displayFormatMode === "original"
                          ? "Open original document fullscreen"
                          : "Open web reader fullscreen"
                    }
                    className={`inline-flex h-9 w-9 items-center justify-center rounded-xl border transition-all duration-150 active:scale-[0.96] cursor-pointer ${
                      darkReader
                        ? "border-white/10 bg-[#1B311F] text-[#CFE1B9] hover:bg-[#233E28] hover:text-white"
                        : "border-[#ddead1] bg-[#F8FAF6] text-[#245A1F] hover:bg-[#EEF3E9]"
                    }`}
                  >
                    {isFullscreen ? (
                      <Minimize2 className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                    ) : (
                      <Maximize2 className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={handleCopySectionLink}
                    title="Copy link to current section"
                    aria-label="Copy link to current section"
                    className={`inline-flex h-9 w-9 items-center justify-center rounded-xl border transition-all duration-150 active:scale-[0.96] cursor-pointer ${
                      darkReader
                        ? "border-white/10 bg-[#1B311F] text-[#CFE1B9] hover:bg-[#233E28] hover:text-white"
                        : "border-[#ddead1] bg-[#F8FAF6] text-[#245A1F] hover:bg-[#EEF3E9]"
                    }`}
                  >
                    <Link2 className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  {(hasOriginalFormat || originalRecordLoading) && (
                    <GlidingTabs
                      ariaLabel="Content format"
                      size="sm"
                      variant={darkReader ? "dark" : "light"}
                      items={formatTabs}
                      value={displayFormatMode}
                      onChange={handleFormatModeChange}
                    />
                  )}
                  {displayFormatMode === "web" && (
                    <GlidingTabs
                      ariaLabel="Reading layout mode"
                      size="sm"
                      variant={darkReader ? "dark" : "light"}
                      items={viewTabs}
                      value={viewMode}
                      onChange={setViewMode}
                    />
                  )}
                </div>

                {displayFormatMode === "web" && effectiveModule.keyTerms.length > 0 && (
                  <span
                    className={`text-[11px] font-medium ${
                      darkReader ? "text-[#9FB88C]" : "text-[#606F49]"
                    }`}
                  >
                    Tap any highlighted term for definition &amp; context
                  </span>
                )}
              </div>
            </div>

            {/* Smoothly Animated Expandable Module Glossary Drawer */}
            {displayFormatMode === "web" && effectiveModule.keyTerms.length > 0 && (
              <div
                ref={glossaryRef}
                data-open={showGlossary ? "true" : "false"}
                className="pq-collapse-grid scroll-mt-[var(--pq-reader-anchor-offset,9rem)]"
              >
                <div className="pq-collapse-inner">
                  <div
                    className={`mt-5 rounded-2xl border p-4 sm:p-5 ${
                      darkReader
                        ? "border-white/10 bg-[#1A2F1D]"
                        : "border-[#ddead1] bg-[#F8FAF6]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <h3
                        className={`text-sm font-bold ${
                          darkReader ? "text-[#F1F8EB]" : "text-[#0F2E12]"
                        }`}
                      >
                        Module Key Terms ({effectiveModule.keyTerms.length})
                      </h3>
                      <button
                        type="button"
                        onClick={() => setShowGlossary(false)}
                        className={`text-xs font-semibold hover:underline cursor-pointer ${
                          darkReader ? "text-[#9BE086]" : "text-[#245A1F]"
                        }`}
                      >
                        Hide List
                      </button>
                    </div>
                    <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      {effectiveModule.keyTerms.map((kt) => (
                        <button
                          key={kt.id}
                          type="button"
                          onClick={() => handleTermSelect(kt.normalized, kt.term)}
                          className={`rounded-xl border p-3 text-left transition-all duration-150 active:scale-[0.99] cursor-pointer ${
                            darkReader
                              ? "border-white/10 bg-[#142517] hover:border-[#6CC25E]/40 hover:bg-[#1B331F]"
                              : "border-[#ddead1] bg-white hover:border-[#87ab69] hover:bg-[#FAFDF8]"
                          }`}
                        >
                          <p
                            className={`text-xs font-bold ${
                              darkReader ? "text-[#F1F8EB]" : "text-[#0F2E12]"
                            }`}
                          >
                            {kt.term}
                          </p>
                          {(kt.definition || kt.sentence) && (
                            <p
                              className={`mt-1 line-clamp-2 text-xs leading-relaxed ${
                                darkReader ? "text-[#A8C293]" : "text-[#606F49]"
                              }`}
                            >
                              {kt.definition ?? kt.sentence}
                            </p>
                          )}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {displayFormatMode === "original" ? (
              <div className="pq-reader-original-content mt-5" data-pq-reader-body>
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#ddead1] bg-[#F8FAF6] px-4 py-3 dark:border-white/10 dark:bg-[#1A2F1D]">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <FileText className="h-5 w-5 shrink-0 text-[#245A1F] dark:text-[#9BE086]" aria-hidden="true" />
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#0F2E12] dark:text-[#F1F8EB]">Original Document</p>
                      <p className="truncate text-[11px] text-[#606F49] dark:text-[#A8C293]">{originalFileName}</p>
                    </div>
                  </div>
                  {effectiveModule.originalFileUrl && (
                    <a
                      href={effectiveModule.originalFileUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-xl border border-[#c7ddb5] bg-white px-3 py-1.5 text-xs font-semibold text-[#245A1F] transition-colors hover:bg-[#EEF3E9] dark:border-white/12 dark:bg-[#142517] dark:text-[#DCEBCA] dark:hover:bg-[#223D27] cursor-pointer"
                    >
                      <Download className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Open Source File</span>
                    </a>
                  )}
                </div>

                <div className="pq-reader-frame-wrapper relative mt-3 h-[68dvh] min-h-[420px] overflow-hidden rounded-2xl border border-[#ddead1] bg-white dark:border-white/10 dark:bg-[#0D1A0F]" data-pq-original-frame>
                  {!frameLoaded && !frameError && (originalRecordLoading || originalFrameSrc || originalFrameSrcDoc) && (
                    <div role="status" aria-live="polite" aria-busy="true" className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-white/95 text-center dark:bg-[#0D1A0F]/95">
                      <Loader2 className="h-7 w-7 animate-spin text-[#3F7A2E] dark:text-[#9BE086]" aria-hidden="true" />
                      <span className="text-sm font-semibold text-[#245A1F] dark:text-[#DCEBCA]">{originalRecordLoading ? "Loading retained source document…" : "Opening original document…"}</span>
                      <span className="max-w-xs text-xs text-[#606F49] dark:text-[#A8C293]">The preview will appear when the document is ready.</span>
                    </div>
                  )}

                  {frameError ? (
                    <div role="alert" className="flex h-full flex-col items-center justify-center gap-3 px-6 text-center">
                      <AlertCircle className="h-7 w-7 text-amber-700 dark:text-amber-300" aria-hidden="true" />
                      <p className="max-w-md text-sm font-semibold text-[#0F2E12] dark:text-[#F1F8EB]">The original preview could not be displayed in this browser.</p>
                      <p className="max-w-md text-xs text-[#606F49] dark:text-[#A8C293]">You can still open the retained source file or switch back to web format.</p>
                      {effectiveModule.originalFileUrl && (
                        <a href={effectiveModule.originalFileUrl} target="_blank" rel="noreferrer" className="rounded-xl bg-[#245A1F] px-4 py-2 text-xs font-semibold text-white hover:bg-[#3F7A2E] cursor-pointer">Open source file</a>
                      )}
                    </div>
                  ) : originalFrameSrc || originalFrameSrcDoc ? (
                    <iframe
                      key={`${originalKind ?? "file"}:${originalFrameSrcDoc ? "projection" : originalFrameSrc}`}
                      title={`Original document preview: ${originalFileName}`}
                      src={originalFrameSrcDoc ? undefined : originalFrameSrc}
                      srcDoc={originalFrameSrcDoc}
                      sandbox={originalFrameSrcDoc || originalKind !== "pdf" ? "" : undefined}
                      referrerPolicy="no-referrer"
                      loading="eager"
                      allowFullScreen
                      onLoad={handleOriginalFrameLoad}
                      onError={handleOriginalFrameError}
                      className="pq-reader-frame h-full w-full border-0 bg-white dark:bg-[#0D1A0F]"
                    />
                  ) : (
                    <div className="flex h-full flex-col items-center justify-center gap-3 px-6 text-center">
                      <FileText className="h-7 w-7 text-[#728359]" aria-hidden="true" />
                      <p className="text-sm font-semibold text-[#0F2E12] dark:text-[#F1F8EB]">Original file is not available in this session.</p>
                      <button type="button" onClick={() => handleFormatModeChange("web")} className="rounded-xl bg-[#245A1F] px-4 py-2 text-xs font-semibold text-white hover:bg-[#3F7A2E] cursor-pointer">Return to Web Format</button>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div data-pq-reader-body>
                {/* READING BODY: Animated swap between Full Page & Section Cards */}
                <AnimatedContentSwap
                  swapKey={`${effectiveModule.id}::${viewMode}`}
                  direction="fade"
                >
                  {sections.length === 0 ? (
                    <div
                      className={`py-12 text-center text-sm ${
                        darkReader ? "text-[#9FB88C]" : "text-[#606F49]"
                      }`}
                    >
                      This module does not have any published reading sections yet.
                    </div>
                  ) : viewMode === "full" ? (
                    <div
                      className={`divide-y ${
                        darkReader ? "divide-white/10" : "divide-[#EEF3E9]"
                      }`}
                    >
                      {sections.map((sec, idx) => {
                        const num = String(idx + 1).padStart(2, "0");
                        return (
                          <article
                            key={sec.id}
                            className="scroll-mt-36 py-7 first:pt-6 last:pb-6 sm:py-8"
                          >
                            <p
                              className={`text-[11px] font-bold uppercase tracking-[0.12em] ${
                                darkReader ? "text-[#8BD97C]" : "text-[#245A1F]"
                              }`}
                            >
                              Section {num}
                            </p>
                            <h2
                              id={`section-${sec.id}`}
                              data-section-id={sec.id}
                              // Clears the header + sticky progress bar, plus room for the "Section NN" label above.
                              className={`mt-1.5 scroll-mt-[calc(var(--pq-reader-anchor-offset,9rem)+1.75rem)] text-xl font-bold leading-snug sm:text-2xl ${
                                darkReader ? "text-[#F1F8EB]" : "text-[#0F2E12]"
                              }`}
                            >
                              {sec.title ?? `Section ${idx + 1}`}
                            </h2>

                            <div className="mt-4">
                              <RichText
                                doc={sec.content}
                                termSet={termSet}
                                skipLeadingH1
                                darkSurface={darkReader}
                                onTermSelect={handleTermSelect}
                              />
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  ) : (
                    /* CARDS MODE: Directional slide + BlurText section title on Next/Back */
                    <div className="py-6">
                      {currentCardSection && (
                        <AnimatedContentSwap
                          swapKey={currentCardSection.id}
                          direction={swapDirection}
                        >
                          <article>
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <p
                                className={`text-[11px] font-bold uppercase tracking-[0.12em] ${
                                  darkReader ? "text-[#8BD97C]" : "text-[#245A1F]"
                                }`}
                              >
                                Section {String(activeIndex + 1).padStart(2, "0")}
                              </p>
                              {activeIndex === sections.length - 1 && (
                                <span
                                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                                    darkReader
                                      ? "bg-[#204225] text-[#DCEBCA]"
                                      : "bg-[#EEF3E9] text-[#245A1F]"
                                  }`}
                                >
                                  <CheckCircle2
                                    className="h-3.5 w-3.5"
                                    strokeWidth={2}
                                    aria-hidden="true"
                                  />
                                  <span>Final Card</span>
                                </span>
                              )}
                            </div>

                            <BlurText
                              as="h2"
                              text={
                                currentCardSection.title ??
                                `Section ${activeIndex + 1}`
                              }
                              triggerKey={currentCardSection.id}
                              className={`mt-2 block text-xl font-bold leading-snug sm:text-2xl ${
                                darkReader ? "text-[#F1F8EB]" : "text-[#0F2E12]"
                              }`}
                            />

                            <div className="mt-4">
                              <RichText
                                doc={currentCardSection.content}
                                termSet={termSet}
                                skipLeadingH1
                                darkSurface={darkReader}
                                onTermSelect={handleTermSelect}
                              />
                            </div>
                          </article>
                    </AnimatedContentSwap>
                  )}

                  {/* Card Stepper Controls */}
                  <div className="mt-8 flex items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => jumpToSection(Math.max(0, activeIndex - 1))}
                      disabled={activeIndex === 0}
                      className={`inline-flex min-h-11 shrink-0 items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-semibold transition-all duration-200 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-45 sm:text-sm cursor-pointer ${
                        darkReader
                          ? "border-white/12 bg-[#1B311F] text-[#E6F5DE] hover:bg-[#244029]"
                          : "border-[#c7ddb5] bg-white text-[#0F2E12] hover:bg-[#EEF3E9]"
                      }`}
                    >
                      <ArrowLeft
                        className="h-4 w-4"
                        strokeWidth={2}
                        aria-hidden="true"
                      />
                      <span>Back</span>
                    </button>

                    {/* One line on phones: "3 / 12" there, "Card 3 of 12" from sm up. */}
                    <span
                      className={`min-w-0 flex-1 whitespace-nowrap text-center text-xs font-semibold tabular-nums sm:text-sm ${
                        darkReader ? "text-[#A8C293]" : "text-[#606F49]"
                      }`}
                    >
                      <span className="sr-only">
                        Card {activeIndex + 1} of {sections.length}
                      </span>
                      <span aria-hidden="true" className="sm:hidden">
                        {activeIndex + 1} / {sections.length}
                      </span>
                      <span aria-hidden="true" className="hidden sm:inline">
                        Card {activeIndex + 1} of {sections.length}
                      </span>
                    </span>

                    <button
                      type="button"
                      onClick={() =>
                        jumpToSection(
                          Math.min(sections.length - 1, activeIndex + 1),
                        )
                      }
                      disabled={activeIndex >= sections.length - 1}
                      className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-xl bg-[#245A1F] px-5 py-2.5 text-xs font-semibold text-white transition-all duration-200 active:scale-[0.98] hover:bg-[#3F7A2E] disabled:pointer-events-none disabled:opacity-45 sm:text-sm cursor-pointer"
                    >
                      <span>Next</span>
                      <ArrowRight
                        className="h-4 w-4"
                        strokeWidth={2}
                        aria-hidden="true"
                      />
                    </button>
                  </div>
                </div>
                  )}
                </AnimatedContentSwap>
              </div>
            )}

            {displayFormatMode === "web" && (
              <>
                {/* FOOTER NOTE & MODULE PRACTICE / FLASHCARDS CTAs */}
                <div
                  className={`border-t pt-6 ${
                    darkReader ? "border-white/10" : "border-[#EEF3E9]"
                  }`}
                >
                  {hasFooterBlocks(effectiveModule.footer) ? (
                    <RichText
                      doc={effectiveModule.footer}
                      variant="footer"
                      darkSurface={darkReader}
                    />
                  ) : (
                    <p
                      className={`text-xs leading-relaxed sm:text-sm ${
                        darkReader ? "text-[#A8C293]" : "text-[#606F49]"
                      }`}
                    >
                      For study and review. Consult your course materials for
                      further reading.
                    </p>
                  )}

                  <div className="mt-5 flex flex-col items-stretch gap-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3">
                    <Link
                      href={`/practice?module=${encodeURIComponent(effectiveModule.slug)}`}
                      className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#245A1F] px-5 py-3 text-sm font-semibold text-white transition-all duration-200 active:scale-[0.98] hover:bg-[#3F7A2E] cursor-pointer"
                    >
                      <Layers
                        className="h-4 w-4 shrink-0"
                        strokeWidth={2}
                        aria-hidden="true"
                      />
                      <span>Practice This Module</span>
                    </Link>

                    <Link
                      href={`/practice/flashcards?module=${encodeURIComponent(effectiveModule.slug)}`}
                      className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-[#ddead1] bg-[#F8FAF6] px-5 py-3 text-sm font-semibold text-[#0F2E12] transition-all duration-200 active:scale-[0.98] hover:border-[#87ab69] hover:bg-[#EEF3E9] cursor-pointer"
                    >
                      <LayoutGrid
                        className="h-4 w-4 shrink-0 text-[#245A1F]"
                        strokeWidth={2}
                        aria-hidden="true"
                      />
                      <span>Flashcards</span>
                    </Link>
                  </div>
                </div>
              </>
            )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {hydrated &&
        !isFullscreen &&
        !isFallbackFullscreen &&
        overlayRoot &&
        sections.length > 0 &&
        createPortal(
          <FullscreenSectionNavigation
            sections={sections}
            activeIndex={activeIndex}
            expanded={mobileTocExpanded}
            darkSurface={darkReader}
            onToggle={() => setMobileTocExpanded((expanded) => !expanded)}
            onJump={jumpToSection}
            mobileOnly
            expandedContent={
              effectiveModule.keyTerms.length > 0 ? (
                <button
                  type="button"
                  onClick={() => {
                    setMobileTocExpanded(false);
                    toggleGlossary();
                  }}
                  aria-expanded={showGlossary}
                  className={`mb-2 flex min-h-10 w-full items-center justify-between rounded-xl border px-3 text-xs font-semibold transition-colors ${
                    showGlossary
                      ? "border-[#245A1F] bg-[#245A1F] text-white"
                      : darkReader
                        ? "border-white/10 bg-[#1B311F] text-[#DCEBCA]"
                        : "border-[#ddead1] bg-white text-[#245A1F]"
                  }`}
                >
                  <span className="inline-flex items-center gap-2">
                    <BookMarked className="h-4 w-4" aria-hidden="true" />
                    <span>Key Terms in Module</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="rounded-full bg-[#245A1F] px-2 py-0.5 text-[10.5px] font-bold text-white">
                      {effectiveModule.keyTerms.length}
                    </span>
                    <ChevronDown
                      className={`h-3.5 w-3.5 transition-transform duration-250 ease-[var(--pq-ease-out)] ${
                        showGlossary ? "rotate-180" : ""
                      }`}
                      aria-hidden="true"
                    />
                  </span>
                </button>
              ) : null
            }
          />,
          overlayRoot,
        )}

      {/* PORTALED ANIMATED KEY-TERM DEFINITION & CONTEXT MODAL */}
      {hydrated &&
        termModalMounted &&
        selectedTerm &&
        termModalMeta &&
        overlayRoot &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="pq-term-modal-title"
            className="fixed inset-0 z-[10040] flex items-end justify-center p-3 sm:items-center sm:p-6"
          >
            {/* Animated Scrim */}
            <button
              type="button"
              aria-label="Close key term modal"
              onClick={closeTermModal}
              className={`pq-overlay-scrim fixed inset-0 bg-[#071808]/65 transition-opacity duration-220 ease-[var(--pq-ease-out)] cursor-default ${
                termModalVisible ? "opacity-100" : "opacity-0"
              }`}
            />

            {/* Animated Modal Card */}
            <div
              className={`pq-term-modal-panel relative z-10 w-full max-w-lg overflow-hidden rounded-3xl border shadow-overlay transition-all duration-260 ease-[var(--pq-ease-spring)] ${
                termModalVisible
                  ? "translate-y-0 scale-100 opacity-100"
                  : "translate-y-4 scale-[0.95] opacity-0"
              } ${
                darkReader
                  ? "border-[#8BD97C]/30 bg-[#132616] text-[#ECF6E5]"
                  : "border-[#b3cf99] bg-white text-[#0F2E12]"
              }`}
            >
              {/* Top Decorative Botanical Accent Bar */}
              <div className="h-1.5 w-full bg-gradient-to-r from-[#245A1F] via-[#59B04E] to-[#A9C78B]" />

              <div className="p-5 sm:p-6">
                {/* Header Row */}
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.12em] ${
                          darkReader
                            ? "bg-[#204225] text-[#9BE086]"
                            : "bg-[#EEF3E9] text-[#245A1F]"
                        }`}
                      >
                        <BookMarked
                          className="h-3.5 w-3.5"
                          strokeWidth={2}
                          aria-hidden="true"
                        />
                        <span>Key Term</span>
                      </span>

                      {termModalMeta.termSection && (
                        // Long section names stay on one line inside the modal: the number
                        // always shows, the title truncates, and the full name is on hover.
                        <span
                          title={termModalMeta.termSection.title ?? undefined}
                          className={`inline-flex min-w-0 max-w-full items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                            darkReader
                              ? "border-white/12 bg-[#1A331E] text-[#CFE1B9]"
                              : "border-[#ddead1] bg-[#F8FAF6] text-[#4b6043]"
                          }`}
                        >
                          <span className="shrink-0 whitespace-nowrap">
                            Section {String(termModalMeta.termSectionIdx + 1).padStart(2, "0")}
                          </span>
                          {termModalMeta.termSection.title && (
                            <span className="min-w-0 truncate">
                              &nbsp;· {termModalMeta.termSection.title}
                            </span>
                          )}
                        </span>
                      )}
                    </div>

                    <AnimatedContentSwap
                      swapKey={selectedTerm.normalized}
                      direction="fade"
                    >
                      <h3
                        id="pq-term-modal-title"
                        className={`mt-3 break-words text-xl font-bold leading-snug sm:text-2xl ${
                          darkReader ? "text-white" : "text-[#0F2E12]"
                        }`}
                      >
                        {selectedTerm.term}
                      </h3>
                    </AnimatedContentSwap>
                  </div>

                  <button
                    type="button"
                    onClick={closeTermModal}
                    aria-label="Close definition modal"
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border transition-all duration-150 active:scale-95 cursor-pointer ${
                      darkReader
                        ? "border-white/12 bg-[#1B331F] text-[#CFE1B9] hover:bg-[#25452A] hover:text-white"
                        : "border-[#c7ddb5] bg-[#F8FAF6] text-[#4b6043] hover:bg-[#EEF3E9] hover:text-[#0F2E12]"
                    }`}
                  >
                    <X className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />
                  </button>
                </div>

                {/* Body: Definition + Module Context */}
                <AnimatedContentSwap
                  swapKey={`${selectedTerm.normalized}-body`}
                  direction="fade"
                  className="mt-4 space-y-3.5"
                >
                  {/* Definition Box */}
                  <div
                    className={`rounded-2xl border p-4 ${
                      darkReader
                        ? "border-white/10 bg-[#1A311E]"
                        : "border-[#ddead1] bg-[#F8FAF6]"
                    }`}
                  >
                    <p
                      className={`text-[11px] font-bold uppercase tracking-[0.12em] ${
                        darkReader ? "text-[#9BE086]" : "text-[#245A1F]"
                      }`}
                    >
                      Definition
                    </p>
                    <p
                      className={`mt-1.5 text-sm leading-relaxed sm:text-[15px] ${
                        darkReader ? "text-[#ECF6E5]" : "text-[#132A13]"
                      }`}
                    >
                      {selectedTerm.definition ??
                        selectedTerm.sentence ??
                        "Key psychological concept highlighted in this module and included in your practice & flashcard pool."}
                    </p>
                  </div>

                  {/* Module Context Box */}
                  {(selectedTerm.sentence || termModalMeta.termSection) && (
                    <div
                      className={`rounded-2xl border p-4 ${
                        darkReader
                          ? "border-[#8BD97C]/20 bg-[#162B19]"
                          : "border-[#c7ddb5] bg-[#EEF3E9]/70"
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p
                          className={`text-[11px] font-bold uppercase tracking-[0.12em] ${
                            darkReader ? "text-[#A9C78B]" : "text-[#3F7A2E]"
                          }`}
                        >
                          In Module Context
                        </p>
                        {termModalMeta.termSectionIdx >= 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              closeTermModal();
                              jumpToSection(termModalMeta.termSectionIdx);
                            }}
                            className={`inline-flex items-center gap-1 text-xs font-semibold hover:underline cursor-pointer ${
                              darkReader ? "text-[#9BE086]" : "text-[#245A1F]"
                            }`}
                          >
                            <span>Jump to Section</span>
                            <ArrowRight
                              className="h-3 w-3"
                              strokeWidth={2.2}
                              aria-hidden="true"
                            />
                          </button>
                        )}
                      </div>

                      {selectedTerm.sentence ? (
                        <p
                          className={`mt-1.5 text-xs italic leading-relaxed sm:text-sm ${
                            darkReader ? "text-[#CFE1B9]" : "text-[#2F3E2B]"
                          }`}
                        >
                          &ldquo;{selectedTerm.sentence}&rdquo;
                        </p>
                      ) : (
                        <p
                          className={`mt-1.5 text-xs leading-relaxed sm:text-sm ${
                            darkReader ? "text-[#CFE1B9]" : "text-[#2F3E2B]"
                          }`}
                        >
                          Appears in{" "}
                          <span className="font-semibold">
                            {termModalMeta.termSection?.title ??
                              `Section ${termModalMeta.termSectionIdx + 1}`}
                          </span>{" "}
                          of{" "}
                          <span className="font-semibold">
                            {effectiveModule.title}
                          </span>
                          .
                        </p>
                      )}
                    </div>
                  )}
                </AnimatedContentSwap>

                {/* Modal Footer: Prev/Next Term + Review in Flashcards */}
                <div
                  className={`mt-5 flex flex-wrap items-center justify-between gap-3 border-t pt-4 ${
                    darkReader ? "border-white/10" : "border-[#EEF3E9]"
                  }`}
                >
                  <div className="flex items-center gap-2">
                    {termModalMeta.prevTerm && (
                      <button
                        type="button"
                        onClick={() =>
                          termModalMeta.prevTerm &&
                          handleTermSelect(
                            termModalMeta.prevTerm.normalized,
                            termModalMeta.prevTerm.term,
                          )
                        }
                        className={`inline-flex h-9 items-center gap-1 rounded-xl border px-3 text-xs font-semibold transition-colors cursor-pointer ${
                          darkReader
                            ? "border-white/12 bg-[#1A311E] text-[#DCEBCA] hover:bg-[#244229]"
                            : "border-[#ddead1] bg-[#F8FAF6] text-[#0F2E12] hover:bg-[#EEF3E9]"
                        }`}
                      >
                        <ArrowLeft className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
                        <span>Prev Term</span>
                      </button>
                    )}
                    {termModalMeta.nextTerm && (
                      <button
                        type="button"
                        onClick={() =>
                          termModalMeta.nextTerm &&
                          handleTermSelect(
                            termModalMeta.nextTerm.normalized,
                            termModalMeta.nextTerm.term,
                          )
                        }
                        className={`inline-flex h-9 items-center gap-1 rounded-xl border px-3 text-xs font-semibold transition-colors cursor-pointer ${
                          darkReader
                            ? "border-white/12 bg-[#1A311E] text-[#DCEBCA] hover:bg-[#244229]"
                            : "border-[#ddead1] bg-[#F8FAF6] text-[#0F2E12] hover:bg-[#EEF3E9]"
                        }`}
                      >
                        <span>Next Term</span>
                        <ArrowRight className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
                      </button>
                    )}
                  </div>

                  <Link
                    href={`/practice/flashcards?module=${encodeURIComponent(effectiveModule.slug)}`}
                    onClick={closeTermModal}
                    className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#245A1F] px-3.5 text-xs font-semibold text-white transition-all active:scale-[0.98] hover:bg-[#3F7A2E] cursor-pointer"
                  >
                    <LayoutGrid className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
                    <span>Study Flashcard</span>
                  </Link>
                </div>
              </div>
            </div>
          </div>,
          overlayRoot,
        )}
    </div>
  );
}
