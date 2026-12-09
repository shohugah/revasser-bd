"use client";

import { useEffect, useId } from "react";

// Forms on this page that have changes not yet saved. One shared list, so leaving asks once even when
// several forms (photo descriptions, stock rows) are unsaved.
const unsaved = new Set<string>();
export const LEAVE_MESSAGE = "You have changes that are not saved. Leave this page and lose them?";

function beforeUnload(e: BeforeUnloadEvent) {
  // Closing the tab, reloading or typing a new address: the browser shows its own question.
  e.preventDefault();
  e.returnValue = "";
}

function click(e: MouseEvent) {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const link = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
  if (!link || (link.target && link.target !== "_self") || link.hasAttribute("download")) return;
  const to = new URL(link.href, window.location.href);
  // Other websites unload this page, so the browser's own question covers them.
  if (to.origin !== window.location.origin) return;
  // A link to a spot on this same page loses nothing.
  if (to.pathname === window.location.pathname && to.search === window.location.search) return;
  if (!window.confirm(LEAVE_MESSAGE)) {
    // Stop the link before the page's own navigation sees the click.
    e.preventDefault();
    e.stopPropagation();
  }
}

function sync() {
  if (unsaved.size) {
    window.addEventListener("beforeunload", beforeUnload);
    document.addEventListener("click", click, true);
  } else {
    window.removeEventListener("beforeunload", beforeUnload);
    document.removeEventListener("click", click, true);
  }
}

/** Asks before leaving the page while `dirty` is true. */
export function useLeaveWarning(dirty: boolean) {
  const id = useId();
  useEffect(() => {
    if (!dirty) return;
    unsaved.add(id);
    sync();
    return () => {
      unsaved.delete(id);
      sync();
    };
  }, [dirty, id]);
}
