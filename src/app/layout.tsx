import type { Metadata, Viewport } from "next";
import { ThemeProvider } from "@/components/layout/ThemeProvider";
import { GlobalNavigationFeedback } from "@/components/ui/NavigationFeedback";
import { PostLoginLogoGate } from "@/components/ui/PsychQuestLogo";
import { Toaster } from "@/components/ui/Toaster";
import { DialogHost } from "@/components/ui/Dialog";
import "./globals.css";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#0F2E12",
};

export const metadata: Metadata = {
  title: {
    default: "PSY E4 · College of Arts & Sciences",
    template: "%s · PSY E4",
  },
  description:
    "Mobile-first academic psychology study portal with interactive modules, Leitner spaced-repetition flashcards, weak-spot practice, and weekly timed challenges.",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "PSY E4",
  },
  icons: {
    icon: [
      { url: "/psychquest-logo.svg", type: "image/svg+xml" },
      { url: "/psychquest-logo.png", type: "image/png" },
    ],
    apple: "/psychquest-logo.png",
  },
};

const PRE_PAINT_INIT_SCRIPT = `(function(){try{var d=document.documentElement;var t=localStorage.getItem("psychquest-theme-dark");if(t==="true"){d.classList.add("dark");d.style.colorScheme="dark";}else{d.classList.remove("dark");d.style.colorScheme="light";}var p=location.pathname||"/";var isAuth=/^\\/(login|signup|forgot-password|reset-password)(\\/|$)/.test(p);if(isAuth){sessionStorage.removeItem("pq_login_session_animated");d.removeAttribute("data-pq-logo-gate");}else{var hasCookie=document.cookie.indexOf("pq_post_login_logo=1")!==-1;var hasPending=sessionStorage.getItem("pq_post_login_logo")!==null;var animated=sessionStorage.getItem("pq_login_session_animated")==="1";var rm=window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches;if(!rm&&(hasCookie||hasPending||!animated)){d.dataset.pqLogoGate="1";}}}catch(e){}})();`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className="w-full max-w-full overflow-x-clip"
    >
      <head>
        <script
          dangerouslySetInnerHTML={{ __html: PRE_PAINT_INIT_SCRIPT }}
        />
      </head>
      <body suppressHydrationWarning className="min-h-dvh w-full max-w-full overflow-x-clip bg-[#F3F6F0] text-[#0F2E12] antialiased selection:bg-[#A9C78B] selection:text-[#0F2E12]">
        <ThemeProvider>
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
