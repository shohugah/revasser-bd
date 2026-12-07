"use client";

import { useState } from "react";
import { blockedProblem, redirectProblem, type Redirect } from "@/lib/seo-rules";

const input = "mt-1 min-h-11 w-full border border-[#8c8f94] bg-white px-3 text-base";
const note = "block text-xs text-[#646970]";
const primary = "min-h-11 border border-[#2271b1] bg-[#2271b1] px-4 text-sm text-white disabled:opacity-50";
const secondary = "min-h-11 border border-[#2271b1] bg-white px-4 text-sm text-[#2271b1] disabled:opacity-50";
const box = "mt-3 max-w-3xl border border-[#c3c4c7] bg-white p-3";

/** Saves a whole list, showing the result. The list on screen changes only when the save worked. */
function useList<T>(kind: "redirects" | "blocked", start: T[]) {
  const [list, setList] = useState(start);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");

  async function save(next: T[], message: string) {
    setBusy(true);
    setError("");
    setDone("");
    try {
      const res = await fetch("/api/admin/seo-extra", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind, expected: list, next }) });
      if (res.status === 401) window.location.assign("/admin/login");
      if (res.ok) {
        setList(next);
        setDone(`${message} The website changes in about 2–3 minutes.`);
        return true;
      }
      setError((await res.json().catch(() => ({}))).error || "The change was not saved.");
    } catch {
      setError("No connection. Reload the page to see what was saved.");
    } finally {
      setBusy(false);
    }
    return false;
  }
  return { list, busy, error, done, setError, save };
}

function Messages({ done, error }: { done: string; error: string }) {
  return (
    <>
      <p role="status" className={done ? "mt-2 border-l-4 border-l-[#00a32a] pl-3 text-sm" : "sr-only"}>{done}</p>
      {error && <p role="alert" className="mt-2 text-sm text-[#b32d2e]">{error}</p>}
    </>
  );
}

export function Redirects({ start, pages }: { start: Redirect[]; pages: string[] }) {
  const { list, busy, error, done, setError, save } = useList<Redirect>("redirects", start);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [permanent, setPermanent] = useState(false);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    const row = { from: from.trim(), to, permanent };
    const next = [...list, row];
    const problem = redirectProblem(next, pages);
    if (problem) return setError(problem);
    if (await save(next, `Added ${row.from}.`)) {
      setFrom("");
      setTo("");
      setPermanent(false);
    }
  }

  return (
    <div className={box}>
      {list.length ? (
        <ul aria-label="Redirects" className="divide-y divide-[#dcdcde]">
          {list.map((r) => (
            <li key={r.from} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
              <span className="min-w-0 [overflow-wrap:anywhere]">{r.from} → {r.to} <span className="text-[#646970]">({r.permanent ? "permanent" : "temporary"})</span></span>
              <button type="button" disabled={busy} onClick={() => save(list.filter((x) => x.from !== r.from), `Removed ${r.from}.`)} aria-label={`Remove redirect ${r.from}`} className={secondary}>Remove</button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-[#646970]">No redirects yet.</p>
      )}
      <form onSubmit={add} noValidate className="mt-3 grid gap-3 border-t border-[#dcdcde] pt-3">
        <label className="text-sm">Old address
          <input value={from} onChange={(e) => { setFrom(e.target.value); setError(""); }} placeholder="/products/old-name" autoCapitalize="none" spellCheck={false} className={input} />
        </label>
        <label className="text-sm">Send visitors to
          <select value={to} onChange={(e) => { setTo(e.target.value); setError(""); }} className={input}>
            <option value="">Choose a page</option>
            {pages.map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
        </label>
        <label className="flex min-h-11 items-center gap-2 text-sm">
          <input type="checkbox" checked={permanent} onChange={(e) => setPermanent(e.target.checked)} className="h-5 w-5" />
          Permanent (browsers remember it, so use only when sure)
        </label>
        <div><button disabled={busy || !from.trim() || !to} className={primary}>{busy ? "Saving…" : "Add redirect"}</button></div>
      </form>
      <Messages done={done} error={error} />
    </div>
  );
}

export function Blocked({ start, pages }: { start: string[]; pages: string[] }) {
  const { list, busy, error, done, setError, save } = useList<string>("blocked", start);
  const [path, setPath] = useState("");

  async function add(e: React.FormEvent) {
    e.preventDefault();
    const next = [...list, path.trim()];
    const problem = blockedProblem(next, pages);
    if (problem) return setError(problem);
    if (await save(next, `Blocked ${path.trim()}.`)) setPath("");
  }

  return (
    <div className={box}>
      <pre aria-label="robots.txt" className="overflow-x-auto bg-[#f6f7f7] p-2 text-xs">{["User-Agent: *", "Allow: /", "Disallow: /api/", "Disallow: /admin", ...list.map((p) => `Disallow: ${p}`)].join("\n")}</pre>
      {list.map((p) => (
        <p key={p} className="mt-2 flex flex-wrap items-center justify-between gap-2 text-sm">
          <span className="[overflow-wrap:anywhere]">{p}</span>
          <button type="button" disabled={busy} onClick={() => save(list.filter((x) => x !== p), `Unblocked ${p}.`)} aria-label={`Unblock ${p}`} className={secondary}>Unblock</button>
        </p>
      ))}
      <form onSubmit={add} noValidate className="mt-3 flex flex-wrap items-end gap-2 border-t border-[#dcdcde] pt-3">
        <label className="min-w-0 flex-1 basis-52 text-sm">Address to block
          <input value={path} onChange={(e) => { setPath(e.target.value); setError(""); }} placeholder="/private-page" autoCapitalize="none" spellCheck={false} className={input} />
        </label>
        <button disabled={busy || !path.trim()} className={primary}>{busy ? "Saving…" : "Block"}</button>
      </form>
      <span className={`mt-2 ${note}`}>Most shops need nothing here. Pages, products and photos cannot be blocked.</span>
      <Messages done={done} error={error} />
    </div>
  );
}
