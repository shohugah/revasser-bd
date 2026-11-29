"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { HOME, HOME_SHOWN, LIMITS, reviewProblem } from "@/lib/review-edit";
import type { Review } from "@/lib/types";

const input = "mt-1 min-h-11 w-full border border-[#8c8f94] bg-white px-3 text-base";
const primary = "min-h-11 border border-[#2271b1] bg-[#2271b1] px-4 text-sm text-white disabled:opacity-50";
const secondary = "min-h-11 border border-[#2271b1] bg-white px-4 text-sm text-[#2271b1] disabled:opacity-50";
const danger = "min-h-11 border border-[#b32d2e] bg-white px-4 text-sm text-[#b32d2e] disabled:opacity-50";

/** Chooses which list to work on. */
export function ReviewPlace({ places, current }: { places: { id: string; name: string }[]; current: string }) {
  const router = useRouter();
  return (
    <label className="mt-4 block max-w-3xl text-sm">Where the reviews show
      <select value={current} onChange={(e) => router.push(`/admin/reviews?for=${encodeURIComponent(e.target.value)}`)} className={input}>
        {places.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
      </select>
    </label>
  );
}

function ReviewForm({ start, busy, onSave, onCancel }: { start: Review | null; busy: boolean; onSave: (r: Review) => void; onCancel: () => void }) {
  const [review, setReview] = useState<Review>(start ?? { name: "", text: "", source: "" });
  const [error, setError] = useState("");
  const set = (key: keyof Review) => (e: { target: { value: string } }) => { setReview({ ...review, [key]: e.target.value }); setError(""); };
  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        const next = { name: review.name.trim(), text: review.text.trim(), source: review.source.trim() };
        const problem = reviewProblem(next);
        if (problem) return setError(problem);
        onSave(next);
      }}
      className="grid gap-3 border border-[#c3c4c7] bg-white p-4"
    >
      <h2 className="text-base font-semibold [font-family:inherit]">{start ? "Edit review" : "New review"}</h2>
      <label className="text-sm">Customer name
        <input value={review.name} onChange={set("name")} maxLength={LIMITS.name} autoComplete="off" className={input} />
      </label>
      <label className="text-sm">Their exact words
        <textarea value={review.text} onChange={set("text")} maxLength={LIMITS.text} rows={4} className={`${input} py-2`} />
        <span className="block text-xs text-[#646970]">{review.text.length} of {LIMITS.text} characters</span>
      </label>
      <label className="text-sm">Where they said it (optional)
        <input value={review.source} onChange={set("source")} maxLength={LIMITS.source} autoComplete="off" placeholder="Facebook" className={input} />
      </label>
      {error && <p role="alert" className="text-sm text-[#b32d2e]">{error}</p>}
      <div className="flex gap-2">
        <button disabled={busy} className={primary}>{busy ? "Saving…" : "Save review"}</button>
        <button type="button" disabled={busy} onClick={onCancel} className={secondary}>Cancel</button>
      </div>
    </form>
  );
}

export function ReviewList({ target, start }: { target: string; start: Review[] }) {
  const [list, setList] = useState(start);
  // -1 is the new-review form, a number is that review's form, null is closed.
  const [open, setOpen] = useState<number | null>(null);
  const [removing, setRemoving] = useState<number | null>(null);
  const [done, setDone] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const show = (form: number | null, remove: number | null = null) => { setOpen(form); setRemoving(remove); setDone(""); setError(""); };

  async function save(next: Review[], message: string) {
    setBusy(true);
    setDone("");
    setError("");
    try {
      const res = await fetch("/api/admin/reviews", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ target, expected: list, next }) });
      if (res.status === 401) return window.location.assign("/admin/login");
      const reply: { error?: string; reviews?: Review[] } = await res.json().catch(() => ({}));
      if (res.ok && reply.reviews) {
        setList(reply.reviews);
        setOpen(null);
        setRemoving(null);
        return setDone(`${message} The shop shows the change in about 2 minutes.`);
      }
      // The list changed elsewhere: show the newest one and close forms that pointed at old rows.
      if (reply.reviews) {
        setList(reply.reviews);
        setRemoving(null);
        if (open !== -1) setOpen(null);
      }
      setError(reply.error || "The change was not saved.");
    } catch {
      setError("No connection. Reload the page to see what was saved.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="max-w-3xl">
      {open === -1 ? (
        <div className="mt-4"><ReviewForm start={null} busy={busy} onCancel={() => show(null)} onSave={(r) => save([r, ...list], "Review added.")} /></div>
      ) : (
        <button onClick={() => show(-1)} disabled={busy} className={`mt-4 ${primary}`}>Add review</button>
      )}
      <p role="status" className={done ? "mt-3 border border-[#c3c4c7] border-l-4 border-l-[#00a32a] bg-white p-3 text-sm" : "sr-only"}>{done}</p>
      {error && <p role="alert" className="mt-3 border border-[#c3c4c7] border-l-4 border-l-[#d63638] bg-white p-3 text-sm">{error}</p>}
      <ul className="mt-3 divide-y divide-[#dcdcde] border border-[#c3c4c7] bg-white">
        {list.map((r, i) => (
          <li key={`${i}-${r.name}-${r.text}`}>
            {open === i ? (
              <ReviewForm start={r} busy={busy} onCancel={() => show(null)} onSave={(next) => save(list.map((x, n) => (n === i ? next : x)), "Review saved.")} />
            ) : (
              <div className="p-3">
                <p className="whitespace-pre-line break-words">“{r.text}”</p>
                <p className="mt-1 break-words text-sm text-[#50575e]">{r.name || "No name"}{r.source && `, ${r.source}`}</p>
                {target === HOME && (
                  <p className="mt-1 text-xs text-[#646970]">{i < HOME_SHOWN ? "Shows on the home page" : `Not shown: the home page shows the first ${HOME_SHOWN}`}</p>
                )}
                {(!r.name.trim() || !r.text.trim()) && <p className="mt-1 text-sm text-[#b32d2e]">The shop does not show this one. Add the missing name or words, or remove it.</p>}
                {removing === i ? (
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <span className="text-sm">Remove this review?</span>
                    <button disabled={busy} onClick={() => save(list.filter((_, n) => n !== i), "Review removed.")} className={danger}>{busy ? "Removing…" : "Yes, remove"}</button>
                    <button disabled={busy} onClick={() => show(null)} className={secondary}>Keep it</button>
                  </div>
                ) : (
                  <div className="mt-2 flex gap-2">
                    <button onClick={() => show(i)} disabled={busy} aria-label={`Edit review ${i + 1}`} className={secondary}>Edit</button>
                    <button onClick={() => show(null, i)} disabled={busy} aria-label={`Remove review ${i + 1}`} className={danger}>Remove</button>
                  </div>
                )}
              </div>
            )}
          </li>
        ))}
        {!list.length && <li className="p-4 text-sm text-[#646970]">No reviews here yet. Use Add review to add one.</li>}
      </ul>
      <p className="mt-3 text-sm text-[#646970]">
        New reviews go to the top. Each save updates the website once, so check the spelling before saving.
      </p>
    </div>
  );
}
