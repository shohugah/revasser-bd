"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { stockRows } from "@/lib/stats";
import { badge, chip, chips, list, primary, search as searchBox, toast, tone } from "./ui";
import { useLeaveWarning } from "./useLeaveWarning";

type Row = Omit<ReturnType<typeof stockRows>[number], "sold"> & { sold: number | null };
const FILTERS = ["All", "Stock Out", "Low Stock", "In stock", "Hidden"] as const;
const TONE: Record<string, string> = { "Stock Out": tone.bad, "No price": tone.bad, "Low Stock": tone.warn, "In stock": tone.ok, Hidden: tone.plain };

export function StockList({ rows, mayEdit }: { rows: Row[]; mayEdit: boolean }) {
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("All");
  const [search, setSearch] = useState("");
  const [saved, setSaved] = useState("");
  const words = search.trim().toLowerCase();
  const shown = rows.filter((r) => (filter === "All" || r.state === filter) && (!words || r.name.toLowerCase().includes(words)));
  return (
    <>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <div className={chips}>
          {FILTERS.map((f) => (
            <button key={f} onClick={() => setFilter(f)} aria-pressed={filter === f} className={chip(filter === f)}>
              {f} ({f === "All" ? rows.length : rows.filter((r) => r.state === f).length})
            </button>
          ))}
        </div>
        <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search stock" aria-label="Search stock" className={`${searchBox} sm:ml-auto sm:w-64`} />
      </div>
      <p role="status" className={saved ? toast : "sr-only"}>{saved}</p>
      <ul className={`mt-3 ${list}`}>
        {shown.map((r) => <StockRow key={r.id} row={r} mayEdit={mayEdit} onSaved={setSaved} />)}
        {!shown.length && <li className="p-4 text-sm text-adm-muted">No products match.</li>}
      </ul>
      <p className="mt-3 text-sm text-adm-muted">
        Fewest first.{rows.some((r) => r.sold !== null) && " “Sold” counts pieces in the last 30 days, without cancelled or returned orders, matched by product name; a renamed product starts again from its new name."}
      </p>
    </>
  );
}

function StockRow({ row, mayEdit, onSaved }: { row: Row; mayEdit: boolean; onSaved: (message: string) => void }) {
  const router = useRouter();
  const [stock, setStock] = useState(row.stock);
  const [typed, setTyped] = useState(row.stock?.toString() ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => { setStock(row.stock); setTyped(row.stock?.toString() ?? ""); }, [row.stock]);
  const changed = /^\d{1,6}$/.test(typed.trim()) && Number(typed) !== stock;
  useLeaveWarning(changed);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!changed) return;
    setBusy(true);
    setError("");
    onSaved("");
    try {
      // The same save as the Products screen: refused if the sheet changed meanwhile.
      const res = await fetch("/api/admin/products", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: row.id, expected: { stock, regular: row.regular, promo: row.promo }, changes: { stock: Number(typed) } }) });
      const reply = await res.json().catch(() => ({}));
      if (res.status === 401) return window.location.assign("/admin/login");
      if (reply.product) {
        setStock(reply.product.stock);
        setTyped(reply.product.stock?.toString() ?? "");
      }
      if (!res.ok) return setError(reply.error || "The change was not saved.");
      onSaved(`Saved. ${row.name}: ${reply.product.stock} in stock.`);
      router.refresh();
    } catch {
      setError("No connection. Reload the page to see what the sheet holds.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <li data-id={row.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 p-3">
      <div className="min-w-0 flex-1 basis-48">
        <p className="break-words font-semibold">{row.name}</p>
        {row.sold !== null && <p className="text-sm text-adm-muted">Sold in 30 days: {row.sold}</p>}
      </div>
      <span className={`${badge} ${TONE[row.state]}`}>{row.state}</span>
      {mayEdit ? (
        <form onSubmit={save} className="flex items-center gap-2">
          <input value={typed} onChange={(e) => { setTyped(e.target.value); setError(""); }} inputMode="numeric" maxLength={6} aria-label={`Stock of ${row.name}`} placeholder="—" className="min-h-11 w-20 rounded-ctl border border-adm-control bg-white px-3 text-right text-base tabular-nums" />
          <button type="submit" disabled={busy || !changed} aria-label={`Save stock of ${row.name}`} className={primary}>{busy ? "Saving…" : "Save"}</button>
        </form>
      ) : (
        <p className="text-sm tabular-nums">Stock: {stock ?? "—"}</p>
      )}
      {error && <p role="alert" className="w-full text-sm text-adm-bad">{error}</p>}
    </li>
  );
}
