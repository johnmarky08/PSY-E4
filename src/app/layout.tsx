import type { Metadata, Viewport } from "next";
import { ThemeProvider } from "@/components/layout/ThemeProvider";
import { Toaster } from "@/components/ui/Toaster";
import "./globals.css";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#0F2E12",
};

export const metadata: Metadata = {
  title: {
    default: "PsychQuest · College of Arts & Sciences",
    template: "%s · PsychQuest",
  },
  description:
    "Mobile-first academic psychology study portal with interactive modules, Leitner spaced-repetition flashcards, weak-spot practice, and weekly timed challenges.",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "PsychQuest",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning className="w-full max-w-full overflow-x-clip">
      <body className="min-h-dvh w-full max-w-full overflow-x-clip bg-[#F3F6F0] text-[#0F2E12] antialiased selection:bg-[#A9C78B] selection:text-[#0F2E12]">
        <ThemeProvider>
          {children}
          <Toaster />
        </ThemeProvider>
      </body>
    </html>
  );
}
