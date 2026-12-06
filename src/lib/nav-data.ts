// Role-separated primary navigation definitions for PSY E4.
// Only top-level primary destinations belong in the main navigation bar.

export type PrimaryTab = {
  name: string;
  href: string;
  /** Prefixes that mark this tab active (exact match used for "/" and "/challenge/leaderboard"). */
  activeMatch: (pathname: string) => boolean;
};

/** Main navigation tabs visible to authenticated students (modeled on 4.webp). */
export const STUDENT_NAV_TABS: PrimaryTab[] = [
  {
    name: "Dashboard",
    href: "/",
    activeMatch: (pathname) => pathname === "/",
  },
  {
    name: "Study",
    href: "/study",
    activeMatch: (pathname) =>
      pathname === "/study" || pathname.startsWith("/study/"),
  },
  {
    name: "Practice",
    href: "/practice",
    activeMatch: (pathname) =>
      pathname === "/practice" || pathname.startsWith("/practice/"),
  },
  {
    name: "Challenges",
    href: "/challenge",
    activeMatch: (pathname) =>
      pathname === "/challenge" ||
      (pathname.startsWith("/challenge/") &&
        !pathname.startsWith("/challenge/leaderboard")),
  },
  {
    name: "Leaderboard",
    href: "/challenge/leaderboard",
    activeMatch: (pathname) => pathname.startsWith("/challenge/leaderboard"),
  },
];

/** User profile dropdown items (student account scope). */
export const STUDENT_ACCOUNT_LINKS = [
  { name: "Account Profile", href: "/account" },
  { name: "My Progress", href: "/account/progress" },
  { name: "Security & Session", href: "/account/security" },
] as const;

/**
 * Admin-only sidebar navigation inside `/admin/*`.
 * Never imported or rendered in student-facing views.
 */
export const ADMIN_SIDEBAR_LINKS = [
  { num: "01", name: "Overview", href: "/admin", exact: true },
  { num: "02", name: "Modules", href: "/admin/modules", exact: false },
  { num: "03", name: "Labels", href: "/admin/labels", exact: false },
  { num: "04", name: "Challenges", href: "/admin/challenges", exact: false },
  { num: "05", name: "Users", href: "/admin/users", exact: false },
  { num: "06", name: "Trash", href: "/admin/trash", exact: false },
  { num: "07", name: "Settings", href: "/admin/settings", exact: false },
  { num: "08", name: "Site Themes", href: "/admin/customize", exact: false },
  { num: "09", name: "Audit Log", href: "/admin/audit", exact: false },
] as const;

/** Contextual sub-tabs inside an Admin Module Editor workspace (`/admin/modules/[id]/*`). */
export const AdminModuleSubRoutes = (moduleId: string) => [
  { name: "Editor", link: `/admin/modules/${moduleId}/edit` },
  { name: "Questions", link: `/admin/modules/${moduleId}/questions` },
  { name: "Flashcards", link: `/admin/modules/${moduleId}/flashcards` },
  { name: "Preview", link: `/admin/modules/${moduleId}/preview` },
  { name: "Missed Report", link: `/admin/modules/${moduleId}/report` },
];
