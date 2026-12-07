"use client";

import { useState } from "react";
import { cleanMeta, PAGE_LIMITS, PAGE_SHOWN, pageSeoProblem, pageSeoSame, type PageSeo } from "@/lib/seo-pages";

const input = "mt-1 min-h-11 w-full border border-[#8c8f94] bg-white px-3 text-base";
const note = "block text-xs text-[#646970]";
const primary = "min-h-11 border border-[#2271b1] bg-[#2271b1] px-4 text-sm text-white disabled:opacity-50";
const secondary = "min-h-11 border border-[#2271b1] bg-white px-4 text-sm text-[#2271b1] disabled:opacity-50";

export type PageEntry = { path: string; kind: string; name: string; autoTitle: string; autoDescription: string; listed: boolean; custom: PageSeo };

const cut = (text: string, max: number) => (text.length > max ? `${text.slice(0, max).trimEnd()}…` : text);

function Editor({ page, siteName, onSaved, onClose }: { page: PageEntry; siteName: string; onSaved: (value: PageSeo, message: string) => void; onClose: () => void }) {
  const [saved, setSaved] = useState(page.custom);
  const [form, setForm] = useState(page.custom);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const changed = !pageSeoSame(saved, { title: form.title.trim(), description: form.description.trim() });
  const title = `${form.title.trim() || page.autoTitle} | ${siteName}`;
  const description = cleanMeta(form.description.trim() || page.autoDescription);

  const edit = (key: keyof PageSeo) => (e: { target: { value: string } }) => {
    setForm({ ...form, [key]: e.target.value.replace(/[\r\n\t]+/g, " ") });
    setError("");
  };

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const problem = pageSeoProblem(form);
    if (problem) return setError(problem);
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/admin/seo-pages", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ path: page.path, expected: saved, next: form }) });
      if (res.status === 401) return window.location.assign("/admin/login");
      const reply: { error?: string; value?: PageSeo } = await res.json().catch(() => ({}));
      if (res.ok && reply.value) return onSaved(reply.value, `Saved ${page.name}. The website shows the change in about 2–3 minutes.`);
      if (reply.value) {
        setSaved(reply.value);
        setForm(reply.value);
      }
      setError(reply.error || "The change was not saved.");
    } catch {
      setError("No connection. Reload the page to see what was saved.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={save} noValidate className="grid gap-3 p-3">
      <h3 className="text-base font-semibold [font-family:inherit]">{page.name} <span className="text-sm font-normal text-[#646970] [overflow-wrap:anywhere]">{page.path}</span></h3>
      <label className="text-sm">Page title
        <input value={form.title} onChange={edit("title")} maxLength={PAGE_LIMITS.title} placeholder={page.autoTitle} className={input} />
        <span className={note}>{title.length} characters with “| {siteName}”. Google shows about {PAGE_SHOWN.title}. Empty uses the automatic title.</span>
      </label>
      <label className="text-sm">Page description
        <textarea value={form.description} onChange={edit("description")} maxLength={PAGE_LIMITS.description} rows={3} placeholder={cleanMeta(page.autoDescription)} className={`${input} py-2`} />
        <span className={note}>{form.description.trim().length} characters. Google shows about {PAGE_SHOWN.description}. Empty uses the automatic text.</span>
      </label>
      <figure>
        <figcaption className={note}>Roughly how it looks on Google</figcaption>
        <div data-testid="page-preview" className="mt-1 border border-[#dcdcde] p-3">
          <p className="text-xs text-[#4d5156] [overflow-wrap:anywhere]">www.revasserbd.shop{page.path}</p>
          <p className="[overflow-wrap:anywhere] text-lg leading-snug text-[#1a0dab]">{cut(title, PAGE_SHOWN.title)}</p>
          <p className="mt-1 [overflow-wrap:anywhere] text-sm text-[#4d5156]">{description}</p>
        </div>
      </figure>
      {error && <p role="alert" className="text-sm text-[#b32d2e]">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <button disabled={busy || !changed} className={primary}>{busy ? "Saving…" : "Save page"}</button>
        {(form.title || form.description) && <button type="button" disabled={busy} onClick={() => { setForm({ title: "", description: "" }); setError(""); }} className={secondary}>Use automatic text</button>}
        <button type="button" disabled={busy} onClick={onClose} className={secondary}>Close</button>
      </div>
    </form>
  );
}

export function SeoPages({ start, siteName }: { start: PageEntry[]; siteName: string }) {
  const [pages, setPages] = useState(start);
  const [open, setOpen] = useState("");
  const [find, setFind] = useState("");
  const [done, setDone] = useState("");
  const wanted = find.trim().toLowerCase();
  const list = wanted ? pages.filter((p) => `${p.name} ${p.path} ${p.kind}`.toLowerCase().includes(wanted)) : pages;

  return (
    <div className="mt-3 max-w-3xl">
      <label className="block text-sm">Find a page
        <input value={find} onChange={(e) => setFind(e.target.value)} className={input} />
      </label>
      <p role="status" className={done ? "mt-3 border border-[#c3c4c7] border-l-4 border-l-[#00a32a] bg-white p-3 text-sm" : "sr-only"}>{done}</p>
      <ul aria-label="Pages" className="mt-3 divide-y divide-[#dcdcde] border border-[#c3c4c7] bg-white">
        {list.map((p) => (
          <li key={p.path} data-path={p.path}>
            {open === p.path ? (
              <Editor
                page={p}
                siteName={siteName}
                onClose={() => setOpen("")}
                onSaved={(value, message) => {
                  setPages((all) => all.map((x) => (x.path === p.path ? { ...x, custom: value } : x)));
                  setOpen("");
                  setDone(message);
                }}
              />
            ) : (
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 p-3">
                <span className="min-w-0 flex-1 basis-60">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="break-words font-semibold">{p.name}</span>
                    <span className="bg-[#f0f0f1] px-2 py-0.5 text-xs text-[#50575e]">{p.kind}</span>
                    {(p.custom.title || p.custom.description) && <span className="bg-[#edfaef] px-2 py-0.5 text-xs text-[#007017]">Your text</span>}
                    {!p.listed && <span className="bg-[#fcf9e8] px-2 py-0.5 text-xs text-[#8a5700]">Hidden from Google</span>}
                  </span>
                  <span className="mt-1 block text-xs text-[#646970] [overflow-wrap:anywhere]">{p.path}</span>
                  <span className="mt-1 block text-sm text-[#50575e] [overflow-wrap:anywhere]">{p.custom.title || p.autoTitle}</span>
                </span>
                <button type="button" onClick={() => { setOpen(p.path); setDone(""); }} aria-label={`Edit SEO for ${p.name}`} className={secondary}>Edit</button>
              </div>
            )}
          </li>
        ))}
        {!list.length && <li className="p-4 text-sm text-[#646970]">No page matches.</li>}
      </ul>
    </div>
  );
}
