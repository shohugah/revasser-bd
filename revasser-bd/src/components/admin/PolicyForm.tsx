"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CODES, LIMITS, MAX_SECTIONS, policyProblem, policyTidy, samePage, type PolicyPage } from "@/lib/policy-edit";

const input = "mt-1 min-h-11 w-full border border-[#8c8f94] bg-white px-3 text-base";
const secondary = "min-h-11 border border-[#2271b1] bg-white px-4 text-sm text-[#2271b1] disabled:opacity-50";
const note = "block text-xs text-[#646970]";
const panel = "grid gap-3 border border-[#c3c4c7] bg-white p-4";

type Props = { id: string; places: { id: string; name: string }[]; start: PolicyPage; filled: Record<string, string>; fees: string };

export function PolicyForm({ id, places, start, filled, fees }: Props) {
  const router = useRouter();
  const nextKey = useRef(start.sections.length);
  // Each section keeps its own key, so removing one never moves typing into another.
  const withKeys = (p: PolicyPage) => ({ ...p, sections: p.sections.map((s) => ({ ...s, key: nextKey.current++ })) });
  const [saved, setSaved] = useState(start);
  const [form, setForm] = useState(() => ({ ...start, sections: start.sections.map((s, i) => ({ ...s, key: i })) }));
  const [removing, setRemoving] = useState<number | null>(null);
  const [done, setDone] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const next = policyTidy(form);
  const changed = !samePage(saved, next);
  const fill = (s: string) => s.replace(/\{(\w+)\}/g, (all, code) => (Object.hasOwn(filled, code) ? filled[code] : all));

  const edit = (patch: Partial<typeof form>) => { setForm((f) => ({ ...f, ...patch })); setDone(""); setError(""); };
  const section = (key: number, patch: { title?: string; text?: string }) => edit({ sections: form.sections.map((s) => (s.key === key ? { ...s, ...patch } : s)) });
  const reset = (p: PolicyPage) => { setSaved(p); setForm(withKeys(p)); setRemoving(null); };

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setDone("");
    const problem = policyProblem(next);
    if (problem) return setError(problem);
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/admin/policies", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, expected: saved, next }) });
      if (res.status === 401) return window.location.assign("/admin/login");
      const reply: { error?: string; page?: PolicyPage } = await res.json().catch(() => ({}));
      if (!res.ok || !reply.page) return setError(reply.error || "The change was not saved.");
      reset(reply.page);
      setDone("Saved. The shop shows the change in about 2–3 minutes.");
    } catch {
      setError("No connection. Reload the page to see what was saved.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-3 max-w-2xl">
      <label className="block text-sm">Page
        <select aria-label="Page" value={id} disabled={changed || busy} onChange={(e) => router.push(`/admin/content/policies?page=${e.target.value}`)} className={`${input} disabled:opacity-60`}>
          {places.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
        {changed && <span className={note}>Save or undo your changes before choosing another page.</span>}
      </label>
      <div className="mt-3 border border-[#c3c4c7] border-l-4 border-l-[#72aee6] bg-white p-3 text-sm">
        <p>Type these codes and the website fills in your current settings: {CODES.map((c) => `{${c}}`).join(" ")}. Delivery fees are now {fees}.</p>
        {id === "privacy" && <p className="mt-1">Google sign-in links to this page. Keep it true to what your website does.</p>}
      </div>
      <form onSubmit={save} noValidate className="mt-3 grid gap-4">
        <div className={panel}>
          <label className="text-sm">Page title
            <input value={form.title} onChange={(e) => edit({ title: e.target.value })} maxLength={LIMITS.title} className={input} />
          </label>
          <label className="text-sm">Introduction
            <textarea value={form.intro} onChange={(e) => edit({ intro: e.target.value.replace(/[\r\n]+/g, " ") })} maxLength={LIMITS.intro} rows={2} className={`${input} py-2`} />
          </label>
        </div>
        {form.sections.map((s, i) => (
          <fieldset key={s.key} className={`${panel} min-w-0`}>
            <legend className="sr-only">Section {i + 1}</legend>
            <h2 aria-hidden="true" className="text-base font-semibold [font-family:inherit]">Section {i + 1}</h2>
            <label className="text-sm">Heading
              <input value={s.title} onChange={(e) => section(s.key, { title: e.target.value })} maxLength={LIMITS.heading} className={input} />
            </label>
            <label className="text-sm">Text
              <textarea value={s.text} onChange={(e) => section(s.key, { text: e.target.value })} maxLength={LIMITS.text} rows={5} className={`${input} py-2`} />
            </label>
            {removing === s.key ? (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm">Remove this section?</span>
                <button type="button" onClick={() => { edit({ sections: form.sections.filter((x) => x.key !== s.key) }); setRemoving(null); }} className="min-h-11 border border-[#b32d2e] bg-white px-4 text-sm text-[#b32d2e]">Yes, remove</button>
                <button type="button" onClick={() => setRemoving(null)} className={secondary}>Keep it</button>
              </div>
            ) : (
              <button type="button" disabled={busy || form.sections.length < 2} onClick={() => setRemoving(s.key)} aria-label={`Remove section ${i + 1}`} className="min-h-11 justify-self-start border border-[#b32d2e] bg-white px-4 text-sm text-[#b32d2e] disabled:opacity-50">Remove section</button>
            )}
          </fieldset>
        ))}
        <button type="button" disabled={busy || form.sections.length >= MAX_SECTIONS} onClick={() => edit({ sections: [...form.sections, { title: "", text: "", key: nextKey.current++ }] })} className={`justify-self-start ${secondary}`}>Add section</button>

        <details className="border border-[#c3c4c7] bg-white p-4">
          <summary className="min-h-11 cursor-pointer text-sm font-semibold">See how it will read</summary>
          <div data-testid="policy-preview" className="grid gap-3 [overflow-wrap:anywhere]">
            <p className="text-xl">{fill(next.title)}</p>
            <p className="text-sm text-[#50575e]">{fill(next.intro)}</p>
            {next.sections.map((s, i) => (
              <div key={i} className="border-t border-[#dcdcde] pt-3">
                <p className="font-semibold">{fill(s.title)}</p>
                <p className="whitespace-pre-line text-sm text-[#50575e]">{fill(s.text)}</p>
              </div>
            ))}
          </div>
        </details>

        <p role="status" className={done ? "border border-[#c3c4c7] border-l-4 border-l-[#00a32a] bg-white p-3 text-sm" : "sr-only"}>{done}</p>
        {error && <p role="alert" className="border border-[#c3c4c7] border-l-4 border-l-[#d63638] bg-white p-3 text-sm">{error}</p>}
        <div className="flex flex-wrap items-center gap-3">
          <button disabled={busy || !changed} className="min-h-11 border border-[#2271b1] bg-[#2271b1] px-4 text-sm text-white disabled:opacity-50">{busy ? "Saving…" : "Save page"}</button>
          {changed && <button type="button" disabled={busy} onClick={() => { reset(saved); setError(""); }} className={secondary}>Undo changes</button>}
          <span className="text-sm text-[#646970]">{changed ? "Not saved yet." : "No changes."}</span>
        </div>
      </form>
    </div>
  );
}
