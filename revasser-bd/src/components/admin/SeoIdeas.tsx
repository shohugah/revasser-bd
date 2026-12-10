"use client";

import { useEffect, useState } from "react";
import type { PageSeo } from "@/lib/seo-pages";
import { card, errorBox, heading, input, note, okBox, primary, secondary } from "./ui";

export type Idea = { path: string; name: string; now: { title: string; description: string }; title: string; description: string; saved: PageSeo };
const SKIPPED = "rv-seo-skipped";

function Card({ idea, siteName, onDone }: { idea: Idea; siteName: string; onDone: (text: string) => void }) {
  const [title, setTitle] = useState(idea.title);
  const [description, setDescription] = useState(idea.description);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function approve() {
    setBusy(true);
    setError("");
    try {
      const next = { ...idea.saved, title: title.trim(), description: description.trim() };
      const res = await fetch("/api/admin/seo-pages", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ path: idea.path, expected: idea.saved, next }) });
      if (res.status === 401) return window.location.assign("/admin/login");
      const reply: { error?: string } = await res.json().catch(() => ({}));
      if (res.ok) return onDone(`Approved ${idea.name}. The website shows it in about 2–3 minutes.`);
      setError(reply.error || "The change was not saved.");
    } catch {
      setError("No connection. Reload the page to see what was saved.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <li className={`${card} grid gap-3 p-4`}>
      <div>
        <h2 className={heading}>{idea.name}</h2>
        <p className="text-xs text-adm-muted [overflow-wrap:anywhere]">{idea.path}</p>
      </div>
      <div className="rounded-ctl bg-adm-subtle p-3 text-sm">
        <p className="text-xs font-medium text-adm-muted">Now on Google</p>
        <p className="font-medium [overflow-wrap:anywhere]">{idea.now.title}</p>
        <p className="[overflow-wrap:anywhere]">{idea.now.description}</p>
      </div>
      <label className="text-sm font-medium">New title<span className={note}>{title.length} characters, then “| {siteName}”</span>
        <input className={input} value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} />
      </label>
      <label className="text-sm font-medium">New description<span className={note}>{description.length} characters</span>
        <textarea className={`${input} py-2`} rows={3} value={description} maxLength={300} onChange={(e) => setDescription(e.target.value)} />
      </label>
      {error && <p role="alert" className={errorBox}>{error}</p>}
      <div className="flex flex-wrap gap-2">
        <button type="button" className={primary} disabled={busy || !title.trim() || !description.trim()} onClick={approve}>{busy ? "Saving…" : "Approve"}</button>
        <button type="button" className={secondary} disabled={busy} onClick={() => onDone("")}>Skip</button>
      </div>
    </li>
  );
}

export function SeoIdeas({ ideas, siteName }: { ideas: Idea[]; siteName: string }) {
  const [gone, setGone] = useState<string[]>([]);
  const [message, setMessage] = useState("");
  // Skipped and approved drafts stay away in this browser while the same draft is on offer.
  const key = (i: Idea) => `${i.path} ${i.title}`;
  useEffect(() => {
    try { setGone(JSON.parse(localStorage.getItem(SKIPPED) ?? "[]")); } catch {}
  }, []);
  function done(idea: Idea, text: string) {
    const next = [...gone, key(idea)].slice(-200);
    setGone(next);
    setMessage(text);
    try { localStorage.setItem(SKIPPED, JSON.stringify(next)); } catch {}
  }
  const open = ideas.filter((i) => !gone.includes(key(i)));
  return (
    <>
      <p role="status" className={message ? `${okBox} mt-4 max-w-2xl` : "sr-only"}>{message}</p>
      {open.length ? (
        <ul className="mt-4 grid max-w-2xl gap-4">{open.map((i) => <Card key={i.path} idea={i} siteName={siteName} onDone={(text) => done(i, text)} />)}</ul>
      ) : (
        <p className="mt-4 text-sm">Nothing left to review today. New ideas arrive tomorrow.</p>
      )}
    </>
  );
}
