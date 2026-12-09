"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Search } from "lucide-react";
import type { Area } from "@/lib/roles";
import { SECTIONS } from "./sections";
import { taka } from "@/lib/stats";

type Found = { orders: { orderNo: string; name: string; status: string; total: number }[]; customers: { id: string; name: string; mobile: string }[]; products: { id: string; name: string }[]; note?: string };
const NEW: { href: string; label: string; area: Area }[] = [
  { href: "/admin/products/new", label: "New product", area: "products" },
  { href: "/admin/coupons", label: "New coupon", area: "owner" },
  { href: "/admin/reviews", label: "New review", area: "website" },
];
const row = "flex min-h-11 items-center gap-3 rounded-ctl px-3 py-2 text-sm hover:bg-adm-brand-soft focus:bg-adm-brand-soft";

export function QuickSearch({ areas }: { areas: Area[] }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [found, setFound] = useState<Found | null>(null);
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const allowed = (a: Area) => areas.includes(a);
  const pages = SECTIONS.filter((s) => allowed(s.area) && q.trim().length >= 2 && s.name.toLowerCase().includes(q.trim().toLowerCase()));

  const close = () => { setOpen(false); setQ(""); setFound(null); opener.current?.focus(); };
  useEffect(() => { setOpen(false); setQ(""); setFound(null); }, [path]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setOpen(true); }
      else if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, []);
  useEffect(() => { if (open) input.current?.focus(); }, [open]);

  // Waits for a pause in typing, and ignores an answer that arrives after a newer search began.
  useEffect(() => {
    const term = q.trim();
    if (!open || term.length < 2) { setFound(null); setBusy(false); return; }
    setBusy(true);
    let stale = false;
    const t = setTimeout(async () => {
      try {
        const res = await fetch(`/api/admin/search?q=${encodeURIComponent(term)}`);
        const data = res.ok ? ((await res.json()) as Found) : null;
        if (!stale) setFound(data);
      } catch { if (!stale) setFound(null); }
      if (!stale) setBusy(false);
    }, 250);
    return () => { stale = true; clearTimeout(t); };
  }, [q, open]);

  const empty = q.trim().length >= 2 && !busy && !pages.length && found && !found.orders.length && !found.customers.length && !found.products.length;
  return (
    <>
      <button ref={opener} type="button" onClick={() => setOpen(true)} aria-label="Search" className="flex min-h-11 items-center gap-1.5 rounded-ctl px-2 text-adm-side-text hover:text-white">
        <Search className="h-4 w-4" /><span className="hidden sm:inline">Search</span><kbd className="ml-1 hidden rounded border border-white/30 px-1.5 text-xs lg:inline">Ctrl K</kbd>
      </button>
      {open && (
        <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/50 p-3 pt-16 text-adm-text [&_:focus-visible]:!outline-[#7C2D45]" onMouseDown={(e) => { if (e.target === e.currentTarget) close(); }}>
          <div role="dialog" aria-modal="true" aria-label="Search" className="w-full max-w-xl rounded-card border border-adm-line bg-adm-surface p-3 shadow-pop">
            <input ref={input} type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Order number, customer, mobile, product or page" aria-label="Search" className="min-h-11 w-full rounded-ctl border border-adm-control bg-white px-3 text-base" />
            <div className="mt-2 max-h-[60vh] overflow-y-auto" aria-live="polite">
              {q.trim().length < 2 && (
                <>
                  <p className="px-3 pb-1 pt-2 text-xs font-medium text-adm-muted">Quick add</p>
                  {NEW.filter((n) => allowed(n.area)).map((n) => <Link key={n.href} href={n.href} prefetch={false} className={row}>{n.label}</Link>)}
                </>
              )}
              {busy && <p className="px-3 py-2 text-sm text-adm-muted">Searching…</p>}
              {pages.length > 0 && <p className="px-3 pb-1 pt-2 text-xs font-medium text-adm-muted">Pages</p>}
              {pages.map((s) => <Link key={s.slug} href={s.slug ? `/admin/${s.slug}` : "/admin"} prefetch={false} className={row}>{s.name}</Link>)}
              {!!found?.orders.length && <p className="px-3 pb-1 pt-2 text-xs font-medium text-adm-muted">Orders</p>}
              {found?.orders.map((o) => <Link key={o.orderNo} href={`/admin/orders/${encodeURIComponent(o.orderNo)}`} prefetch={false} className={row}><span className="font-semibold text-adm-brand">{o.orderNo}</span><span className="min-w-0 flex-1 truncate">{o.name}</span><span className="text-xs text-adm-muted">{o.status}</span><span className="tabular-nums">{taka(o.total)}</span></Link>)}
              {!!found?.customers.length && <p className="px-3 pb-1 pt-2 text-xs font-medium text-adm-muted">Customers</p>}
              {found?.customers.map((c) => <Link key={c.id} href={`/admin/customers/${encodeURIComponent(c.id)}`} prefetch={false} className={row}><span className="min-w-0 flex-1 truncate">{c.name || "—"}</span><span className="text-adm-muted">{c.mobile}</span></Link>)}
              {!!found?.products.length && <p className="px-3 pb-1 pt-2 text-xs font-medium text-adm-muted">Products</p>}
              {found?.products.map((p) => <Link key={p.id} href={`/admin/products/${encodeURIComponent(p.id)}`} prefetch={false} className={row}><span className="min-w-0 flex-1 truncate">{p.name}</span></Link>)}
              {found?.note && <p className="px-3 py-2 text-sm text-adm-muted">{found.note}</p>}
              {empty && <p className="px-3 py-2 text-sm text-adm-muted">Nothing found.</p>}
            </div>
            <div className="mt-2 flex justify-end"><button type="button" onClick={close} className="min-h-11 rounded-ctl px-3 text-sm text-adm-muted hover:bg-adm-subtle">Close (Esc)</button></div>
          </div>
        </div>
      )}
    </>
  );
}
