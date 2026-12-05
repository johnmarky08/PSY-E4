"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { dialog } from "@/components/ui/Dialog";

type Options = {
  title?: string;
  message?: string;
};

/**
 * Warn before leaving a page with unsaved changes:
 * - in-app link clicks (nav, tabs, any <a>) -> app-styled confirm modal
 * - browser Back / Forward                  -> app-styled confirm modal
 * - tab close / reload / external links     -> the browser's native prompt
 *   (browsers do not allow custom UI there)
 * Links can opt out with `data-skip-unsaved-guard`.
 */
export function useUnsavedChangesGuard(when: boolean, options: Options = {}) {
  const router = useRouter();
  const whenRef = useRef(when);
  const leavingRef = useRef(false);
  const askingRef = useRef(false);
  const armedRef = useRef(false);
  const optionsRef = useRef(options);

  useEffect(() => {
    whenRef.current = when;
    optionsRef.current = options;
  });

  const ask = async () => {
    if (askingRef.current) return false;
    askingRef.current = true;
    try {
      return await dialog.confirm({
        title: optionsRef.current.title ?? "Leave Without Saving?",
        message:
          optionsRef.current.message ??
          "You have unsaved changes on this page. If you leave now, they will be lost.",
        confirmLabel: "Leave Page",
        cancelLabel: "Stay and Keep Editing",
        tone: "warning",
      });
    } finally {
      askingRef.current = false;
    }
  };

  // Tab close / reload / navigation to another site.
  useEffect(() => {
    if (!when) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (leavingRef.current) return;
      e.preventDefault();
      e.returnValue = ""; // required by some browsers to show the prompt
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [when]);

  // In-app link clicks. Window capture runs before Next's <Link> handler and
  // the global navigation-feedback listener, so a cancelled click goes nowhere.
  useEffect(() => {
    if (!when) return;
    const onClick = (e: MouseEvent) => {
      if (leavingRef.current || e.defaultPrevented) return;
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; // new tab/window
      const anchor = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!anchor) return;
      if ((anchor.target && anchor.target !== "_self") || anchor.hasAttribute("download")) return;
      if (anchor.hasAttribute("data-skip-unsaved-guard")) return;
      let url: URL;
      try {
        url = new URL(anchor.href, window.location.href);
      } catch {
        return;
      }
      if (url.origin !== window.location.origin) return; // beforeunload covers it
      if (url.pathname === window.location.pathname && url.search === window.location.search) return; // same page / #hash

      e.preventDefault();
      e.stopImmediatePropagation();
      void ask().then((ok) => {
        if (!ok) return;
        leavingRef.current = true;
        router.push(url.pathname + url.search + url.hash);
      });
    };
    window.addEventListener("click", onClick, true);
    return () => window.removeEventListener("click", onClick, true);
  }, [when, router]);

  // Back / Forward: once there are unsaved changes, push a same-URL sentinel
  // entry, so a Back press lands on this same page and can be confirmed first.
  useEffect(() => {
    if (!when || armedRef.current) return;
    armedRef.current = true;
    window.history.pushState(window.history.state, "", window.location.href);
  }, [when]);

  // The listener lives as long as the page, so the sentinel is always handled
  // (even after a save turns the guard off).
  useEffect(() => {
    const onPopState = () => {
      if (!armedRef.current || leavingRef.current) return;
      if (!whenRef.current) {
        // Saved since arming: honour the Back press (skip past the sentinel).
        armedRef.current = false;
        window.history.back();
        return;
      }
      // Re-arm so we stay put while asking.
      window.history.pushState(window.history.state, "", window.location.href);
      void ask().then((ok) => {
        if (!ok) return;
        leavingRef.current = true;
        window.history.go(-2); // past the sentinel and this page
      });
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);
}
