"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { MessageCircle, Phone, Printer } from "lucide-react";
import { dayLabel, orderDay, statusName, STATUSES, taka } from "@/lib/stats";
import { hasStockRecord, isClosed, isSent, MAX_MESSAGE, paidByWallet, sheetStatus, stockChoice, type AdminOrder } from "@/lib/order-edit";
import { toWhatsAppNumber } from "@/lib/whatsapp";
import { StatusBadge } from "./OrderList";
import { card, heading as ui_heading, primary, secondary } from "@/components/admin/ui";
import { useLeaveWarning } from "./useLeaveWarning";

const box = `p-4 sm:p-5 ${card} print:border-0 print:p-0 print:shadow-none`;
const heading = `mb-2 ${ui_heading}`;
const button = secondary;

export function OrderDetail({ start }: { start: AdminOrder }) {
  const router = useRouter();
  const [order, setOrder] = useState(start);
  const [status, setStatus] = useState(statusName(start.status));
  const [message, setMessage] = useState(start.message);
  const [answer, setAnswer] = useState<"" | "yes" | "no">("");
  const [paid, setPaid] = useState(start.paymentChecked);
  const [shipAnyway, setShipAnyway] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");
  const [busy, setBusy] = useState(false);

  const day = orderDay(order);
  const mobile = toWhatsAppNumber(order.mobile);
  const statusChanged = status !== statusName(order.status);
  const choice = stockChoice(order, status);
  // Ask when the status changes, or offer it later for an order that is already closed.
  const asks = choice !== "" && (statusChanged || choice === "return");
  const stock = asks && answer === "yes" ? choice : "";
  const messageChanged = message.trim() !== order.message;
  const wallet = paidByWallet(order);
  const paidChanged = wallet && paid !== order.paymentChecked;
  // Sending a bKash/Nagad order before its payment is ticked as checked needs a second, deliberate tick.
  const unpaidSend = wallet && !paid && statusChanged && isSent(status);
  const dirty = statusChanged || messageChanged || paidChanged || !!stock;
  useLeaveWarning(dirty);
  const touch = () => { setError(""); setDone(""); };

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (asks && statusChanged && !answer) return setError(choice === "return" ? "Choose whether to put the stock back." : "Choose whether to take the stock again.");
    if (unpaidSend && !shipAnyway) return setError("The payment is not ticked as checked. Tick Payment checked, or confirm that you want to send it anyway.");
    setBusy(true);
    touch();
    const changes = { ...(statusChanged ? { status: sheetStatus(status) } : {}), ...(messageChanged ? { message: message.trim() } : {}), ...(paidChanged ? { paymentChecked: paid } : {}) };
    const expected = { status: order.status, message: order.message, stockReturned: order.stockReturned, paymentChecked: order.paymentChecked };
    try {
      const res = await fetch("/api/admin/orders", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ orderNo: order.orderNo, expected, changes, stock }) });
      const reply = await res.json().catch(() => ({}));
      if (res.status === 401) return window.location.assign("/admin/login");
      if (reply.order) {
        setOrder(reply.order);
        setStatus(statusName(reply.order.status));
        setMessage(reply.order.message);
        setPaid(reply.order.paymentChecked);
        setShipAnyway(false);
        setAnswer("");
      }
      if (!res.ok) return setError(reply.error || "The change was not saved.");
      const moved = (reply.moved as { id: string; from: number; to: number }[]).map((m) => `${m.id}: ${m.from} → ${m.to}`);
      setDone(["Saved.", moved.length ? `Stock updated (${moved.join(", ")}).` : "", reply.skipped.length ? `Stock not counted for: ${reply.skipped.join(", ")}.` : ""].filter(Boolean).join(" "));
      router.refresh();
    } catch {
      setError("No connection. Reload the page to see what the sheet holds.");
    } finally {
      setBusy(false);
    }
  }

  const money: [string, number][] = [["Subtotal", order.subtotal], ["Delivery", order.delivery], ...(order.discount ? ([[`Discount${order.coupon ? ` (${order.coupon})` : ""}`, -order.discount]] as [string, number][]) : [])];

  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="break-all text-adm-title font-semibold">Order {order.orderNo}</h1>
        <span className="print:hidden"><StatusBadge status={order.status} /></span>
        <button onClick={() => window.print()} className={`${button} ml-auto print:hidden`}><Printer className="h-4 w-4" />Print packing slip</button>
      </div>
      <p className="mt-1 text-sm text-adm-muted">{day ? `${dayLabel(day)} ${day.slice(0, 4)}` : ""}<span className="hidden print:inline"> · Revasser</span></p>
      <div className="mt-4 grid items-start gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] print:block print:space-y-4">
        <div className="space-y-4">
          <section className={box}>
            <h2 className={heading}>Items</h2>
            <p className="whitespace-pre-line break-words text-sm">{order.items || "—"}</p>
            <dl className="mt-3 space-y-1 border-t border-adm-line pt-3 text-sm">
              {money.map(([label, value]) => (
                <div key={label} className="flex justify-between gap-3"><dt>{label}</dt><dd className="tabular-nums">{value < 0 ? `− ${taka(-value)}` : taka(value)}</dd></div>
              ))}
              <div className="flex justify-between gap-3 font-semibold"><dt>Total</dt><dd className="tabular-nums">{taka(order.total)}</dd></div>
            </dl>
            <p className="mt-3 break-words text-sm">Payment: {order.payment || "—"}{wallet && <span className="text-adm-muted">{order.paymentChecked ? " · checked" : " · not checked yet"}</span>}</p>
            {order.paymentFlag && (
              <p role="alert" className="mt-3 rounded-ctl border-l-4 border-adm-bad bg-adm-bad-bg p-3 text-sm">
                <strong>{order.paymentFlag}.</strong> The same Transaction ID was typed on another order. Check this payment in your {order.payment.split(" · ")[0]} app before sending.
              </p>
            )}
          </section>
          <section className={box}>
            <h2 className={heading}>Customer</h2>
            <p className="break-words text-sm">{order.name}<br />{order.mobile}{order.email && <><br />{order.email}</>}</p>
            <p className="mt-2 break-words text-sm">{[order.address, order.area, order.district].filter(Boolean).join(", ")}</p>
            {order.note && <p className="mt-2 break-words text-sm"><strong>Customer note:</strong> {order.note}</p>}
            {mobile && (
              <div className="mt-3 flex flex-wrap gap-2 print:hidden">
                <a href={`tel:+${mobile}`} className={button}><Phone className="h-4 w-4" />Call</a>
                <a href={`https://wa.me/${mobile}`} target="_blank" rel="noopener noreferrer" className={button}><MessageCircle className="h-4 w-4" />WhatsApp</a>
              </div>
            )}
          </section>
        </div>
        <form onSubmit={save} className={`${box} order-first space-y-4 lg:order-none print:hidden`}>
          {wallet && (
            <label className="flex min-h-11 items-start gap-3 text-sm">
              <input type="checkbox" className="mt-0.5 h-5 w-5" checked={paid} onChange={(e) => { touch(); setPaid(e.target.checked); setShipAnyway(false); }} />
              <span><span className="font-semibold">Payment checked</span><span className="block text-adm-muted">Tick after you see the money in your {order.payment.split(" · ")[0]} account.</span></span>
            </label>
          )}
          <label className="block text-sm font-semibold">
            Status
            <select className="mt-1 block min-h-11 w-full rounded-ctl border border-adm-control bg-white px-3 text-base" value={status} onChange={(e) => { touch(); setStatus(e.target.value); setAnswer(""); }}>
              {[...STATUSES, ...(STATUSES.includes(status) ? [] : [status])].map((s) => <option key={s}>{s}</option>)}
            </select>
          </label>
          {asks && (
            <fieldset className="rounded-ctl border-l-4 border-adm-warn bg-adm-warn-bg p-3 text-sm">
              <legend className="sr-only">Stock</legend>
              <p className="font-semibold">{choice === "return" ? "Put the stock back?" : "Take the stock again?"}</p>
              {([["yes", choice === "return" ? "Yes, add these pieces back to stock" : "Yes, lower the stock again"], ["no", "No, leave the stock as it is"]] as const).map(([v, label]) => (
                <label key={v} className="flex min-h-11 items-center gap-3">
                  <input type="radio" name="stock" className="h-5 w-5" checked={answer === v} onChange={() => { touch(); setAnswer(v); }} />
                  {label}
                </label>
              ))}
            </fieldset>
          )}
          {unpaidSend && (
            <fieldset className="rounded-ctl border-l-4 border-adm-warn bg-adm-warn-bg p-3 text-sm">
              <legend className="sr-only">Payment not checked</legend>
              <p className="font-semibold">The payment is not ticked as checked yet.</p>
              <label className="mt-1 flex min-h-11 items-center gap-3">
                <input type="checkbox" className="h-5 w-5" checked={shipAnyway} onChange={(e) => { touch(); setShipAnyway(e.target.checked); }} />
                Send it anyway (I checked the payment another way)
              </label>
            </fieldset>
          )}
          {isClosed(status) && order.stockReturned && <p className="text-sm text-adm-muted">The stock for this order has been put back.</p>}
          {isClosed(status) && !hasStockRecord(order) && <p className="text-sm text-adm-muted">This order has no stock record (it is older, or its pieces were not counted). If needed, change stock on the Products screen.</p>}
          <label className="block text-sm font-semibold">
            Message for customer
            <textarea className="mt-1 block w-full rounded-ctl border border-adm-control bg-white px-3 py-2 text-base" rows={3} maxLength={MAX_MESSAGE} value={message} onChange={(e) => { touch(); setMessage(e.target.value); }} />
            <span className="mt-1 block text-xs font-normal text-adm-muted">Shown on the Track Order page, for example the courier and delivery day.</span>
          </label>
          {error && <p role="alert" className="rounded-ctl border-l-4 border-adm-bad bg-adm-bad-bg p-3 text-sm">{error}</p>}
          {done && <p role="status" className="rounded-ctl border-l-4 border-adm-ok bg-adm-ok-bg p-3 text-sm">{done}</p>}
          <button type="submit" disabled={busy || !dirty} className={primary}>{busy ? "Saving…" : "Save changes"}</button>
        </form>
      </div>
    </>
  );
}
