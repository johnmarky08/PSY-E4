/**
 * PsychQuest Unified Mobile-First Scroll Choreography Engine
 *
 * Implements all 8 project-wide scroll patterns:
 * 1. Sticky positioning  — Headers pin beneath AppNav (`--pq-header-h`), then hand off per section
 * 2. Scroll snap         — Panels lock into place (`.pq-snap-x` + `.pq-snap-item`)
 * 3. Scroll triggered    — Fades in on enter (`[data-sr]`, `[data-sr-group]` / `[data-sr-item]`)
 * 4. Scroll driven       — Progress follows scroll (`--pq-page-progress`, `[data-sr-spy-section]`)
 * 5. Zoom on scroll      — Image grows as it passes (`[data-sr-zoom]`)
 * 6. Parallax            — Background moves slower (`[data-sr-parallax="0.28"]`)
 * 7. Horizontal scroll   — Vertical scroll -> sideways track (`[data-sr-hscroll]`)
 * 8. Scrollytelling      — Steps play while scene stays put (`[data-sr-scrolly]` + `[data-sr-step]`)
 */

export type RevealDirection = "up" | "left" | "right" | "down";

const revealDirections: RevealDirection[] = ["up", "left", "right", "down"];

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

function getOffset(direction: string, distance: number, isMobile: boolean) {
  // Never shift on X-axis on mobile so horizontal page scroll can never trigger
  if (isMobile && (direction === "left" || direction === "right")) {
    return { x: 0, y: distance };
  }
  switch (direction) {
    case "left":
      return { x: -distance, y: 0 };
    case "right":
      return { x: distance, y: 0 };
    case "down":
      return { x: 0, y: -distance };
    default:
      return { x: 0, y: distance };
  }
}

function prepareReveal(
  target: HTMLElement | null,
  direction = "up",
  delay = 0,
  distance = 20,
  isMobile = true,
) {
  if (!target || target.dataset.srReady === "true") {
    return;
  }

  const { x, y } = getOffset(direction, distance, isMobile);
  target.style.setProperty("--sr-x", `${x}px`);
  target.style.setProperty("--sr-y", `${y}px`);
  target.style.setProperty("--sr-delay", `${delay}ms`);
  target.classList.add("sr-reveal");
  target.dataset.srReady = "true";
}

function setupGroupedReveal(
  mainContent: HTMLElement,
  observeTarget: (el: HTMLElement) => void,
  isMobile: boolean,
) {
  const groups = mainContent.querySelectorAll<HTMLElement>("[data-sr-group]");

  groups.forEach((group) => {
    const groupDirection = group.dataset.sr || "up";
    const baseStagger = Number(group.dataset.srStagger || 110);
    const stagger = isMobile ? Math.min(65, baseStagger) : baseStagger;
    const startDelay = Number(group.dataset.srStartDelay || 0);
    const distance = isMobile ? 14 : Number(group.dataset.srDistance || 24);
    const useEarlyObserver = group.dataset.srEarly === "true";
    const items = group.querySelectorAll<HTMLElement>("[data-sr-item]");

    items.forEach((item, index) => {
      const itemDirection = item.dataset.sr || groupDirection;
      const itemDelay = Number(
        item.dataset.srDelay || startDelay + index * stagger,
      );
      if (useEarlyObserver && item.dataset.srEarly !== "true") {
        item.dataset.srEarly = "true";
      }
      prepareReveal(item, itemDirection, itemDelay, distance, isMobile);
      observeTarget(item);
    });
  });
}

function setupSingleReveal(
  mainContent: HTMLElement,
  observeTarget: (el: HTMLElement) => void,
  isMobile: boolean,
) {
  const singles = mainContent.querySelectorAll<HTMLElement>("[data-sr]");

  singles.forEach((item) => {
    if (item.hasAttribute("data-sr-item")) {
      return;
    }

    const direction = item.dataset.sr || "up";
    const delay = Number(item.dataset.srDelay || 0);
    const distance = isMobile ? 16 : Number(item.dataset.srDistance || 24);
    prepareReveal(item, direction, delay, distance, isMobile);
    observeTarget(item);
  });
}

function setupAutoReveal(
  mainContent: HTMLElement,
  observeTarget: (el: HTMLElement) => void,
  isMobile: boolean,
) {
  const autoBlocks = mainContent.querySelectorAll<HTMLElement>(
    ":scope > * > article",
  );

  autoBlocks.forEach((item, index) => {
    if (item.dataset.sr || item.dataset.srReady === "true") {
      return;
    }

    const direction = isMobile
      ? "up"
      : revealDirections[index % revealDirections.length];
    const delay = index * (isMobile ? 55 : 85);
    prepareReveal(item, direction, delay, isMobile ? 14 : 22, isMobile);
    observeTarget(item);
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

  // Measure sticky header height so sticky-handoff section headers & stages align pixel-perfectly
  const syncHeaderHeight = () => {
    const header = document.querySelector<HTMLElement>("header[data-pq-header]");
    if (header) {
      root.style.setProperty("--pq-header-h", `${header.offsetHeight}px`);
    }
  };
  syncHeaderHeight();

  // --- Pattern 3: Scroll-Triggered Fade-In Observer ---
  let defaultObserver: IntersectionObserver | null = null;
  let earlyObserver: IntersectionObserver | null = null;

  if (!reducedMotion) {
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
        { threshold: 0, rootMargin },
      );

    defaultObserver = createObserver(
      isMobile ? "0px 0px 4% 0px" : "0px 0px -2% 0px",
    );
    earlyObserver = createObserver("16% 0px 20% 0px");

    const observeTarget = (target: HTMLElement) => {
      if (target.dataset.srEarly === "true") {
        earlyObserver?.observe(target);
      } else {
        defaultObserver?.observe(target);
      }
    };

    setupGroupedReveal(mainContent, observeTarget, isMobile);
    setupSingleReveal(mainContent, observeTarget, isMobile);
    setupAutoReveal(mainContent, observeTarget, isMobile);

    requestAnimationFrame(() => {
      const vh = window.innerHeight || root.clientHeight;
      mainContent
        .querySelectorAll<HTMLElement>('[data-sr-ready="true"]')
        .forEach((el) => {
          const rect = el.getBoundingClientRect();
          if (rect.top < vh * 0.96 && rect.bottom > 0) {
            el.classList.add("sr-visible");
            defaultObserver?.unobserve(el);
            earlyObserver?.unobserve(el);
          }
        });
    });
  }

  // Query continuous scroll-choreography targets
  const parallaxItems = reducedMotion
    ? []
    : Array.from(document.querySelectorAll<HTMLElement>("[data-sr-parallax]"));
  const zoomItems = reducedMotion
    ? []
    : Array.from(mainContent.querySelectorAll<HTMLElement>("[data-sr-zoom]"));
  const hscrollStages = reducedMotion
    ? []
    : Array.from(mainContent.querySelectorAll<HTMLElement>("[data-sr-hscroll]"));
  const spySections = Array.from(
    mainContent.querySelectorAll<HTMLElement>("[data-sr-spy-section]"),
  );
  const spyLinks = Array.from(
    mainContent.querySelectorAll<HTMLElement>("[data-sr-spy-link]"),
  );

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

    // --- Pattern 5: Zoom on Scroll (Image grows as it passes) ---
    for (const el of zoomItems) {
      const rect = el.getBoundingClientRect();
      if (rect.bottom < -60 || rect.top > vh + 60) continue;
      const minScale = Number(el.dataset.srZoomMin || 0.92);
      const maxScale = Number(el.dataset.srZoomMax || 1.04);
      // Progress from bottom-entry (0) -> center-pass (1)
      const raw = (vh - rect.top) / (vh + rect.height * 0.65);
      const progress = clamp(raw, 0, 1);
      // Smooth ease-out curve peaking gently as it passes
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

  const handleResize = () => {
    syncHeaderHeight();
    requestTick();
  };

  window.addEventListener("scroll", requestTick, { passive: true });
  window.addEventListener("resize", handleResize, { passive: true });
  requestTick();

  return () => {
    defaultObserver?.disconnect();
    earlyObserver?.disconnect();
    window.removeEventListener("scroll", requestTick);
    window.removeEventListener("resize", handleResize);
    if (rafId) window.cancelAnimationFrame(rafId);
  };
}
