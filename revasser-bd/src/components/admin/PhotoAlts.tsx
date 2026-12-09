"use client";

import { useState } from "react";
import { MAX_ALT } from "@/lib/seo-rules";
import { input, primary } from "@/components/admin/ui";
import { useLeaveWarning } from "./useLeaveWarning";

const button = primary;

function Photo({ src, name, start }: { src: string; name: string; start: string }) {
  const [saved, setSaved] = useState(start);
  const [text, setText] = useState(start);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const changed = text.replace(/\s+/g, " ").trim() !== saved;
  useLeaveWarning(changed);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const next = text.replace(/\s+/g, " ").trim();
    setBusy(true);
    setMessage("");
    setError("");
    try {
      const res = await fetch("/api/admin/seo-extra", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind: "alt", src, expected: saved, next }) });
      if (res.status === 401) return window.location.assign("/admin/login");
      if (res.ok) {
        setSaved(next);
        setText(next);
        return setMessage("Saved. Live in about 2–3 minutes.");
      }
      setError((await res.json().catch(() => ({}))).error || "The change was not saved.");
    } catch {
      setError("No connection. Reload the page to see what was saved.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <li data-src={src} className="flex gap-3 p-3">
      <img src={src} alt="" loading="lazy" className="h-20 w-20 shrink-0 border border-adm-line object-cover" />
      <form onSubmit={save} noValidate className="min-w-0 flex-1">
        <label className="block text-sm">{name}
          <input value={text} onChange={(e) => { setText(e.target.value); setMessage(""); setError(""); }} maxLength={MAX_ALT} placeholder="What the photo shows" className={input} />
        </label>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <button disabled={busy || !changed} aria-label={`Save description of ${name}`} className={button}>{busy ? "Saving…" : "Save"}</button>
          <span role="status" className="text-sm text-adm-ok">{message}</span>
          {error && <span role="alert" className="text-sm text-adm-bad">{error}</span>}
        </div>
      </form>
    </li>
  );
}

export function PhotoAlts({ photos }: { photos: { src: string; name: string; alt: string }[] }) {
  const [missing, setMissing] = useState(false);
  const [find, setFind] = useState("");
  const wanted = find.trim().toLowerCase();
  const list = photos.filter((p) => (!missing || !p.alt) && p.name.toLowerCase().includes(wanted));
  return (
    <div className="mt-3 max-w-3xl">
      <label className="block text-sm">Find a photo by product name
        <input value={find} onChange={(e) => setFind(e.target.value)} className={input} />
      </label>
      <label className="flex min-h-11 items-center gap-2 text-sm">
        <input type="checkbox" checked={missing} onChange={(e) => setMissing(e.target.checked)} className="h-5 w-5" />
        Only photos without my own description
      </label>
      <ul aria-label="Photos" className="mt-2 divide-y divide-adm-line overflow-hidden rounded-card border border-adm-line bg-adm-surface shadow-card">
        {list.map((p) => <Photo key={p.src} src={p.src} name={p.name} start={p.alt} />)}
        {!list.length && <li className="p-4 text-sm text-adm-muted">No photo matches.</li>}
      </ul>
    </div>
  );
}
