"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useLayoutEffect, useRef } from "react";

type Position = { y: number; disclosures: boolean[] };

function visibleMain() {
  // Next can keep the previously visited page mounted but hidden.
  return Array.from(document.querySelectorAll("main")).find((main) => main.getClientRects().length);
}

function restore(position: Position | undefined, fragment: string) {
  // The target of a menu link can arrive after the initial page shell.
  if (!position && fragment !== "#spending-chart-heading" && fragment !== "#terugbetalingen") return;
  const controller = new AbortController();
  const { signal } = controller;
  const stop = () => controller.abort();
  for (const event of ["pointerdown", "wheel", "keydown", "touchstart"]) {
    window.addEventListener(event, stop, { passive: true, signal });
  }

  // The dashboard streams in after the route changes. Respect manual scrolling
  // and stop as soon as the requested position fits the rendered document.
  const timeout = window.setTimeout(stop, 8000);
  signal.addEventListener("abort", () => window.clearTimeout(timeout));
  let ready = false;
  function apply() {
    if (signal.aborted) return;
    const main = visibleMain();
    const loading = Array.from(document.querySelectorAll("[data-page-loader]"))
      .some((loader) => loader.getClientRects().length);
    if (main && !loading) {
      if (!position) {
        const target = main.querySelector(fragment);
        if (target) {
          target.scrollIntoView({ behavior: "instant", block: "start" });
          return stop();
        }
        requestAnimationFrame(apply);
        return;
      }
      if (!ready) {
        main.querySelectorAll("details").forEach((details, index) => {
          if (index < position.disclosures.length) details.open = position.disclosures[index];
        });
        ready = true;
      } else {
        window.scrollTo({ top: position.y, behavior: "instant" });
        if (Math.abs(window.scrollY - position.y) <= 1) return stop();
      }
    }
    requestAnimationFrame(apply);
  }
  requestAnimationFrame(apply);
  return stop;
}

export function ReturnNavigation() {
  const pathname = usePathname();
  const params = useSearchParams();
  const destination = useRef<string | null>(null);
  const returnable = useRef<string | null>(null);

  useLayoutEffect(() => {
    function remember(event: MouseEvent) {
      if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey ||
        event.altKey || event.shiftKey || !(event.target instanceof Element)) return;
      const link = event.target.closest<HTMLAnchorElement>("a[href]");
      if (!link || link.hasAttribute("download") || (link.target && link.target !== "_self") ||
        link.origin !== location.origin || !/^\/protected(?:\/|$)/.test(link.pathname) ||
        link.pathname === location.pathname) return;

      const main = visibleMain();
      if (!main) return;
      destination.current = link.pathname;
      const position: Position = {
        y: window.scrollY,
        disclosures: Array.from(main.querySelectorAll("details"), (details) => details.open),
      };
      // Store only presentation state on this history entry, never form values.
      history.replaceState({ ...history.state, trackerPosition: position }, "");
    }

    function traverse(event: PopStateEvent) {
      destination.current = null;
      returnable.current = event.state?.trackerReturn ?? null;
    }

    document.addEventListener("click", remember, true);
    window.addEventListener("popstate", traverse, true);
    return () => {
      document.removeEventListener("click", remember, true);
      window.removeEventListener("popstate", traverse, true);
    };
  }, []);

  useLayoutEffect(() => {
    // A status redirect or toast may replace the URL on the same screen.
    if (destination.current === pathname || history.state?.trackerReturn === pathname) {
      returnable.current = pathname;
    }
    destination.current = null;
    if (returnable.current !== pathname) returnable.current = null;
    if (returnable.current && history.state?.trackerReturn !== pathname) {
      history.replaceState({ ...history.state, trackerReturn: pathname }, "");
    }
  }, [pathname, params]);

  useLayoutEffect(() => {
    const position: Position | undefined = history.state?.trackerPosition;
    return restore(position, location.hash);
  }, [pathname]);

  return null;
}
