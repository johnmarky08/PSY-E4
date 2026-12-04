"use client";

import React, { useEffect, useRef } from "react";
import { initScrollReveal } from "@/lib/scroll-reveal";

export function PageShell({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const mainRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const cleanup = initScrollReveal(mainRef.current);
    return () => cleanup();
  }, []);

  return (
    <main
      ref={mainRef}
      className={`min-w-0 w-full max-w-full flex-1 overflow-x-clip bg-[#F3F6F0] text-[#0F2E12] ${className}`}
    >
      {children}
    </main>
  );
}
