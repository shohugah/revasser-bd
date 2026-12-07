"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

// Google Analytics, on the shop only (never the admin). It is not started on an address that
// carries an order number, so order numbers never reach Google.
export function Analytics({ id }: { id: string }) {
  const path = usePathname();
  useEffect(() => {
    if (document.getElementById("ga-tag") || new URLSearchParams(window.location.search).has("ref")) return;
    const w = window as unknown as { dataLayer: unknown[] };
    w.dataLayer = w.dataLayer || [];
    function gtag() {
      // gtag.js reads the arguments object itself, not an array.
      w.dataLayer.push(arguments);
    }
    const send = gtag as unknown as (...args: unknown[]) => void;
    send("js", new Date());
    send("config", id, { allow_google_signals: false, allow_ad_personalization_signals: false });
    const tag = document.createElement("script");
    tag.id = "ga-tag";
    tag.async = true;
    tag.src = `https://www.googletagmanager.com/gtag/js?id=${id}`;
    document.head.appendChild(tag);
  }, [id, path]);
  return null;
}
