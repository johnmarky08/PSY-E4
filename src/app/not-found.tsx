import Link from "next/link";

export default function NotFound() {
  return (
    <div className="flex min-h-dvh min-w-0 w-full max-w-full flex-col overflow-x-clip bg-[#F3F6F0] text-[#0F2E12]">
      <header className="w-full max-w-full border-b border-[#1D461E] bg-[#0F2E12] pt-[env(safe-area-inset-top)] text-white">
        <div className="mx-auto flex h-14 max-w-7xl items-center px-4 sm:h-16 sm:px-6 lg:px-8">
          <Link href="/" className="flex min-h-11 min-w-0 items-center gap-2.5">
            <span className="text-base font-bold tracking-[0.12em] text-white sm:text-lg">
              PSYCH
            </span>
            <span className="truncate text-[8.5px] font-medium uppercase tracking-[0.15em] text-[#B5C99A]">
              College of Arts &amp; Sciences
            </span>
          </Link>
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-10">
        <div className="w-full max-w-md rounded-3xl border border-[#ddead1] bg-white p-6 text-center shadow-card sm:p-8">
          <span className="inline-flex h-13 w-13 items-center justify-center rounded-2xl bg-[#ddead1] font-serif text-lg font-bold text-[#245A1F] sm:h-14 sm:w-14 sm:text-xl">
            404
          </span>
          <h1 className="mt-4 font-serif text-2xl font-bold text-[#0F2E12] sm:text-3xl">
            Page Not Found
          </h1>
          <div className="mx-auto my-3 h-1 w-12 rounded-full bg-[#3F7A2E]" />
          <p className="text-sm leading-relaxed text-[#4b6043]">
            The page you requested does not exist or is not available.
          </p>
          <div className="mt-6">
            <Link
              href="/"
              className="inline-flex min-h-12 w-full items-center justify-center rounded-full bg-[#245A1F] px-6 py-2.5 text-sm font-semibold text-white transition-colors active:scale-[0.98] hover:bg-[#3F7A2E] sm:w-auto"
            >
              ← Return to Dashboard
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
