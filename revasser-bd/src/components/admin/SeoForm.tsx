"use client";

import { useState } from "react";
import { SEO_LIMITS, SEO_SHOWN, seoChanged, seoProblem, seoTidy, type SeoText } from "@/lib/seo-edit";

const input = "mt-1 min-h-11 w-full border border-[#8c8f94] bg-white px-3 text-base";
const panel = "grid gap-3 border border-[#c3c4c7] bg-white p-4";
const heading = "text-base font-semibold [font-family:inherit]";
const note = "block text-xs text-[#646970]";

const cut = (text: string, max: number) => (text.length > max ? `${text.slice(0, max).trimEnd()}…` : text);

export function SeoForm({ start, image }: { start: SeoText; image: string }) {
  const [saved, setSaved] = useState(start);
  const [form, setForm] = useState(start);
  const [done, setDone] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const next = seoTidy(saved, form);
  const changed = seoChanged(saved, next);

  const edit = (key: keyof SeoText) => (e: { target: { value: string } }) => {
    // Pasted line breaks become spaces: each of these is one line on Google.
    setForm({ ...form, [key]: e.target.value.replace(/[\r\n\t]+/g, " ") });
    setDone("");
    setError("");
  };
  const reset = (s: SeoText) => { setSaved(s); setForm(s); };

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setDone("");
    const problem = seoProblem(next, changed);
    if (problem) return setError(problem);
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/admin/seo", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ expected: saved, next }) });
      if (res.status === 401) return window.location.assign("/admin/login");
      const reply: { error?: string; seo?: SeoText } = await res.json().catch(() => ({}));
      if (res.ok && reply.seo) {
        reset(reply.seo);
        return setDone("Saved. The website shows the change in about 2 minutes. Google and Facebook can take days to notice.");
      }
      if (reply.seo) reset(reply.seo);
      setError(reply.error || "The change was not saved.");
    } catch {
      setError("No connection. Reload the page to see what was saved.");
    } finally {
      setBusy(false);
    }
  }

  const count = (key: keyof SeoText) => {
    const shown = key === "shareText" ? 0 : SEO_SHOWN[key];
    return (
      <span className={note}>
        {form[key].length} of {SEO_LIMITS[key]} characters.
        {shown > 0 && (form[key].length > shown ? ` Google may cut it off after about ${shown}.` : ` Google shows about ${shown}.`)}
      </span>
    );
  };

  return (
    <form onSubmit={save} noValidate className="mt-4 grid max-w-2xl gap-4">
      <section className={panel}>
        <h2 className={heading}>Google</h2>
        <label className="text-sm">Site title
          <input value={form.title} onChange={edit("title")} maxLength={SEO_LIMITS.title} className={input} />
          {count("title")}
        </label>
        <label className="text-sm">Google description
          <textarea value={form.description} onChange={edit("description")} maxLength={SEO_LIMITS.description} rows={3} className={`${input} py-2`} />
          {count("description")}
        </label>
        <figure>
          <figcaption className={note}>Roughly how it looks on Google</figcaption>
          <div data-testid="google-preview" className="mt-1 border border-[#dcdcde] p-3">
            <p className="text-xs text-[#4d5156]">www.revasserbd.shop</p>
            <p className="[overflow-wrap:anywhere] text-lg leading-snug text-[#1a0dab]">{cut(next.title, SEO_SHOWN.title)}</p>
            <p className="mt-1 [overflow-wrap:anywhere] text-sm text-[#4d5156]">{cut(next.description, SEO_SHOWN.description)}</p>
          </div>
        </figure>
      </section>

      <section className={panel}>
        <h2 className={heading}>Sharing your link</h2>
        <label className="text-sm">Text when shared
          <textarea value={form.shareText} onChange={edit("shareText")} maxLength={SEO_LIMITS.shareText} rows={2} className={`${input} py-2`} />
          {count("shareText")}
          <span className={note}>Empty uses the Google description.</span>
        </label>
        <figure>
          <figcaption className={note}>Roughly how it looks on Facebook or WhatsApp</figcaption>
          <div data-testid="share-preview" className="mt-1 max-w-sm border border-[#dcdcde]">
            <img src={image} alt="" className="aspect-[1200/630] w-full object-cover" />
            <div className="bg-[#f0f2f5] p-3">
              <p className="[overflow-wrap:anywhere] text-sm font-semibold">{next.title}</p>
              <p className="mt-1 [overflow-wrap:anywhere] text-xs text-[#65676b]">{next.shareText || next.description}</p>
            </div>
          </div>
        </figure>
      </section>

      <p role="status" className={done ? "border border-[#c3c4c7] border-l-4 border-l-[#00a32a] bg-white p-3 text-sm" : "sr-only"}>{done}</p>
      {error && <p role="alert" className="border border-[#c3c4c7] border-l-4 border-l-[#d63638] bg-white p-3 text-sm">{error}</p>}
      <div className="flex flex-wrap items-center gap-3">
        <button disabled={busy || !changed.length} className="min-h-11 border border-[#2271b1] bg-[#2271b1] px-4 text-sm text-white disabled:opacity-50">{busy ? "Saving…" : "Save SEO"}</button>
        {changed.length > 0 && (
          <button type="button" disabled={busy} onClick={() => { reset(saved); setError(""); }} className="min-h-11 border border-[#2271b1] bg-white px-4 text-sm text-[#2271b1]">Undo changes</button>
        )}
        <span className="text-sm text-[#646970]">{changed.length ? "Not saved yet." : "No changes."}</span>
      </div>
    </form>
  );
}
