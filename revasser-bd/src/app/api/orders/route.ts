import { NextRequest, NextResponse } from "next/server";
import { getStoreData } from "@/lib/content";
import { toWhatsAppNumber } from "@/lib/whatsapp";
import { callOrderSheet, clean, newOrderNo, ordersReady } from "@/lib/orders";
import { priceBag } from "@/lib/bag";
import { checkCoupon } from "@/lib/coupon";
import { currentUser } from "@/lib/session";
import { forgetAdminSheet } from "@/lib/admin-sheet";
import { fromOtherSite, publicTooMany, visitorId } from "@/lib/limits";
import { robotPassed } from "@/lib/robot";

export const dynamic = "force-dynamic";

const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });

export async function POST(req: NextRequest) {
  if (!ordersReady()) return fail("Online ordering is being set up. Please try again soon.", 503);
  if (fromOtherSite(req)) return fail("Please place your order from the Revasser website.", 403);
  // Generous, because many phones share one address; the order sheet holds the firm limits.
  if (publicTooMany(`order:${visitorId(req)}`, 12)) return fail("Too many orders from this connection just now. Please wait a few minutes, or order on WhatsApp.", 429);

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return fail("Please check your order and try again.");
  }
  // A hidden field people never see. Bots fill it in.
  if (clean(body.website, 200)) return fail("Please check your order and try again.");
  // Cloudflare's check that a person's browser sent this (only when it is set up in Vercel).
  if (!(await robotPassed(body.robot, visitorId(req), req.headers.get("host")))) {
    return fail("Please wait for the security check above the Place Order button to finish, then press Place Order again.", 400);
  }
  // One key per checkout, so pressing again after a slow answer never saves a second order.
  const requestId = typeof body.requestId === "string" && /^[A-Za-z0-9-]{16,64}$/.test(body.requestId) ? body.requestId : "";

  let store;
  try {
    store = await getStoreData();
  } catch {
    return fail("We could not reach the shop just now. Nothing was charged. Please try again in a minute.", 503);
  }
  const { products, checkout } = store;
  const name = clean(body.customerName, 80);
  const mobile = toWhatsAppNumber(clean(body.phone, 30));
  const email = clean(body.email, 120);
  const area = clean(body.area, 80);
  const address = clean(body.address, 240);
  const note = clean(body.notes, 400, true);
  // The district comes from the shop's own list and decides the delivery fee here, on the server.
  const district = checkout.districts.find((d) => d === clean(body.district, 40)) ?? "";

  if (!name || !mobile || !area || !address) return fail("Please complete your name, mobile number and delivery address.");
  if (!district) return fail("Please choose your district. If you don't see a district list, reload the page.");
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail("Please check your email address.");
  if (!checkout.cod) return fail("Online ordering is paused. Please try again soon.", 503);

  // Card has no payment gateway yet, so it is never accepted.
  const method = clean(body.payment, 10) || "cod";
  const wallet = method === "bkash" ? "bKash" : method === "nagad" ? "Nagad" : "";
  if (method !== "cod" && !(wallet && checkout[method as "bkash" | "nagad"] && checkout.payNumber)) return fail("Please choose a payment method.");
  const trxId = clean(body.trxId, 30).toUpperCase();
  if (wallet && !/^[A-Z0-9]{6,20}$/.test(trxId)) return fail(`Enter the ${wallet} Transaction ID from your payment message.`);

  const bag = priceBag(body.items, products);
  if ("error" in bag) return fail(bag.error);
  const { lines, wanted, subtotal } = bag;
  const delivery = district === checkout.insideDistrict ? checkout.insideFee : checkout.outsideFee;

  let discount = 0;
  let coupon = "";
  if (clean(body.coupon, 30)) {
    try {
      const result = await checkCoupon(body.coupon, subtotal);
      if ("error" in result) return fail(`${result.error} Remove the coupon to continue.`);
      ({ discount, code: coupon } = result);
    } catch {
      return fail("We could not check your coupon just now. Please try again.", 502);
    }
  }
  const total = subtotal + delivery - discount;
  let orderNo = newOrderNo();
  let savedTotal = total;
  const phone = `0${mobile.slice(3)}`;

  try {
    const saved = await callOrderSheet<{ ok?: boolean; repeat?: boolean; orderNo?: unknown; total?: unknown }>({
      action: "create",
      order: {
        orderNo,
        requestId,
        name,
        phone,
        email,
        district,
        area,
        address,
        note,
        payment: wallet ? `${wallet} · TrxID ${trxId} (check before shipping)` : "Cash on Delivery",
        // Lets the sheet flag a Transaction ID already used on another order.
        trxId: wallet ? trxId : "",
        discount,
        coupon,
        // The verified Google email, set by the server only.
        account: (await currentUser())?.email ?? "",
        items: lines
          .map((l) => `${l.quantity} × ${l.product.name}${l.option ? ` (${l.option})` : ""} @ Tk ${l.product.price}`)
          .join("\n"),
        subtotal,
        delivery,
        total,
        // Lets the sheet lower In Stock for each piece.
        lines: Array.from(wanted, ([id, quantity]) => ({ id, quantity })),
      },
    });
    if (saved.error === "stock") {
      const left = Number((saved as { left?: unknown }).left) || 0;
      const name = String((saved as { name?: unknown }).name || "A piece");
      return fail(left > 0 ? `Only ${left} ${name} left. Please lower the quantity.` : `${name} has just sold out. Please remove it to continue.`, 409);
    }
    if (saved.error === "limit") return fail("We are receiving many orders right now. Please wait a few minutes and try again, or order on WhatsApp.", 429);
    if (!saved.ok) throw new Error(saved.error || "Order sheet refused the order");
    // Already saved on an earlier press: show that order, not a new number.
    if (saved.repeat && typeof saved.orderNo === "string") {
      orderNo = saved.orderNo;
      savedTotal = Number(saved.total) || total;
    }
  } catch (err) {
    console.error("Order not saved:", err);
    return fail("We could not place your order just now. Nothing was charged. Please try again in a minute.", 502);
  } finally {
    // The new order and stock show in the admin area straight away.
    forgetAdminSheet();
  }

  return NextResponse.json({ orderNo, subtotal, delivery, discount, total: savedTotal });
}
