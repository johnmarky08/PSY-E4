import type { Metadata, Viewport } from "next";
import { ThemeProvider } from "@/components/layout/ThemeProvider";
import { getActiveSiteTheme } from "@/lib/data/site-theme";
import { siteThemeCssVariables } from "@/lib/site-theme";
import { IS_PRODUCTION, IS_SUPABASE_CONFIGURED } from "@/lib/env";
import { GlobalNavigationFeedback } from "@/components/ui/NavigationFeedback";
import { PostLoginLogoGate } from "@/components/ui/PsyE4Logo";
import { Toaster } from "@/components/ui/Toaster";
import { DialogHost } from "@/components/ui/Dialog";
import { SITE_URL } from "@/lib/env";
import "./globals.css";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#0F2E12",
};

const SITE_TITLE = "PSY E4 · Bachelor of Science in Psychology";
const SITE_DESCRIPTION =
  "Read, Practice, and Master. Interactive psychology modules, spaced-repetition flashcards, weak-spot practice, and weekly timed challenges.";

export const metadata: Metadata = {
  // Resolves the generated /opengraph-image and /twitter-image to absolute URLs.
  metadataBase: new URL(SITE_URL),
  applicationName: "PSY E4",
  title: {
    default: SITE_TITLE,
    template: "%s · PSY E4",
  },
  description: SITE_DESCRIPTION,
  openGraph: {
    type: "website",
    siteName: "PSY E4",
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    locale: "en_PH",
  },
  twitter: {
    card: "summary_large_image",
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "PSY E4",
  },
  icons: {
    icon: [
      { url: "/psy-e4-logo.svg", type: "image/svg+xml" },
      { url: "/psy-e4-logo.png", type: "image/png" },
    ],
    apple: "/psy-e4-logo.png",
  },
};

const PRE_PAINT_INIT_SCRIPT = `(function(){try{var d=document.documentElement;var t=localStorage.getItem("psy-e4-theme-dark");if(t===null){t=localStorage.getItem("psychquest-theme-dark");}if(t==="true"){d.classList.add("dark");d.style.colorScheme="dark";}else{d.classList.remove("dark");d.style.colorScheme="light";}var p=location.pathname||"/";var isAuth=/^\\/(login|signup|forgot-password|reset-password)(\\/|$)/.test(p);if(isAuth){sessionStorage.removeItem("pq_login_session_animated");d.removeAttribute("data-pq-logo-gate");}else{var hasCookie=document.cookie.indexOf("pq_post_login_logo=1")!==-1;var hasPending=sessionStorage.getItem("pq_post_login_logo")!==null;var animated=sessionStorage.getItem("pq_login_session_animated")==="1";var rm=window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches;if(!rm&&(hasCookie||hasPending||!animated)){d.dataset.pqLogoGate="1";}}}catch(e){}})();`;

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const activeSiteTheme = await getActiveSiteTheme();

  return (
    <html
      lang="en"
      suppressHydrationWarning
      data-pq-site-theme="active"
      style={siteThemeCssVariables(activeSiteTheme)}
      className="w-full max-w-full overflow-x-clip"
    >
      <head>
        <script
          dangerouslySetInnerHTML={{ __html: PRE_PAINT_INIT_SCRIPT }}
        />
      </head>
      <body suppressHydrationWarning className="min-h-dvh w-full max-w-full overflow-x-clip bg-[#F3F6F0] text-[#0F2E12] antialiased selection:bg-[#A9C78B] selection:text-[#0F2E12]">
        <ThemeProvider
          initialSiteTheme={activeSiteTheme}
          allowLocalThemeOverride={!IS_PRODUCTION && !IS_SUPABASE_CONFIGURED}
        >
          <PostLoginLogoGate />
          <GlobalNavigationFeedback />
          <div data-pq-app-shell="" className="min-h-dvh w-full max-w-full">
            {children}
          </div>
          <Toaster />
          <DialogHost />
        </ThemeProvider>
      </body>
    </html>
  );
}
