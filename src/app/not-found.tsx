import Link from "next/link";
import { ArrowLeft, Brain, Compass } from "lucide-react";

export default function NotFound() {
  return (
    <div className="flex min-h-dvh min-w-0 w-full max-w-full flex-col overflow-x-clip bg-[#F4F7F1] text-[#0F2E12]">
      <header className="w-full max-w-full border-b border-white/10 bg-[#0F2E12] pt-[env(safe-area-inset-top)] text-white">
        <div className="mx-auto flex min-h-14 max-w-7xl items-center px-3.5 py-1.5 sm:h-16 sm:px-6 sm:py-0 lg:px-8">
          <Link href="/" className="flex min-h-11 min-w-0 items-center gap-2.5 cursor-pointer">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-[#163B19] text-[#DCEBCA] sm:h-9 sm:w-9">
              <Brain className="h-4 w-4 sm:h-5 sm:w-5" strokeWidth={1.85} aria-hidden="true" />
            </span>
            <span className="min-w-0 leading-tight">
              <span className="block text-[13.5px] font-bold tracking-[0.04em] text-white sm:text-lg sm:tracking-[0.06em]">
                PSY E4
              </span>
              <span className="mt-0.5 block text-[8px] font-medium uppercase leading-tight tracking-[0.02em] text-[#B5C99A] sm:text-[9px] sm:tracking-[0.12em]">
                Bachelor of Science in Psychology
              </span>
            </span>
          </Link>
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-10">
        <div className="w-full max-w-md rounded-3xl border border-[#ddead1] bg-white p-6 text-center shadow-card sm:p-8">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-[#c7ddb5] bg-[#EEF3E9] text-[#245A1F]">
            <Compass className="h-5 w-5" strokeWidth={1.9} aria-hidden="true" />
          </span>
          <p className="mt-4 text-xs font-bold uppercase tracking-wider text-[#3F7A2E]">
            Error 404
          </p>
          <h1 className="mt-1 text-xl font-bold text-[#0F2E12] sm:text-2xl">
            Page Not Found
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[#606F49]">
            The page you requested does not exist or is not available.
          </p>
          <div className="mt-6">
            <Link
              href="/"
              className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#245A1F] px-5 py-2.5 text-sm font-semibold text-white transition-all duration-200 active:scale-[0.98] hover:bg-[#3F7A2E] sm:w-auto cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
              <span>Return to Dashboard</span>
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
