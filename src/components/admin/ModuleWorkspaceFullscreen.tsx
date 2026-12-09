"use client";

import {
  createContext,
  useContext,
  useRef,
  type ReactNode,
} from "react";
import { Minimize2 } from "lucide-react";
import { useFullscreenSurface } from "@/hooks/useFullscreenSurface";

type ModuleWorkspaceFullscreenContextValue = {
  isFullscreen: boolean;
  toggleFullscreen: () => Promise<void>;
};

const ModuleWorkspaceFullscreenContext =
  createContext<ModuleWorkspaceFullscreenContextValue | null>(null);

export function useModuleWorkspaceFullscreen() {
  const context = useContext(ModuleWorkspaceFullscreenContext);
  if (!context) {
    throw new Error("Module workspace fullscreen must be used within its layout.");
  }
  return context;
}

export function ModuleWorkspaceFullscreen({
  children,
}: {
  children: ReactNode;
}) {
  const surfaceRef = useRef<HTMLDivElement | null>(null);
  const {
    isFullscreen,
    isFallbackFullscreen,
    toggleFullscreen,
  } = useFullscreenSurface(surfaceRef);

  return (
    <ModuleWorkspaceFullscreenContext.Provider
      value={{ isFullscreen, toggleFullscreen }}
    >
      <div
        ref={surfaceRef}
        className={`pq-editor-fullscreen-root space-y-5 ${isFallbackFullscreen ? "pq-fullscreen-fallback" : ""}`}
      >
        {children}
        {isFullscreen && (
          <button
            type="button"
            onClick={() => void toggleFullscreen()}
            aria-label="Exit fullscreen editor"
            title="Exit fullscreen"
            className="fixed right-[max(1rem,env(safe-area-inset-right))] top-[max(1rem,env(safe-area-inset-top))] z-[10001] inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[#3F7A2E] bg-[#163B19] px-3.5 py-2 text-xs font-semibold text-[#DCEBCA] shadow-lg transition-colors hover:bg-[#1E4D1B] sm:text-sm cursor-pointer"
          >
            <Minimize2 className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
            <span>Exit Fullscreen</span>
          </button>
        )}
      </div>
    </ModuleWorkspaceFullscreenContext.Provider>
  );
}