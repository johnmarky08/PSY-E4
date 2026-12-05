"use client";

import React, { Suspense, useEffect, useRef, type RefObject } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { initScrollReveal } from "@/lib/scroll-reveal";
import { POST_LOGIN_LOGO_GATE_FINISHED_EVENT } from "@/components/ui/PsychQuestLogo";

function PageShellScrollReveal({
  mainRef,
}: {
  mainRef: RefObject<HTMLElement | null>;
}) {
  const pathname = usePathname() || "/";
  const searchParams = useSearchParams();
  const routeKey = `${pathname}?${searchParams?.toString() ?? ""}`;

  useEffect(() => {
    let cleanupReveal: (() => void) | null = null;

    const startReveal = () => {
      if (document.documentElement.dataset.pqLogoGate === "1") return;
      cleanupReveal?.();
      cleanupReveal = initScrollReveal(mainRef.current);
    };

    if (document.documentElement.dataset.pqLogoGate === "1") {
      window.addEventListener(POST_LOGIN_LOGO_GATE_FINISHED_EVENT, startReveal, {
        once: true,
      });
    } else {
      startReveal();
    }

    return () => {
      window.removeEventListener(POST_LOGIN_LOGO_GATE_FINISHED_EVENT, startReveal);
      cleanupReveal?.();
      cleanupReveal = null;
    };
  }, [mainRef, routeKey]);

  return null;
}

export function PageShell({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const mainRef = useRef<HTMLElement | null>(null);

  return (
    <main
      ref={mainRef}
      className={`min-w-0 w-full max-w-full flex-1 overflow-x-clip bg-[#F3F6F0] text-[#0F2E12] ${className}`}
    >
      {children}
      <Suspense fallback={null}>
        <PageShellScrollReveal mainRef={mainRef} />
      </Suspense>
    </main>
  );
}
