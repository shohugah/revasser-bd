"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { couponProblem, dhakaToday, hasExpired, NEW_CODE, type Coupon, type CouponValues } from "@/lib/coupon-edit";
import { taka } from "@/lib/stats";
import { input, primary, secondary, toast } from "@/components/admin/ui";
import { useLeaveWarning } from "./useLeaveWarning";


const day = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const describe = (c: Coupon) =>
  `${c.type === "percent" ? `${c.value}% off` : c.type === "taka" ? `${taka(c.value)} off` : "Type not set"} · ${c.minimum > 0 ? `orders from ${taka(c.minimum)}` : "no minimum"}${c.expires && /^\d{4}-/.test(c.expires) ? ` · ${hasExpired(c) ? "ended" : "until"} ${day(c.expires)}` : ""}`;
const values = ({ type, value, minimum, active, expires }: Coupon): CouponValues => ({ type, value, minimum, active, expires });

type Reply = { error?: string; coupon?: Coupon };

async function send(code: string, expected: CouponValues | null, next: CouponValues): Promise<{ ok: boolean; reply: Reply }> {
  try {
    const res = await fetch("/api/admin/coupons", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code, expected, next }) });
    if (res.status === 401) window.location.assign("/admin/login");
    return { ok: res.ok, reply: await res.json().catch(() => ({})) };
  } catch {
    return { ok: false, reply: { error: "No connection. Reload the page to see what the sheet holds." } };
  }
}

/** The form for a new code, or for changing one. */
function CouponForm({ coupon, onSaved, onCancel }: { coupon: Coupon | null; onSaved: (c: Coupon, message: string) => void; onCancel: () => void }) {
  // What the sheet held when editing began, updated if the sheet turns out to have changed.
  const [base, setBase] = useState(coupon);
  const [code, setCode] = useState(coupon?.code ?? "");
  const [type, setType] = useState(coupon?.type === "taka" ? "taka" : "percent");
  const [value, setValue] = useState(coupon?.value ? String(coupon.value) : "");
  const [minimum, setMinimum] = useState(coupon?.minimum ? String(coupon.minimum) : "");
  const [active, setActive] = useState(coupon?.active ?? true);
  const [expires, setExpires] = useState(coupon?.expires ?? "");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  // Unsaved: anything typed that differs from the code as it was opened.
  useLeaveWarning(code !== (coupon?.code ?? "") || type !== (coupon?.type === "taka" ? "taka" : "percent") || value !== (coupon?.value ? String(coupon.value) : "") || minimum !== (coupon?.minimum ? String(coupon.minimum) : "") || active !== (coupon?.active ?? true) || expires !== (coupon?.expires ?? ""));

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const wanted = code.trim().toUpperCase();
    const next: CouponValues = { type, value: Number(value.trim() || NaN), minimum: Number(minimum.trim() || 0), active, expires: expires.trim() };
    if (!coupon && !NEW_CODE.test(wanted)) return setError("A code is 2 to 30 letters or numbers, starting with a letter. No spaces.");
    const problem = couponProblem(next);
    if (problem) return setError(problem);
    setBusy(true);
    setError("");
    const { ok, reply } = await send(wanted, base ? values(base) : null, next);
    setBusy(false);
    if (ok && reply.coupon) return onSaved(reply.coupon, `Saved ${reply.coupon.code}.`);
    if (base && reply.coupon) {
      setBase(reply.coupon);
      setType(reply.coupon.type === "taka" ? "taka" : "percent");
      setValue(String(reply.coupon.value));
      setMinimum(reply.coupon.minimum ? String(reply.coupon.minimum) : "");
      setActive(reply.coupon.active);
      setExpires(reply.coupon.expires ?? "");
    }
    setError(reply.error || "The change was not saved.");
  }

  const change = <T,>(set: (v: T) => void) => (v: T) => { set(v); setError(""); };
  return (
    <form onSubmit={save} noValidate className="grid gap-3 rounded-card border border-adm-line bg-adm-surface shadow-card p-4 sm:grid-cols-2">
      <h2 className="text-base font-semibold sm:col-span-2">{coupon ? `Edit ${coupon.code}` : "New coupon"}</h2>
      {!coupon && (
        <label className="text-sm sm:col-span-2">Code
          <input value={code} onChange={(e) => change(setCode)(e.target.value.toUpperCase())} maxLength={30} autoCapitalize="characters" autoComplete="off" spellCheck={false} placeholder="EID10" className={input} />
        </label>
      )}
      <label className="text-sm">Discount type
        <select value={type} onChange={(e) => change(setType)(e.target.value)} className={input}>
          <option value="percent">Percent off</option>
          <option value="taka">Taka off</option>
        </select>
      </label>
      <label className="text-sm">{type === "percent" ? "Percent" : "Amount in taka"}
        <input value={value} onChange={(e) => change(setValue)(e.target.value)} inputMode="numeric" className={input} />
      </label>
      <label className="text-sm">Minimum order in taka (optional)
        <input value={minimum} onChange={(e) => change(setMinimum)(e.target.value)} inputMode="numeric" placeholder="0" className={input} />
      </label>
      <label className="text-sm">Last day it works (optional)
        <input type="date" value={expires} min={coupon ? undefined : dhakaToday()} onChange={(e) => change(setExpires)(e.target.value)} className={input} />
        <span className="mt-1 block text-xs text-adm-muted">Works until the end of this day, Dhaka time. Leave empty for no end date.{expires && <> <button type="button" onClick={() => change(setExpires)("")} className="underline">Clear date</button></>}</span>
      </label>
      <label className="flex min-h-11 items-center gap-2 self-end text-sm">
        <input type="checkbox" checked={active} onChange={(e) => change(setActive)(e.target.checked)} className="h-5 w-5" />
        Customers can use this code
      </label>
      {error && <p role="alert" className="text-sm text-adm-bad sm:col-span-2">{error}</p>}
      <div className="flex gap-2 sm:col-span-2">
        <button disabled={busy} className={primary}>{busy ? "Saving…" : "Save coupon"}</button>
        <button type="button" disabled={busy} onClick={onCancel} className={secondary}>Cancel</button>
      </div>
    </form>
  );
}

export function CouponList({ start, used }: { start: Coupon[]; used: Record<string, number> | null }) {
  const router = useRouter();
  const [list, setList] = useState(start);
  // "" is the new-coupon form, a code is that coupon's form, null is closed.
  const [open, setOpen] = useState<string | null>(null);
  const [done, setDone] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");

  const put = (c: Coupon) => setList((old) => (old.some((x) => x.code === c.code) ? old.map((x) => (x.code === c.code ? c : x)) : [...old, c]));
  const show = (next: string | null) => { setOpen(next); setDone(""); setError(""); };
  const saved = (c: Coupon, message: string) => { put(c); setOpen(null); setDone(message); router.refresh(); };

  async function flip(c: Coupon) {
    setBusy(c.code);
    setDone("");
    setError("");
    const { ok, reply } = await send(c.code, values(c), { ...values(c), active: !c.active });
    setBusy("");
    if (reply.coupon) put(reply.coupon);
    if (ok && reply.coupon) return saved(reply.coupon, `${c.code} is now ${reply.coupon.active ? "on" : "off"}.`);
    setError(reply.error || "The change was not saved.");
  }

  return (
    <div className="max-w-3xl">
      {open === "" ? (
        <div className="mt-4"><CouponForm coupon={null} onSaved={saved} onCancel={() => show(null)} /></div>
      ) : (
        <button onClick={() => show("")} className={`mt-4 ${primary}`}>Add coupon</button>
      )}
      <p role="status" className={done ? toast : "sr-only"}>{done}</p>
      {error && <p role="alert" className="mt-3 rounded-ctl border border-adm-line border-l-4 border-l-adm-bad bg-white p-3 text-sm">{error}</p>}
      <ul className="mt-3 divide-y divide-adm-line overflow-hidden rounded-card border border-adm-line bg-adm-surface shadow-card">
        {list.map((c, i) => (
          <li key={`${c.code}-${i}`}>
            {open === c.code ? (
              <CouponForm coupon={c} onSaved={saved} onCancel={() => show(null)} />
            ) : (
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 p-3">
                <span className="min-w-0 flex-1 basis-52">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="break-all font-semibold">{c.code}</span>
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${c.active ? "bg-adm-ok-bg text-adm-ok" : "bg-adm-subtle text-adm-muted"}`}>{c.active ? "On" : "Off"}</span>
                    {hasExpired(c) && <span className="rounded-full bg-adm-warn-bg px-2.5 py-0.5 text-xs font-medium text-adm-warn">Ended</span>}
                  </span>
                  <span className="mt-1 block text-sm text-adm-muted">
                    {describe(c)}
                    {used && ` · used in ${used[c.code] ?? 0} ${used[c.code] === 1 ? "order" : "orders"}`}
                  </span>
                  {couponProblem(c) && <span className="mt-1 block text-sm text-adm-bad">Please check this code and edit it: {couponProblem(c)}</span>}
                </span>
                <button onClick={() => show(c.code)} aria-label={`Edit ${c.code}`} className={secondary}>Edit</button>
                <button onClick={() => flip(c)} disabled={!!busy || (!c.active && !!couponProblem(c))} aria-label={`Switch ${c.active ? "off" : "on"} ${c.code}`} className={secondary}>
                  {busy === c.code ? "Saving…" : c.active ? "Switch off" : "Switch on"}
                </button>
              </div>
            )}
          </li>
        ))}
        {!list.length && <li className="p-4 text-sm text-adm-muted">No coupons yet. Use Add coupon to make your first code.</li>}
      </ul>
      <p className="mt-3 text-sm text-adm-muted">Changes work on the shop straight away. Codes are never deleted; switch off the ones you no longer want.</p>
    </div>
  );
}
