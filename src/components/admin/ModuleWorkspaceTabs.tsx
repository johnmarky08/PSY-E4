import Link from "next/link";

export type ModuleWorkspaceTab = "content" | "questions" | "preview" | "report";

const TABS: { id: ModuleWorkspaceTab; label: string; path: string }[] = [
  { id: "content", label: "Module Content", path: "edit" },
  { id: "questions", label: "Questions & Flashcards", path: "questions" },
  { id: "preview", label: "Student Preview", path: "preview" },
  { id: "report", label: "Missed Terms", path: "report" },
];

/**
 * Sub-navigation inside a module workspace (shown on the dark header).
 * Phones: a 2×2 grid of equal pills, so labels never wrap out of line.
 * sm and up: one underlined row.
 */
export function ModuleWorkspaceTabs({
  moduleId,
  active,
}: {
  moduleId: string;
  active: ModuleWorkspaceTab;
}) {
  return (
    <nav
      aria-label="Module editor tabs"
      className="pq-module-workspace-tabs mt-6 grid grid-cols-2 gap-2 border-t border-[#245A1F]/70 pt-3 sm:flex sm:items-end sm:gap-5"
    >
      {TABS.map((tab) => {
        const isActive = tab.id === active;
        const className = `pq-module-workspace-tab flex min-h-10 min-w-0 items-center justify-center rounded-xl px-2 py-2 text-center text-xs leading-tight transition-colors sm:min-h-0 sm:shrink-0 sm:justify-start sm:whitespace-nowrap sm:rounded-none sm:border-b-2 sm:px-0 sm:pb-1.5 sm:pt-0 sm:text-sm ${
          isActive
            ? "bg-white/[0.16] font-semibold text-white ring-1 ring-[#87ab69] sm:border-[#87ab69] sm:bg-transparent sm:ring-0"
            : "bg-white/[0.07] font-medium text-[#CFE1B9] hover:bg-white/[0.12] hover:text-white sm:border-transparent sm:bg-transparent sm:text-[#A9C78B] sm:hover:bg-transparent"
        }`;
        return isActive ? (
          <span key={tab.id} aria-current="page" className={className}>
            {tab.label}
          </span>
        ) : (
          <Link key={tab.id} href={`/admin/modules/${moduleId}/${tab.path}`} className={`${className} cursor-pointer`}>
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
