"use client";

import { useState } from "react";
import { changedKeys, localNumber, settingsProblem, tidy, type Settings } from "@/lib/settings-edit";

const input = "mt-1 min-h-11 w-full border border-[#8c8f94] bg-white px-3 text-base";
const panel = "grid gap-3 border border-[#c3c4c7] bg-white p-4";
const heading = "text-base font-semibold [font-family:inherit]";
const note = "block text-xs text-[#646970]";
const warning = "border border-[#c3c4c7] border-l-4 border-l-[#dba617] bg-white p-3 text-sm";

// Fees are kept as typed while editing, so an empty box stays empty.
type Form = Omit<Settings, "insideFee" | "outsideFee"> & { insideFee: string; outsideFee: string };
const toForm = (s: Settings): Form => ({ ...s, insideFee: String(s.insideFee), outsideFee: String(s.outsideFee) });
const toSettings = (f: Form): Settings => {
  const fee = (v: string) => (/^\s*\d+\s*$/.test(v) ? Number(v) : NaN);
  return { ...f, insideFee: fee(f.insideFee), outsideFee: fee(f.outsideFee) };
};

export function SettingsForm({ start, typed }: { start: Settings; typed: string[] }) {
  const [saved, setSaved] = useState(start);
  const [form, setForm] = useState(() => toForm(start));
  const [again, setAgain] = useState("");
  const [pause, setPause] = useState(false);
  const [done, setDone] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const next = tidy(saved, toSettings(form));
  const changed = changedKeys(saved, next);
  const numberChanged = changed.includes("payNumber") && !!next.payNumber;
  const pausing = changed.includes("cod") && !next.cod;
  const feeChanged = changed.includes("insideFee") || changed.includes("outsideFee");

  const edit = (patch: Partial<Form>) => { setForm({ ...form, ...patch }); setDone(""); setError(""); };
  const reset = (s: Settings) => { setSaved(s); setForm(toForm(s)); setAgain(""); setPause(false); };

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setDone("");
    const problem =
      settingsProblem(next, changed) ||
      (numberChanged && localNumber(again) !== next.payNumber ? "The two payment numbers do not match. Type the new number again in both boxes." : "") ||
      (pausing && !pause ? "Tick the box to confirm that you want to pause online ordering." : "");
    if (problem) return setError(problem);
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/admin/settings", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ expected: saved, next, confirm: { payNumber: again, pause } }) });
      if (res.status === 401) return window.location.assign("/admin/login");
      const reply: { error?: string; settings?: Settings } = await res.json().catch(() => ({}));
      if (res.ok && reply.settings) {
        reset(reply.settings);
        return setDone("Settings saved. The shop shows the change in about 2 minutes.");
      }
      if (reply.settings) reset(reply.settings);
      setError(reply.error || "The change was not saved.");
    } catch {
      setError("No connection. Reload the page to see what was saved.");
    } finally {
      setBusy(false);
    }
  }

  const box = (key: keyof Form, label: string, extra: React.InputHTMLAttributes<HTMLInputElement> = {}, hint = "") => (
    <label className="text-sm">{label}
      <input value={form[key] as string} onChange={(e) => edit({ [key]: e.target.value })} autoComplete="off" spellCheck={false} maxLength={200} className={input} {...extra} />
      {hint && <span className={note}>{hint}</span>}
    </label>
  );
  const tick = (key: "cod" | "bkash" | "nagad", label: string) => (
    <label className="flex min-h-11 items-center gap-2 text-sm">
      <input type="checkbox" checked={form[key]} onChange={(e) => { edit({ [key]: e.target.checked }); setPause(false); }} className="h-5 w-5" />
      {label}
    </label>
  );

  return (
    <form onSubmit={save} noValidate className="mt-4 grid max-w-2xl gap-4">
      <section className={panel}>
        <h2 className={heading}>Delivery fees</h2>
        {box("insideFee", "Inside Dhaka (taka)", { inputMode: "numeric", maxLength: 5 })}
        {box("outsideFee", "Outside Dhaka (taka)", { inputMode: "numeric", maxLength: 5 })}
        {feeChanged && typed.length > 0 && (
          <p className={warning}>Text typed by hand does not change by itself. The home page also says: “{typed.join("” and “")}”. Change it under Website Content, Benefits strip.</p>
        )}
      </section>

      <section className={panel}>
        <h2 className={heading}>Payment</h2>
        {tick("cod", "Cash on Delivery")}
        {pausing && (
          <div className={warning}>
            <p><strong>This pauses all online ordering</strong>, including bKash and Nagad, until you switch Cash on Delivery on again.</p>
            <label className="mt-1 flex min-h-11 items-center gap-2">
              <input type="checkbox" checked={pause} onChange={(e) => { setPause(e.target.checked); setError(""); }} className="h-5 w-5" />
              Yes, pause online ordering
            </label>
          </div>
        )}
        {!pausing && !form.cod && <p className={warning}>Online ordering is paused because Cash on Delivery is off.</p>}
        {tick("bkash", "bKash (customer sends money, then types the Transaction ID)")}
        {tick("nagad", "Nagad (customer sends money, then types the Transaction ID)")}
        {box("payNumber", "Payment number for bKash and Nagad", { inputMode: "tel" }, "Customers send money to this number. Check every digit.")}
        {numberChanged && (
          <label className="text-sm">Type the new payment number again
            <input value={again} onChange={(e) => { setAgain(e.target.value); setError(""); }} onPaste={(e) => e.preventDefault()} inputMode="tel" autoComplete="off" maxLength={20} className={input} />
          </label>
        )}
        {box("paymentsText", "Accepted payments text (bottom of every page)")}
      </section>

      <section className={panel}>
        <h2 className={heading}>Contact and social media</h2>
        {box("whatsapp", "WhatsApp number for questions", { inputMode: "tel" }, "Empty hides the WhatsApp links.")}
        {box("supportEmail", "Support email", { inputMode: "email" }, "Customers can see it.")}
        {box("facebook", "Facebook link", { inputMode: "url" }, "Empty hides the link.")}
        {box("instagram", "Instagram link", { inputMode: "url" }, "Empty hides the link.")}
        {box("tiktok", "TikTok link", { inputMode: "url" }, "Empty hides the link.")}
      </section>

      <p role="status" className={done ? "border border-[#c3c4c7] border-l-4 border-l-[#00a32a] bg-white p-3 text-sm" : "sr-only"}>{done}</p>
      {error && <p role="alert" className="border border-[#c3c4c7] border-l-4 border-l-[#d63638] bg-white p-3 text-sm">{error}</p>}
      <div className="flex flex-wrap items-center gap-3">
        <button disabled={busy || !changed.length} className="min-h-11 border border-[#2271b1] bg-[#2271b1] px-4 text-sm text-white disabled:opacity-50">{busy ? "Saving…" : "Save settings"}</button>
        {changed.length > 0 && (
          <button type="button" disabled={busy} onClick={() => { reset(saved); setError(""); }} className="min-h-11 border border-[#2271b1] bg-white px-4 text-sm text-[#2271b1]">Undo changes</button>
        )}
        <span className="text-sm text-[#646970]">{changed.length ? "Not saved yet." : "No changes."}</span>
      </div>
    </form>
  );
}
