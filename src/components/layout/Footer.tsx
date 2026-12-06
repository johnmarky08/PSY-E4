import { PsyE4LogoMark } from "@/components/ui/PsyE4Logo";

export function Footer({
  hasMobileBottomNav = true,
}: {
  hasMobileBottomNav?: boolean;
}) {
  return (
    <footer
      className={`border-t border-[#ddead1] bg-[#EEF3E9] pt-4 text-xs text-[#606F49] ${
        hasMobileBottomNav
          ? "pb-[calc(4.75rem+env(safe-area-inset-bottom))] md:pb-5"
          : "pb-[calc(1.25rem+env(safe-area-inset-bottom))] md:pb-5"
      }`}
    >
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-4 text-center sm:flex-row sm:px-6 sm:text-left lg:px-8">
        <div className="group inline-flex items-center gap-2">
          <PsyE4LogoMark size="xs" tone="on-light" />
          <p className="leading-tight">
            <span className="font-bold tracking-[0.06em] text-[#245A1F]">
              PSY E4
            </span>
            <span className="mx-1.5 text-[#A9C78B]" aria-hidden="true">
              ·
            </span>
            <span className="font-medium text-[#4b6043]">
              Read, practice, and master
            </span>
          </p>
        </div>
        <p className="text-[11px] text-[#728359]">
          &copy; 2026 Bachelor of Science in Psychology
        </p>
      </div>
    </footer>
  );
}
