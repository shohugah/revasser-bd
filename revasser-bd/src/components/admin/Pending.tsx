"use client";

import { useState } from "react";
import { useLinkStatus } from "next/link";
import { RefreshCw } from "lucide-react";

// Small browser pieces used on many admin screens. The menu loads this file first, so a screen
// never has to wait for it while it is starting up.

/** Put inside a Link: shows a small spinner while the sheet is being read for the next screen. */
export function Pending() {
  const { pending } = useLinkStatus();
  return pending ? <span role="status" aria-label="Loading" className="ml-2 inline-block h-3 w-3 shrink-0 animate-spin rounded-full border-2 border-current border-t-transparent" /> : null;
}

/** When the screen's data was read from the sheet, with a button to read it again. */
export function Freshness({ at }: { at: number }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  // Bangladesh time, the same on the server and in the browser.
  const time = new Date(at + 6 * 3_600_000).toISOString().slice(11, 16);

  async function refresh() {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/admin/refresh", { method: "POST" });
      if (res.status === 401) return window.location.assign("/admin/login");
      // A full reload, so that lists and forms start again from the new values.
      if (res.ok) return window.location.reload();
      setError((await res.json().catch(() => ({}))).error || "Could not refresh.");
    } catch {
      setError("No connection. Try again.");
    }
    setBusy(false);
  }

  return (
    <p className="print:hidden mt-1 flex flex-wrap items-center gap-x-3 text-sm text-[#50575e]">
      <span>Sheet read at {time}</span>
      <button type="button" onClick={refresh} disabled={busy} className="flex min-h-10 items-center gap-1.5 text-[#2271b1] underline disabled:opacity-50">
        <RefreshCw className={`h-4 w-4 ${busy ? "animate-spin" : ""}`} />
        Refresh
      </button>
      {error && <span role="alert" className="text-[#b32d2e]">{error}</span>}
    </p>
  );
}
