import { PsychQuestLogoMark } from "@/components/ui/PsychQuestLogo";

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
          <PsychQuestLogoMark size="xs" tone="on-light" />
          <p className="font-medium text-[#4b6043]">
            2026 PSY E4 / College of Arts &amp; Sciences
          </p>
        </div>
        <p className="text-[11px] text-[#728359]">
          Department of Psychology Academic Study Portal
        </p>
      </div>
    </footer>
  );
}
