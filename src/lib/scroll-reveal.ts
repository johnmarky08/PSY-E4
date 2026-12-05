/**
 * PSY E4 Unified Mobile-First Scroll & Post-Load Choreography Engine
 *
 * Implements all 8 project-wide scroll patterns + post-load entrance reveals:
 * 1. Sticky positioning  — Headers & search pin beneath AppNav (`--pq-header-h`), then hand off
 * 2. Scroll snap         — Horizontal rails & vertical result/step panels lock into place
 * 3. Scroll triggered    — Animates in right after page load (above-fold cascade) AND on scroll
 * 4. Scroll driven       — Progress follows scroll (`--pq-page-progress`, `[data-sr-spy-section]`)
 * 5. Zoom on scroll      — Visual banners & illustrations grow smoothly as they pass (`[data-sr-zoom]`)
 * 6. Parallax            — Botanical hero backdrops move slower (`[data-sr-parallax="0.28"]`)
 * 7. Horizontal scroll   — Vertical scroll -> sideways track (`[data-sr-hscroll]`)
 * 8. Scrollytelling      — Steps play while scene stays put (`[data-sr-scrolly]` + `[data-sr-step]`)
 */

export type RevealDirection = "up" | "left" | "right" | "down" | "scale" | "fade";

const revealDirections: RevealDirection[] = ["up", "left", "right", "down"];

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

function getRevealTransform(
  direction: string,
  distance: number,
  isMobile: boolean,
) {
  // Never shift on X-axis on mobile so horizontal page scroll can never trigger
  if (isMobile && (direction === "left" || direction === "right")) {
    return { x: 0, y: distance, scale: 1 };
  }
  switch (direction) {
    case "left":
      return { x: -distance, y: 0, scale: 1 };
    case "right":
      return { x: distance, y: 0, scale: 1 };
    case "down":
      return { x: 0, y: -distance, scale: 1 };
    case "scale":
      return { x: 0, y: Math.round(distance * 0.55), scale: 0.945 };
    case "fade":
      return { x: 0, y: 0, scale: 1 };
    default:
      return { x: 0, y: distance, scale: 1 };
  }
}

/**
 * True once React has hydrated (or client-rendered) this element. Streaming
 * Suspense boundaries hydrate independently, so their server HTML can sit in
 * the DOM un-hydrated while this engine runs. Touching class/style/data-*
 * on such nodes makes React report "attributes of the server rendered HTML
 * didn't match", so those nodes are skipped until a later re-scan.
 */
export function isHydrated(el: Element): boolean {
  // React stores its fiber as an own expando property on host nodes.
  return Object.keys(el).some((key) => key.startsWith("__reactFiber$") || key.startsWith("__reactProps$"));
}

let skippedUnhydrated = false;

function prepareReveal(
  target: HTMLElement | null,
  direction = "up",
  delay: number | null = null,
  distance = 20,
  isMobile = true,
) {
  if (!target || target.dataset.srReady === "true") {
    return false;
  }
  if (!isHydrated(target)) {
    skippedUnhydrated = true;
    return false;
  }

  const { x, y, scale } = getRevealTransform(direction, distance, isMobile);
  target.style.setProperty("--sr-x", `${x}px`);
  target.style.setProperty("--sr-y", `${y}px`);
  target.style.setProperty("--sr-scale", `${scale}`);
  if (delay !== null) {
    target.style.setProperty("--sr-delay", `${delay}ms`);
    target.dataset.srExplicitDelay = "true";
  } else {
    target.style.setProperty("--sr-delay", "0ms");
  }
  target.classList.add("sr-reveal");
  target.dataset.srReady = "true";
  return true;
}

function collectGroupedReveals(
  mainContent: HTMLElement,
  newlyPrepared: HTMLElement[],
  isMobile: boolean,
) {
  const groups = mainContent.querySelectorAll<HTMLElement>("[data-sr-group]");

  groups.forEach((group) => {
    const groupDirection = group.dataset.sr || "up";
    const baseStagger = Number(group.dataset.srStagger || 90);
    const stagger = isMobile ? Math.min(60, baseStagger) : baseStagger;
    const startDelay = Number(group.dataset.srStartDelay || 0);
    const distance = isMobile ? 14 : Number(group.dataset.srDistance || 22);
    const useEarlyObserver = group.dataset.srEarly === "true";
    const items = group.querySelectorAll<HTMLElement>("[data-sr-item]");

    items.forEach((item, index) => {
      const itemDirection = item.dataset.sr || groupDirection;
      const itemDelay = Number(
        item.dataset.srDelay || startDelay + index * stagger,
      );
      if (!isHydrated(item)) {
        skippedUnhydrated = true;
        return;
      }
      if (useEarlyObserver && item.dataset.srEarly !== "true") {
        item.dataset.srEarly = "true";
      }
      if (prepareReveal(item, itemDirection, itemDelay, distance, isMobile)) {
        newlyPrepared.push(item);
      }
    });
  });
}

function collectSingleReveals(
  mainContent: HTMLElement,
  newlyPrepared: HTMLElement[],
  isMobile: boolean,
) {
  const singles = mainContent.querySelectorAll<HTMLElement>("[data-sr]");

  singles.forEach((item) => {
    if (item.hasAttribute("data-sr-item") || item.hasAttribute("data-sr-group")) {
      return;
    }

    const direction = item.dataset.sr || "up";
    const explicitDelay =
      item.dataset.srDelay !== undefined ? Number(item.dataset.srDelay) : null;
    const distance = isMobile ? 16 : Number(item.dataset.srDistance || 24);
    if (prepareReveal(item, direction, explicitDelay, distance, isMobile)) {
      newlyPrepared.push(item);
    }
  });
}

function collectAutoReveals(
  mainContent: HTMLElement,
  newlyPrepared: HTMLElement[],
  isMobile: boolean,
) {
  const autoBlocks = mainContent.querySelectorAll<HTMLElement>(
    ":scope > * > article, :scope > * > section[data-sr-auto]",
  );

  autoBlocks.forEach((item, index) => {
    if (item.dataset.sr || item.dataset.srReady === "true") {
      return;
    }
    if (!isHydrated(item)) {
      skippedUnhydrated = true;
      return;
    }

    const direction = isMobile
      ? "up"
      : revealDirections[index % revealDirections.length];
    const delay = index * (isMobile ? 50 : 75);
    if (prepareReveal(item, direction, delay, isMobile ? 14 : 22, isMobile)) {
      newlyPrepared.push(item);
    }
  });
}

export function initScrollReveal(mainContent: HTMLElement | null) {
  if (!mainContent || typeof window === "undefined") {
    return () => {};
  }

  const root = document.documentElement;
  const reducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  ).matches;
  const isMobile = window.matchMedia("(max-width: 767px)").matches;

  // Measure sticky header height so sticky-handoff section headers & search bars align pixel-perfectly
  const syncHeaderHeight = () => {
    const header = document.querySelector<HTMLElement>("header[data-pq-header]");
    if (header) {
      root.style.setProperty("--pq-header-h", `${header.offsetHeight}px`);
    }
  };
  syncHeaderHeight();

  // --- Pattern 3: Scroll-Triggered + Post-Load Entrance Reveal Observer ---
  let defaultObserver: IntersectionObserver | null = null;
  let earlyObserver: IntersectionObserver | null = null;
  let revealRaf1 = 0;
  let revealRaf2 = 0;
  let fallbackRevealTimer: ReturnType<typeof setTimeout> | null = null;

  const observeTarget = (target: HTMLElement) => {
    if (target.dataset.srEarly === "true") {
      earlyObserver?.observe(target);
    } else {
      defaultObserver?.observe(target);
    }
  };

  if (!reducedMotion && typeof IntersectionObserver !== "undefined") {
    const createObserver = (rootMargin: string) =>
      new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (!entry.isIntersecting && entry.intersectionRatio <= 0) {
              return;
            }
            entry.target.classList.add("sr-visible");
            defaultObserver?.unobserve(entry.target);
            earlyObserver?.unobserve(entry.target);
          });
        },
        { threshold: 0.02, rootMargin },
      );

    defaultObserver = createObserver(
      isMobile ? "0px 0px 4% 0px" : "0px 0px -3% 0px",
    );
    earlyObserver = createObserver("16% 0px 20% 0px");
  }

  // Dynamic target lists refreshed on route/filter/stream updates
  let parallaxItems: HTMLElement[] = [];
  let zoomItems: HTMLElement[] = [];
  let hscrollStages: HTMLElement[] = [];
  let spySections: HTMLElement[] = [];
  let spyLinks: HTMLElement[] = [];

  // Reset any preserved/cached DOM reveal nodes on fresh route entry so already-rendered
  // pages smoothly play their staggered reveal animation without needing a loading state.
  if (!reducedMotion) {
    mainContent
      .querySelectorAll<HTMLElement>('[data-sr-ready="true"]')
      .forEach((el) => {
        if (!isHydrated(el)) return;
        el.classList.remove("sr-visible");
        delete el.dataset.srReady;
      });
  }

  let rescanTimer: ReturnType<typeof setTimeout> | null = null;
  let rescanAttempts = 0;

  const scanTargets = () => {
    syncHeaderHeight();
    skippedUnhydrated = false;

    if (!reducedMotion) {
      const newlyPrepared: HTMLElement[] = [];
      collectGroupedReveals(mainContent, newlyPrepared, isMobile);
      collectSingleReveals(mainContent, newlyPrepared, isMobile);
      collectAutoReveals(mainContent, newlyPrepared, isMobile);

      const pendingNow = mainContent.querySelectorAll<HTMLElement>(
        '[data-sr-ready="true"]:not(.sr-visible)',
      );

      if (newlyPrepared.length > 0 || pendingNow.length > 0) {
        // Force initial `.sr-reveal` style calculation BEFORE scheduling `.sr-visible`
        // so above-the-fold elements genuinely animate in right after page/skeleton load!
        void mainContent.offsetHeight;

        if (revealRaf1) window.cancelAnimationFrame(revealRaf1);
        if (revealRaf2) window.cancelAnimationFrame(revealRaf2);
        if (fallbackRevealTimer) clearTimeout(fallbackRevealTimer);

        const flushPendingReveals = () => {
          const vh = window.innerHeight || root.clientHeight || 800;
          let aboveFoldCascadeIdx = 0;

          const pending = mainContent.querySelectorAll<HTMLElement>(
            '[data-sr-ready="true"]:not(.sr-visible)',
          );

          pending.forEach((el) => {
            const rect = el.getBoundingClientRect();
            const isAboveFold = rect.top < vh * 0.94 && rect.bottom > -24;

            if (isAboveFold) {
              if (el.dataset.srExplicitDelay !== "true") {
                const autoDelay = Math.min(aboveFoldCascadeIdx * 55, 330);
                el.style.setProperty("--sr-delay", `${autoDelay}ms`);
                aboveFoldCascadeIdx += 1;
              }
              el.classList.add("sr-visible");
              defaultObserver?.unobserve(el);
              earlyObserver?.unobserve(el);
            } else {
              observeTarget(el);
            }
          });
        };

        revealRaf1 = window.requestAnimationFrame(() => {
          revealRaf2 = window.requestAnimationFrame(flushPendingReveals);
        });

        // Failsafe if rAF is throttled in a background tab or embedded preview iframe
        fallbackRevealTimer = setTimeout(flushPendingReveals, 420);
      }
    }

    const hydratedOnly = <T extends HTMLElement>(list: Iterable<T>): T[] => {
      const out: T[] = [];
      for (const el of list) {
        if (isHydrated(el)) out.push(el);
        else skippedUnhydrated = true;
      }
      return out;
    };

    parallaxItems = reducedMotion
      ? []
      : hydratedOnly(document.querySelectorAll<HTMLElement>("[data-sr-parallax]"));
    zoomItems = reducedMotion
      ? []
      : hydratedOnly(mainContent.querySelectorAll<HTMLElement>("[data-sr-zoom]"));
    hscrollStages = reducedMotion
      ? []
      : hydratedOnly(mainContent.querySelectorAll<HTMLElement>("[data-sr-hscroll]"));
    spySections = Array.from(
      mainContent.querySelectorAll<HTMLElement>("[data-sr-spy-section]"),
    );
    spyLinks = hydratedOnly(
      mainContent.querySelectorAll<HTMLElement>("[data-sr-spy-link]"),
    );

    // Hydration itself causes no DOM mutation, so poll briefly until the
    // skipped (still-streaming) nodes have been hydrated by React.
    if (rescanTimer) clearTimeout(rescanTimer);
    rescanTimer = null;
    if (skippedUnhydrated && rescanAttempts < 100) {
      rescanAttempts += 1;
      rescanTimer = setTimeout(() => {
        scanTargets();
        requestTick();
      }, 100);
    } else if (!skippedUnhydrated) {
      rescanAttempts = 0;
    }
  };

  let rafId = 0;
  let ticking = false;

  const updateContinuousScroll = () => {
    ticking = false;
    const scrollY = window.scrollY || window.pageYOffset || 0;
    const vh = window.innerHeight || root.clientHeight || 1;
    const maxScroll = Math.max(1, root.scrollHeight - vh);

    // --- Pattern 4: Scroll-Driven Page Progress & Section Spy ---
    const pageProgress = clamp(scrollY / maxScroll, 0, 1);
    root.style.setProperty("--pq-page-progress", pageProgress.toFixed(4));

    if (spySections.length > 0 && spyLinks.length > 0) {
      const triggerY = vh * 0.34;
      let activeId = spySections[0].id;
      for (const sec of spySections) {
        const rect = sec.getBoundingClientRect();
        if (rect.top <= triggerY) {
          activeId = sec.id;
        }
      }
      spyLinks.forEach((link) => {
        const target = link.dataset.srSpyLink;
        const isActive = target === activeId;
        link.dataset.active = isActive ? "true" : "false";
      });
    }

    if (reducedMotion) return;

    // --- Pattern 6: Parallax (Background moves slower) ---
    for (const el of parallaxItems) {
      const speed = Number(el.dataset.srParallax || 0.25);
      const parent = el.parentElement ?? el;
      const rect = parent.getBoundingClientRect();
      if (rect.bottom > -120 && rect.top < vh + 120) {
        const offset = clamp(-rect.top * speed, -90, 120);
        el.style.setProperty("--pq-parallax-y", `${offset.toFixed(1)}px`);
      }
    }

    // --- Pattern 5: Zoom on Scroll (Image/banner grows smoothly as it passes) ---
    for (const el of zoomItems) {
      const rect = el.getBoundingClientRect();
      if (rect.bottom < -60 || rect.top > vh + 60) continue;
      const minScale = Number(el.dataset.srZoomMin || 0.93);
      const maxScale = Number(el.dataset.srZoomMax || 1.04);
      const raw = (vh - rect.top) / (vh + rect.height * 0.65);
      const progress = clamp(raw, 0, 1);
      const eased = Math.sin(progress * Math.PI * 0.72);
      const scale = minScale + (maxScale - minScale) * clamp(eased, 0, 1);
      el.style.setProperty("--pq-zoom", scale.toFixed(4));
    }

    // --- Pattern 7: Horizontal Scroll (Vertical -> sideways track) ---
    for (const stage of hscrollStages) {
      const track = stage.querySelector<HTMLElement>("[data-sr-hscroll-track]");
      const pin = stage.querySelector<HTMLElement>("[data-sr-hscroll-pin]");
      const bar = stage.querySelector<HTMLElement>("[data-sr-hscroll-progress]");
      if (!track || !pin) continue;

      const stageRect = stage.getBoundingClientRect();
      const pinHeight = pin.offsetHeight;
      const scrollableDistance = Math.max(1, stage.offsetHeight - pinHeight);
      const headerOffset =
        parseFloat(getComputedStyle(root).getPropertyValue("--pq-header-h")) ||
        56;

      const progress = clamp(
        (headerOffset + 12 - stageRect.top) / scrollableDistance,
        0,
        1,
      );
      const maxTranslate = Math.max(0, track.scrollWidth - pin.clientWidth + 32);
      const x = -progress * maxTranslate;

      track.style.setProperty("--pq-hscroll-x", `${x.toFixed(1)}px`);
      if (bar) {
        bar.style.transform = `scaleX(${progress.toFixed(4)})`;
      }
    }
  };

  const requestTick = () => {
    if (!ticking) {
      ticking = true;
      rafId = window.requestAnimationFrame(updateContinuousScroll);
    }
  };

  scanTargets();
  requestTick();

  // Re-scan cleanly when Next.js Suspense streams or client-side navigation/filtering updates children
  let mutationTimer: ReturnType<typeof setTimeout> | null = null;
  let domObserver: MutationObserver | null = null;
  if (typeof MutationObserver !== "undefined") {
    domObserver = new MutationObserver(() => {
      if (mutationTimer) clearTimeout(mutationTimer);
      mutationTimer = setTimeout(() => {
        scanTargets();
        requestTick();
      }, 36);
    });
    domObserver.observe(mainContent, { childList: true, subtree: true });
  }

  const handleResize = () => {
    syncHeaderHeight();
    requestTick();
  };

  window.addEventListener("scroll", requestTick, { passive: true });
  window.addEventListener("resize", handleResize, { passive: true });

  return () => {
    defaultObserver?.disconnect();
    earlyObserver?.disconnect();
    domObserver?.disconnect();
    if (mutationTimer) clearTimeout(mutationTimer);
    if (rescanTimer) clearTimeout(rescanTimer);
    if (fallbackRevealTimer) clearTimeout(fallbackRevealTimer);
    if (revealRaf1) window.cancelAnimationFrame(revealRaf1);
    if (revealRaf2) window.cancelAnimationFrame(revealRaf2);
    // Reset any unrevealed nodes so a Strict Mode remount or route swap never leaves elements at opacity: 0
    mainContent
      .querySelectorAll<HTMLElement>(".sr-reveal:not(.sr-visible)")
      .forEach((el) => {
        el.classList.remove("sr-reveal");
        delete el.dataset.srReady;
      });
    window.removeEventListener("scroll", requestTick);
    window.removeEventListener("resize", handleResize);
    if (rafId) window.cancelAnimationFrame(rafId);
  };
}
