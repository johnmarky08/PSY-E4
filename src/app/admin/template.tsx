"use client";

import { useLayoutEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { POST_LOGIN_LOGO_GATE_FINISHED_EVENT } from "@/components/ui/PsychQuestLogo";

export default function AdminTemplate({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const routeRef = useRef<HTMLDivElement | null>(null);

  useLayoutEffect(() => {
    const route = routeRef.current;
    if (!route) return;

    const replayEntrance = () => {
      route.style.animation = "none";
      route.style.removeProperty("opacity");
      route.style.removeProperty("transform");
      void route.offsetHeight;
      route.style.removeProperty("animation");
    };

    if (document.documentElement.dataset.pqLogoGate === "1") {
      // Keep the route hidden through the logo's exit, then reveal on its finish event.
      route.style.animation = "none";
      route.style.opacity = "0";
      route.style.transform = "translate3d(0, 0.75rem, 0)";
      window.addEventListener(POST_LOGIN_LOGO_GATE_FINISHED_EVENT, replayEntrance, {
        once: true,
      });
      return () =>
        window.removeEventListener(
          POST_LOGIN_LOGO_GATE_FINISHED_EVENT,
          replayEntrance,
        );
    }

    // Replay on cached revisits and let the page wait behind the login intro.
    replayEntrance();
  }, [pathname]);

  return (
    <div
      key={pathname}
      ref={routeRef}
      data-pq-route-entry={pathname ?? "/"}
      className="pq-route-enter min-w-0 w-full max-w-full"
    >
      {children}
    </div>
  );
}
