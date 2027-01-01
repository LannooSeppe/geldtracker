"use client";

import { useEffect, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { useRouter } from "next/navigation";

export function Device({ id }: { id: string }) {
  const [masked, mask] = useState(false),
    [offline, setOffline] = useState(false);
  const router = useRouter();
  useEffect(() => {
    if ("serviceWorker" in navigator)
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    const network = () => setOffline(!navigator.onLine);
    const controller = new AbortController(),
      { signal } = controller;
    network();
    window.addEventListener("offline", network, { signal });
    window.addEventListener("online", network, { signal });
    try {
      mask(localStorage.getItem("gt.mask") === "1");
    } catch {}
    // The screen code was removed, so clear what older versions stored on this device.
    try {
      localStorage.removeItem("gt.screen." + id);
    } catch {}
    let start:
      { x: number; y: number; row: Element | null; top: boolean } | undefined;
    window.addEventListener(
      "touchstart",
      (e) => {
        const t = e.touches[0];
        start = undefined;
        if (
          e.touches.length !== 1 ||
          !(e.target instanceof Element) ||
          e.target.closest("dialog,input,textarea,button,select,a")
        )
          return;
        start = {
          x: t.clientX,
          y: t.clientY,
          row: e.target.closest("[data-swipe]"),
          top: window.scrollY === 0,
        };
      },
      { passive: true, signal },
    );
    window.addEventListener(
      "touchend",
      (e) => {
        if (!start) return;
        const t = e.changedTouches[0],
          x = t.clientX - start.x,
          y = t.clientY - start.y;
        if (start.row && x < -85 && Math.abs(y) < 35)
          start.row
            .querySelector<HTMLAnchorElement>("a[href$='/edit']")
            ?.click();
        if (
          start.top &&
          y > 115 &&
          Math.abs(x) < 40 &&
          navigator.onLine &&
          !document.querySelector("main input:focus")
        )
          router.refresh();
        start = undefined;
      },
      { passive: true, signal },
    );
    return () => controller.abort();
  }, [id, router]);
  useEffect(() => {
    if (!masked) return;
    const mark = (node: Node) => {
      if (node.nodeType === 3 && node.textContent?.includes("€"))
        node.parentElement?.setAttribute("data-money", "");
      else if (node instanceof Element) {
        const walk = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
        while (walk.nextNode()) mark(walk.currentNode);
      }
    };
    mark(document.body);
    const observer = new MutationObserver((records) =>
      records.forEach((r) =>
        r.type === "characterData"
          ? mark(r.target)
          : r.addedNodes.forEach(mark),
      ),
    );
    observer.observe(document.body, {
      subtree: true,
      childList: true,
      characterData: true,
    });
    document.body.classList.add("gt-private");
    return () => {
      observer.disconnect();
      document.body.classList.remove("gt-private");
    };
  }, [masked]);
  return (
    <>
      <button
        className="grid size-11 shrink-0 place-items-center rounded-xl border hover:bg-accent"
        aria-label={masked ? "Bedragen tonen" : "Bedragen verbergen"}
        aria-pressed={masked}
        onClick={() => {
          mask(!masked);
          try {
            localStorage.setItem("gt.mask", masked ? "0" : "1");
          } catch {}
        }}
      >
        {masked ? <EyeOff size={18} /> : <Eye size={18} />}
      </button>
      {offline && (
        <a
          href="/offline.html"
          className="fixed inset-x-3 top-2 z-50 mx-auto max-w-sm rounded-xl bg-primary p-3 text-center text-sm font-semibold text-primary-foreground"
        >
          Geen verbinding · Offline boeken →
        </a>
      )}
    </>
  );
}
