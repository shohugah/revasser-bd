"use client";

import { useEffect, useState } from "react";

const EVERY = 3 * 60_000;

/** Orders waiting to be confirmed. Checked on each screen and every few minutes while the tab is open. */
export function useOrderAlerts(on: boolean, path: string) {
  const [pending, setPending] = useState(0);
  useEffect(() => {
    if (!on) return;
    let gone = false;
    const check = async () => {
      if (document.hidden) return;
      try {
        const res = await fetch("/api/admin/alerts", { cache: "no-store" });
        // A failed check keeps the last number rather than showing a false zero.
        if (res.ok && !gone) setPending((await res.json()).pending);
      } catch {}
    };
    // Waits a moment so it never slows the screen that is opening.
    const first = setTimeout(check, 1500);
    const timer = setInterval(check, EVERY);
    document.addEventListener("visibilitychange", check);
    return () => {
      gone = true;
      clearTimeout(first);
      clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
    };
  }, [on, path]);
  // The tab's title shows the number too, so it is seen while working elsewhere.
  useEffect(() => {
    const plain = document.title.replace(/^\(\d+\) /, "");
    document.title = pending ? `(${pending}) ${plain}` : plain;
  }, [pending, path]);
  return pending;
}
