"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { dayLabel, dhakaDay, orderDay, statusName, STATUSES, taka } from "@/lib/stats";
import { hasStockRecord, sheetStatus, stockChoice, type AdminOrder } from "@/lib/order-edit";
import { Pending } from "./Pending";
import { badge, chip, chips, errorBox, okBox, primary, search as searchBox, secondary, tone } from "@/components/admin/ui";

/** The list shows only these; addresses stay on the server until an order is opened. */
type Row = Pick<AdminOrder, "orderNo" | "date" | "status" | "name" | "mobile" | "total"> & {
  flagged?: boolean;
  // Sent by the Orders screen only. Without them the extra filters and bulk change stay hidden.
  payment?: string;
  district?: string;
  items?: string;
  message?: string;
  lines?: string;
  stockReturned?: boolean;
  paymentChecked?: boolean;
};
const TONE: Record<string, string> = { Pending: tone.warn, Confirmed: tone.info, Shipped: tone.ship, Delivered: tone.ok, Cancelled: tone.bad, Returned: tone.bad };
export const StatusBadge = ({ status }: { status: string }) => <span className={`${badge} ${TONE[statusName(status)] ?? tone.plain}`}>{statusName(status)}</span>;

const DAY = 86_400_000;
const DATES = ["All dates", "Today", "Yesterday", "Last 7 days", "Last 30 days"] as const;
const SORTS = ["Newest first", "Oldest first", "Highest total", "Lowest total"] as const;
const SEARCH_IN = ["Everything", "Order number", "Name", "Mobile", "Products"] as const;
const BULK_MAX = 25;
const field = "min-h-11 rounded-ctl border border-adm-control bg-white px-3 text-sm";

/** Cash on delivery, bKash or Nagad, from the payment text in the sheet. */
export function payWay(payment: string) {
  const p = payment.toLowerCase();
  if (p.includes("bkash")) return "bKash";
  if (p.includes("nagad")) return "Nagad";
  if (!p.trim() || p.includes("cash") || p.includes("cod")) return "Cash on delivery";
  return "Other";
}

function inDates(day: string, range: string, now: number) {
  if (range === "All dates") return true;
  if (!day) return false;
  const today = dhakaDay(now);
  if (range === "Today") return day === today;
  if (range === "Yesterday") return day === dhakaDay(now - DAY);
  const from = dhakaDay(now - (range === "Last 7 days" ? 6 : 29) * DAY);
  return day >= from && day <= today;
}

export function OrderList({ rows }: { rows: Row[] }) {
  const router = useRouter();
  const full = rows.some((o) => o.payment !== undefined);
  const [filter, setFilter] = useState("All");
  const [search, setSearch] = useState("");
  const [searchIn, setSearchIn] = useState<(typeof SEARCH_IN)[number]>("Everything");
  const [dates, setDates] = useState<(typeof DATES)[number]>("All dates");
  const [way, setWay] = useState("All payments");
  const [sort, setSort] = useState<(typeof SORTS)[number]>("Newest first");
  const [limit, setLimit] = useState(50);
  const [open, setOpen] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const [bulk, setBulk] = useState("");
  const [busy, setBusy] = useState(false);
  const [report, setReport] = useState<{ ok: string[]; skipped: string[]; failed: string[] } | null>(null);
  const [changed, setChanged] = useState<Record<string, string>>({});
  const now = Date.now();

  const status = (o: Row) => statusName(changed[o.orderNo] ?? o.status);
  const words = search.trim().toLowerCase();
  const digits = words.replace(/\D/g, "").replace(/^(880|88)/, "");
  const matches = (o: Row) => {
    if (!words) return true;
    const byNo = o.orderNo.toLowerCase().includes(words);
    const byName = o.name.toLowerCase().includes(words);
    const byMobile = digits.length > 3 && o.mobile.replace(/\D/g, "").includes(digits);
    const byItems = (o.items ?? "").toLowerCase().includes(words);
    if (searchIn === "Order number") return byNo;
    if (searchIn === "Name") return byName;
    if (searchIn === "Mobile") return byMobile;
    if (searchIn === "Products") return byItems;
    return byNo || byName || byMobile || (full && byItems);
  };
  const base = rows.filter((o) => (dates === "All dates" || inDates(orderDay(o), dates, now)) && (way === "All payments" || payWay(o.payment ?? "") === way) && matches(o));
  const shown = base
    .filter((o) => filter === "All" || status(o) === filter)
    .sort((a, b) => {
      if (sort === "Highest total") return b.total - a.total;
      if (sort === "Lowest total") return a.total - b.total;
      const d = (Date.parse(a.date) || 0) - (Date.parse(b.date) || 0);
      return sort === "Oldest first" ? d : -d;
    });
  const visible = shown.slice(0, limit);
  const allPicked = visible.length > 0 && visible.every((o) => picked.includes(o.orderNo));
  const togglePick = (no: string) => setPicked((p) => (p.includes(no) ? p.filter((x) => x !== no) : [...p, no]));

  async function applyBulk() {
    if (!bulk || busy) return;
    const chosen = rows.filter((o) => picked.includes(o.orderNo));
    if (chosen.length > BULK_MAX) return setReport({ ok: [], skipped: [], failed: [`Choose ${BULK_MAX} orders or fewer at a time.`] });
    setBusy(true);
    const ok: string[] = [], skipped: string[] = [], failed: string[] = [], now2: Record<string, string> = {};
    for (const o of chosen) {
      if (status(o) === bulk) continue;
      const asOrder = { ...o, lines: o.lines ?? "", stockReturned: o.stockReturned === true } as AdminOrder;
      // Orders whose stock needs a yes or no are changed one by one, so stock is never moved by accident.
      if (stockChoice(asOrder, bulk)) { skipped.push(o.orderNo); continue; }
      try {
        const expected = { status: changed[o.orderNo] ?? o.status, message: o.message ?? "", stockReturned: o.stockReturned === true, paymentChecked: o.paymentChecked === true };
        const res = await fetch("/api/admin/orders", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ orderNo: o.orderNo, expected, changes: { status: sheetStatus(bulk) }, stock: "" }) });
        if (res.ok) { ok.push(o.orderNo); now2[o.orderNo] = bulk; } else failed.push(o.orderNo);
        if (res.status === 429 || res.status === 401) break;
      } catch {
        failed.push(o.orderNo);
        break;
      }
    }
    setChanged((c) => ({ ...c, ...now2 }));
    setReport({ ok, skipped, failed });
    setPicked([]);
    setBusy(false);
    router.refresh();
  }

  const count = (f: string) => (f === "All" ? base.length : base.filter((o) => status(o) === f).length);
  return (
    <>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <div className={chips}>
          {["All", ...STATUSES].map((f) => (
            <button key={f} onClick={() => { setFilter(f); setLimit(50); setPicked([]); }} aria-pressed={filter === f} className={chip(filter === f)}>
              {f} ({count(f)})
            </button>
          ))}
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <input type="search" value={search} onChange={(e) => { setSearch(e.target.value); setLimit(50); }} placeholder={full ? "Search orders" : "Order number, name or mobile"} aria-label="Search orders" className={`${searchBox} sm:w-64`} />
        {full && (
          <>
            <select aria-label="Search in" value={searchIn} onChange={(e) => setSearchIn(e.target.value as (typeof SEARCH_IN)[number])} className={field}>
              {SEARCH_IN.map((s) => <option key={s}>{s}</option>)}
            </select>
            <select aria-label="Dates" value={dates} onChange={(e) => { setDates(e.target.value as (typeof DATES)[number]); setLimit(50); }} className={field}>
              {DATES.map((s) => <option key={s}>{s}</option>)}
            </select>
            <select aria-label="Payment" value={way} onChange={(e) => { setWay(e.target.value); setLimit(50); }} className={field}>
              {["All payments", "Cash on delivery", "bKash", "Nagad", "Other"].map((s) => <option key={s}>{s}</option>)}
            </select>
            <select aria-label="Sort" value={sort} onChange={(e) => setSort(e.target.value as (typeof SORTS)[number])} className={field}>
              {SORTS.map((s) => <option key={s}>{s}</option>)}
            </select>
          </>
        )}
      </div>

      {full && picked.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-2 rounded-card border border-adm-line bg-adm-subtle p-3">
          <span className="text-sm font-medium">{picked.length} selected</span>
          <select aria-label="Change status to" value={bulk} onChange={(e) => setBulk(e.target.value)} className={field}>
            <option value="">Change status to…</option>
            {STATUSES.map((s) => <option key={s}>{s}</option>)}
          </select>
          <button onClick={applyBulk} disabled={!bulk || busy} className={primary}>{busy ? "Saving…" : "Apply"}</button>
          <button onClick={() => setPicked([])} disabled={busy} className={secondary}>Clear</button>
        </div>
      )}
      {report && (
        <div className="mt-3 grid gap-2" role="status">
          {report.ok.length > 0 && <p className={okBox}>Changed {report.ok.length} order{report.ok.length === 1 ? "" : "s"}.</p>}
          {report.skipped.length > 0 && <p className={errorBox}>Not changed, because their stock needs a yes or no: {report.skipped.join(", ")}. Open each one to choose.</p>}
          {report.failed.length > 0 && <p className={errorBox}>Could not change: {report.failed.join(", ")}. Reload and try again.</p>}
        </div>
      )}

      <ul className="mt-3 divide-y divide-adm-line overflow-hidden rounded-card border border-adm-line bg-adm-surface shadow-card">
        {full && visible.length > 0 && (
          <li className="flex items-center gap-3 bg-adm-subtle px-3 py-2 text-sm text-adm-muted">
            <input type="checkbox" className="h-5 w-5" checked={allPicked} onChange={() => setPicked(allPicked ? [] : visible.map((o) => o.orderNo))} aria-label="Select all shown orders" />
            <span>Select all shown</span>
            <span className="ml-auto">{shown.length} order{shown.length === 1 ? "" : "s"}</span>
          </li>
        )}
        {visible.map((o) => {
          const day = orderDay(o);
          const isOpen = open === o.orderNo;
          return (
            <li key={o.orderNo}>
              <div className="flex items-center gap-2 pl-3 hover:bg-adm-subtle">
                {full && <input type="checkbox" className="h-5 w-5 shrink-0" checked={picked.includes(o.orderNo)} onChange={() => togglePick(o.orderNo)} aria-label={`Select order ${o.orderNo}`} />}
                <Link href={`/admin/orders/${encodeURIComponent(o.orderNo)}`} prefetch={false} className="flex min-w-0 flex-1 flex-wrap items-center gap-x-4 gap-y-1 p-3">
                  <span className="w-40 break-all font-semibold text-adm-brand">{o.orderNo}<Pending /></span>
                  <span className="w-16 text-sm text-adm-muted">{day ? dayLabel(day) : "—"}</span>
                  <span className="min-w-0 flex-1 basis-32 break-words text-sm">{o.name || "—"}</span>
                  {full && <span className="hidden w-28 text-sm text-adm-muted md:inline">{payWay(o.payment ?? "")}</span>}
                  {o.flagged && <span className={`${badge} ${tone.bad}`}>Repeated TrxID</span>}
                  <StatusBadge status={changed[o.orderNo] ?? o.status} />
                  <span className="ml-auto w-20 text-right sm:w-24 text-sm tabular-nums">{taka(o.total)}</span>
                </Link>
                {full && (
                  <button onClick={() => setOpen(isOpen ? "" : o.orderNo)} aria-expanded={isOpen} aria-label={`Quick look at order ${o.orderNo}`} className="mr-2 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-ctl text-adm-brand hover:bg-adm-brand-soft">
                    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" /><circle cx="12" cy="12" r="3" /></svg>
                  </button>
                )}
              </div>
              {isOpen && (
                <dl className="grid gap-1 bg-adm-subtle px-4 py-3 text-sm sm:grid-cols-[8rem_1fr]">
                  <dt className="text-adm-muted">Items</dt><dd className="break-words">{o.items || "—"}</dd>
                  <dt className="text-adm-muted">Mobile</dt><dd>{o.mobile || "—"}</dd>
                  <dt className="text-adm-muted">District</dt><dd>{o.district || "—"}</dd>
                  <dt className="text-adm-muted">Payment</dt><dd className="break-words">{o.payment || "—"}{o.paymentChecked ? " (money checked)" : ""}</dd>
                  {hasStockRecord({ lines: o.lines ?? "" } as AdminOrder) && <><dt className="text-adm-muted">Stock</dt><dd>{o.stockReturned ? "Put back" : "Counted"}</dd></>}
                  <dd className="sm:col-start-2"><Link href={`/admin/orders/${encodeURIComponent(o.orderNo)}`} prefetch={false} className="font-medium text-adm-brand underline underline-offset-2">Open the full order</Link></dd>
                </dl>
              )}
            </li>
          );
        })}
        {!shown.length && <li className="p-4 text-sm text-adm-muted">No orders match.</li>}
      </ul>
      {shown.length > limit && <button onClick={() => setLimit(limit + 50)} className={`mt-3 ${secondary}`}>Show more</button>}
    </>
  );
}
