"use client";

import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";

// Cloudflare Turnstile. Most shoppers never see it; a few are asked to tick a box.
const SCRIPT = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

type Turnstile = {
  render: (el: HTMLElement, options: Record<string, unknown>) => string;
  reset: (id: string) => void;
  remove: (id: string) => void;
};
declare global {
  interface Window {
    turnstile?: Turnstile;
  }
}

export type RobotCheckHandle = { reset: () => void };

/** Calls onToken with a fresh pass, or "" while there is none. Call reset() after every order attempt. */
export const RobotCheck = forwardRef<RobotCheckHandle, { siteKey: string; onToken: (token: string) => void }>(function RobotCheck({ siteKey, onToken }, ref) {
  const box = useRef<HTMLDivElement>(null);
  const widget = useRef<string | null>(null);
  const report = useRef(onToken);
  report.current = onToken;

  useImperativeHandle(ref, () => ({
    reset() {
      report.current("");
      if (widget.current && window.turnstile) window.turnstile.reset(widget.current);
    },
  }));

  useEffect(() => {
    if (!siteKey || !box.current) return;
    let gone = false;
    const draw = () => {
      if (gone || !box.current || !window.turnstile || widget.current) return;
      widget.current = window.turnstile.render(box.current, {
        sitekey: siteKey,
        action: "checkout",
        appearance: "interaction-only",
        size: "flexible",
        callback: (token: string) => report.current(token),
        "expired-callback": () => report.current(""),
        "error-callback": () => report.current(""),
      });
    };
    let script = document.querySelector<HTMLScriptElement>(`script[src="${SCRIPT}"]`);
    if (!script) {
      script = Object.assign(document.createElement("script"), { src: SCRIPT, async: true, defer: true });
      document.head.appendChild(script);
    }
    if (window.turnstile) draw();
    script.addEventListener("load", draw);
    return () => {
      gone = true;
      script?.removeEventListener("load", draw);
      if (widget.current && window.turnstile) window.turnstile.remove(widget.current);
      widget.current = null;
    };
  }, [siteKey]);

  if (!siteKey) return null;
  return <div ref={box} className="mt-4 min-h-0" aria-label="Security check" />;
});
