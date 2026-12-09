"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { MAX_REQUEST_BYTES } from "@/lib/catalog-edit";
import { changedIn, nameOf, tidyValues, valuesProblem, type Field, type Values } from "@/lib/home-edit";
import { shrink } from "./shrink";
import { input, note, primary, secondary } from "@/components/admin/ui";
import { useLeaveWarning } from "./useLeaveWarning";


type Props = { area: string; note?: string; places: { id: string; name: string }[]; fields: Field[]; start: Values };

export function ContentForm({ area, note: areaNote, places, fields, start }: Props) {
  const router = useRouter();
  const [saved, setSaved] = useState(start);
  const [form, setForm] = useState(start);
  // New pictures waiting to be saved, and local copies to show until the website has rebuilt.
  const [uploads, setUploads] = useState<Record<string, { data: string; url: string }>>({});
  const [seen, setSeen] = useState<Record<string, string>>({});
  const [done, setDone] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const next = tidyValues(fields, saved, form);
  const changed = changedIn(fields, saved, next);
  useLeaveWarning(changed.length > 0);
  const picture = (v: string) => (v.startsWith("upload:") ? uploads[v.slice(7)]?.url : seen[v] ?? v);

  const set = (key: string, value: string | boolean) => { setForm((f) => ({ ...f, [key]: value })); setDone(""); setError(""); };

  async function choose(key: string, file: File | undefined) {
    if (!file) return;
    try {
      const small = await shrink(file);
      const id = crypto.randomUUID();
      setUploads((u) => ({ ...u, [id]: small }));
      set(key, `upload:${id}`);
    } catch {
      setError(`"${file.name}" could not be read. Use a JPG or PNG photo.`);
    }
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setDone("");
    const problem = valuesProblem(changed, next);
    if (problem) return setError(problem);
    const photos = changed.filter((f) => f.kind === "photo").map((f) => (next[f.key] as string).slice(7));
    const sending = Object.fromEntries(photos.map((id) => [id, uploads[id].data]));
    if (JSON.stringify(sending).length > MAX_REQUEST_BYTES - 100_000) return setError("The new photos are too large together. Save one or two at a time.");
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/admin/content", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ area, expected: saved, next, uploads: sending }) });
      if (res.status === 401) return window.location.assign("/admin/login");
      const reply: { error?: string; values?: Values } = await res.json().catch(() => ({}));
      if (!res.ok || !reply.values) return setError(reply.error || "The change was not saved.");
      // Keep showing the chosen pictures under their new addresses.
      const kept = Object.fromEntries(changed.filter((f) => f.kind === "photo").map((f) => [reply.values![f.key] as string, picture(next[f.key] as string)!]));
      setSeen((s) => ({ ...s, ...kept }));
      setSaved(reply.values);
      setForm(reply.values);
      setUploads({});
      setDone("Saved. The shop shows the change in about 2–3 minutes.");
    } catch {
      setError("No connection. Reload the page to see what was saved.");
    } finally {
      setBusy(false);
    }
  }

  function control(f: Field) {
    const value = form[f.key];
    const hint = f.hint && <span className={note}>{f.hint}</span>;
    if (f.kind === "toggle")
      return (
        <label className="flex min-h-11 items-center gap-2 text-sm">
          <input type="checkbox" checked={value === true} onChange={(e) => set(f.key, e.target.checked)} className="h-5 w-5" />
          {f.label}
        </label>
      );
    const text = String(value ?? "");
    if (f.kind === "photo")
      return (
        <div className="text-sm">
          <p>{f.label}</p>
          {text ? <img src={picture(text)} alt={nameOf(f)} className="mt-1 max-h-48 max-w-full border border-adm-line object-contain" /> : <p className={note}>No photo.</p>}
          <label className="mt-2 block">
            <span className={note}>Choose a new photo{f.hint ? `. ${f.hint}` : "."}</span>
            <input type="file" accept="image/jpeg,image/png,image/webp" aria-label={`New photo for ${nameOf(f)}`} className="mt-1 block w-full text-sm" onChange={(e) => { choose(f.key, e.target.files?.[0]); e.target.value = ""; }} />
          </label>
        </div>
      );
    const long = f.kind === "text" || f.kind === "lines";
    return (
      <label className="block text-sm">{f.label}
        {long ? (
          <textarea value={text} onChange={(e) => set(f.key, e.target.value)} rows={f.max > 600 ? 8 : f.kind === "lines" ? 4 : 3} maxLength={f.kind === "lines" ? 600 : f.max} aria-label={nameOf(f)} className={`${input} py-2`} />
        ) : (
          <input value={text} onChange={(e) => set(f.key, e.target.value)} maxLength={f.max} aria-label={nameOf(f)} inputMode={f.kind === "link" ? "url" : undefined} autoComplete="off" className={input} />
        )}
        {hint}
      </label>
    );
  }

  return (
    <div className="mt-4 max-w-2xl">
      <label className="block text-sm">Part of the home page
        <select aria-label="Part of the home page" value={area} disabled={changed.length > 0 || busy} onChange={(e) => router.push(`/admin/content?area=${e.target.value}`)} className={`${input} disabled:opacity-60`}>
          {places.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
        {changed.length > 0 && <span className={note}>Save or undo your changes before choosing another part.</span>}
      </label>
      {areaNote && <p className="mt-3 rounded-ctl border border-adm-line border-l-4 border-l-adm-info bg-white p-3 text-sm">{areaNote}</p>}
      <form onSubmit={save} noValidate className="mt-3 grid gap-4">
        <div className="grid gap-3 rounded-card border border-adm-line bg-adm-surface shadow-card p-4">
          {fields.map((f) => (
            <div key={f.key} className="min-w-0">
              {f.group && <h2 className="mb-2 border-t border-adm-line pt-3 text-base font-semibold">{f.group}</h2>}
              {control(f)}
            </div>
          ))}
          {!fields.length && <p className="text-sm text-adm-muted">There is nothing to change here yet.</p>}
        </div>
        <p role="status" className={done ? "rounded-ctl border border-adm-line border-l-4 border-l-adm-ok bg-white p-3 text-sm" : "sr-only"}>{done}</p>
        {error && <p role="alert" className="rounded-ctl border border-adm-line border-l-4 border-l-adm-bad bg-white p-3 text-sm">{error}</p>}
        <div className="flex flex-wrap items-center gap-3">
          <button disabled={busy || !changed.length} className={primary}>{busy ? "Saving…" : "Save changes"}</button>
          {changed.length > 0 && (
            <button type="button" disabled={busy} onClick={() => { setForm(saved); setUploads({}); setError(""); }} className={secondary}>Undo changes</button>
          )}
          <span className="text-sm text-adm-muted">{changed.length ? "Not saved yet." : "No changes."}</span>
        </div>
      </form>
    </div>
  );
}
