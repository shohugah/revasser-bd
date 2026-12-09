"use client";

import { useState } from "react";
import Link from "next/link";
import { dayLabel, orderDay, statusName, STATUSES, taka } from "@/lib/stats";
import { Pending } from "./Pending";
import { badge, chip, chips, search as searchBox, secondary, tone } from "@/components/admin/ui";

type Row = { orderNo: string; date: string; status: string; name: string; mobile: string; total: number; flagged?: boolean };
const TONE: Record<string, string> = { Pending: tone.warn, Confirmed: tone.info, Shipped: tone.ship, Delivered: tone.ok, Cancelled: tone.bad, Returned: tone.bad };
export const StatusBadge = ({ status }: { status: string }) => <span className={`${badge} ${TONE[statusName(status)] ?? tone.plain}`}>{statusName(status)}</span>;

export function OrderList({ rows }: { rows: Row[] }) {
  const [filter, setFilter] = useState("All");
  const [search, setSearch] = useState("");
  const [limit, setLimit] = useState(50);
  const words = search.trim().toLowerCase();
  const digits = words.replace(/\D/g, "").replace(/^(880|88)/, "");
  const shown = rows.filter(
    (o) => (filter === "All" || statusName(o.status) === filter) && (!words || `${o.orderNo} ${o.name}`.toLowerCase().includes(words) || (digits.length > 3 && o.mobile.replace(/\D/g, "").includes(digits))),
  );
  return (
    <>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <div className={chips}>
          {["All", ...STATUSES].map((f) => (
            <button key={f} onClick={() => { setFilter(f); setLimit(50); }} aria-pressed={filter === f} className={chip(filter === f)}>
              {f} ({f === "All" ? rows.length : rows.filter((o) => statusName(o.status) === f).length})
            </button>
          ))}
        </div>
        <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Order number, name or mobile" aria-label="Search orders" className={`${searchBox} sm:ml-auto sm:w-72`} />
      </div>
      <ul className="mt-3 divide-y divide-adm-line overflow-hidden rounded-card border border-adm-line bg-adm-surface shadow-card">
        {shown.slice(0, limit).map((o) => {
          const day = orderDay(o);
          return (
            <li key={o.orderNo}>
              <Link href={`/admin/orders/${encodeURIComponent(o.orderNo)}`} prefetch={false} className="flex flex-wrap items-center gap-x-4 gap-y-1 p-3 hover:bg-adm-subtle">
                <span className="w-40 break-all font-semibold text-adm-brand">{o.orderNo}<Pending /></span>
                <span className="w-16 text-sm text-adm-muted">{day ? dayLabel(day) : "—"}</span>
                <span className="min-w-0 flex-1 basis-32 break-words text-sm">{o.name || "—"}</span>
                {o.flagged && <span className={`${badge} ${tone.bad}`}>Repeated TrxID</span>}
                <StatusBadge status={o.status} />
                <span className="ml-auto w-20 text-right sm:w-24 text-sm tabular-nums">{taka(o.total)}</span>
              </Link>
            </li>
          );
        })}
        {!shown.length && <li className="p-4 text-sm text-adm-muted">No orders match.</li>}
      </ul>
      {shown.length > limit && <button onClick={() => setLimit(limit + 50)} className={`mt-3 ${secondary}`}>Show more</button>}
    </>
  );
}
