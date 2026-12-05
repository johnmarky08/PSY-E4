"use client";

import React, { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  Loader2,
  Maximize2,
  Minimize2,
  Upload,
} from "lucide-react";
import { createModule } from "@/actions/modules";
import { ModuleUploadWizard } from "@/components/admin/ModuleUploadWizard";
import { invalidateRenderedRoutes } from "@/components/ui/NavigationFeedback";
import { useFullscreenSurface } from "@/hooks/useFullscreenSurface";

export function NewModuleClient({
  isPreviewMode,
  initialMode = "upload",
  subjects = [],
}: {
  isPreviewMode: boolean;
  initialMode?: "upload" | "blank";
  subjects?: { id: string; name: string; categoryName?: string }[];
}) {
  const router = useRouter();
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [mode, setMode] = useState<"upload" | "blank">(initialMode);
  const { isFullscreen, isFallbackFullscreen, toggleFullscreen } =
    useFullscreenSurface(rootRef);
  const [title, setTitle] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function handleCreateBlank(event: React.FormEvent) {
    event.preventDefault();
    if (!title.trim()) return;
    setError(null);

    startTransition(async () => {
      if (isPreviewMode) {
        router.push("/admin/modules/00000000-0000-4000-8000-000000001000/edit");
        return;
      }

      const result = await createModule({ title: title.trim() });
      if (!result.ok) {
        setError(result.message);
        return;
      }
      invalidateRenderedRoutes();
      router.push(`/admin/modules/${result.data.id}/edit`);
    });
  }

  return (
    <div
      ref={rootRef}
      className={`pq-editor-fullscreen-root space-y-5 ${isFallbackFullscreen ? "pq-fullscreen-fallback" : ""}`}
    >
      <div className="flex flex-wrap items-center justify-end gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void toggleFullscreen()}
            aria-label={isFullscreen ? "Exit fullscreen creation" : "Open module creation fullscreen"}
            title={isFullscreen ? "Exit fullscreen" : "Fullscreen creation"}
            className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-xl border border-[#c7ddb5] bg-white px-3 py-1.5 text-xs font-semibold text-[#245A1F] transition-colors hover:bg-[#EEF3E9] cursor-pointer"
          >
            {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
            <span className="hidden sm:inline">{isFullscreen ? "Exit Fullscreen" : "Fullscreen"}</span>
          </button>
          <button
            type="button"
            onClick={() => setMode("upload")}
            className={`inline-flex min-h-9 items-center justify-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
              mode === "upload"
                ? "bg-[#245A1F] text-white"
                : "border border-[#c7ddb5] bg-white text-[#245A1F] hover:bg-[#EEF3E9]"
            }`}
          >
            <Upload className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
            <span>Upload Document</span>
          </button>
          <button
            type="button"
            onClick={() => setMode("blank")}
            className={`inline-flex min-h-9 items-center justify-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
              mode === "blank"
                ? "bg-[#245A1F] text-white"
                : "border border-[#c7ddb5] bg-white text-[#245A1F] hover:bg-[#EEF3E9]"
            }`}
          >
            <BookOpen className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
            <span>Start Blank</span>
          </button>
        </div>
      </div>

      {mode === "upload" ? (
        <ModuleUploadWizard
          isPreviewMode={isPreviewMode}
          subjects={subjects}
          onClose={() => setMode("blank")}
        />
      ) : (
        <section className="rounded-3xl border border-[#ddead1] bg-white p-6 shadow-card sm:p-8">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#EEF3E9] text-[#245A1F]">
              <BookOpen className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
            </span>
            <div>
              <h1 className="text-lg font-bold text-[#0F2E12] sm:text-xl">Start from Scratch</h1>
              <p className="text-xs text-[#606F49] sm:text-sm">
                Create a structured module with sections and bolded key terms inside the rich-text editor.
              </p>
            </div>
          </div>

          <form onSubmit={handleCreateBlank} className="mt-6 max-w-xl space-y-4">
            <div>
              <label htmlFor="new-mod-title" className="block text-xs font-semibold text-[#4b6043] sm:text-sm">
                Module Title *
              </label>
              <input
                id="new-mod-title"
                type="text"
                required
                maxLength={160}
                placeholder="e.g. Theories of Personality"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                className="mt-1.5 min-h-11 w-full rounded-xl border border-[#c7ddb5] bg-white px-3.5 py-2.5 text-sm text-[#0F2E12] focus:border-[#245A1F] focus:outline-none focus:ring-2 focus:ring-[#245A1F]/15"
              />
            </div>

            {error && (
              <div role="alert" className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800">
                <AlertCircle className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={pending || !title.trim()}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#245A1F] px-5 py-2.5 text-sm font-semibold text-white transition-all duration-200 active:scale-[0.98] hover:bg-[#3F7A2E] disabled:opacity-45 cursor-pointer"
            >
              {pending && <Loader2 className="h-4 w-4 animate-spin" strokeWidth={2} aria-hidden="true" />}
              <span>Create Draft &amp; Open Editor</span>
              <ArrowRight className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
            </button>
          </form>
        </section>
      )}
    </div>
  );
}
