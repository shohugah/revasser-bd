import { NextRequest, NextResponse } from "next/server";
import { currentAdmin, tooMany } from "@/lib/admin";
import { can } from "@/lib/roles";
import { listOrders } from "@/lib/admin-orders";
import { listProducts } from "@/lib/admin-products";
import { customersFrom } from "@/lib/customers";
import { logActivity } from "@/lib/activity";
import { toCsv } from "@/lib/csv";
import { dhakaDay, statusName } from "@/lib/stats";

export const dynamic = "force-dynamic";

const when = (iso: string) => (Number.isNaN(Date.parse(iso)) ? "" : new Date(iso).toLocaleString("sv-SE", { timeZone: "Asia/Dhaka" }).slice(0, 16));
const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

export async function GET(req: NextRequest) {
  // Only a click inside the admin may start a download.
  const site = req.headers.get("sec-fetch-site");
  if (site && site !== "same-origin" && site !== "none") return fail("Not allowed.", 403);
  const admin = await currentAdmin();
  if (!admin) return fail("Please sign in again.", 401);
  const kind = req.nextUrl.searchParams.get("kind") ?? "";
  if (!["orders", "customers", "products"].includes(kind)) return fail("Choose orders, customers or products.", 400);
  if (!can(admin.roles, "export") || !can(admin.roles, kind === "products" ? "products" : "orders")) return fail("Your account is not allowed to do this.", 403);
  if (tooMany(`admin-export:${admin.email}`, 20)) return fail("Too many downloads. Please wait a few minutes.", 429);

  let body: string;
  let count: number;
  if (kind === "products") {
    const result = await listProducts();
    if ("problem" in result) return fail(result.problem, 502);
    count = result.products.length;
    body = toCsv(["Id", "Name", "Category", "Regular price", "Sale price", "Stock", "Availability", "Shown in shop"], result.products.map((p) => [p.id, p.name, p.category ?? "", p.regular, p.promo, p.stock, p.availability, p.show ? "Yes" : "No"]));
  } else {
    const result = await listOrders();
    if ("problem" in result) return fail(result.problem, 502);
    if (kind === "orders") {
      count = result.orders.length;
      body = toCsv(
        ["Order no", "Date", "Status", "Name", "Mobile", "Email", "District", "Area", "Address", "Items", "Subtotal", "Delivery", "Discount", "Total", "Coupon", "Payment", "Payment checked", "Customer note"],
        result.orders.map((o) => [o.orderNo, when(o.date), statusName(o.status), o.name, o.mobile, o.email, o.district, o.area, o.address, o.items, o.subtotal, o.delivery, o.discount, o.total, o.coupon, o.payment, o.paymentChecked ? "Yes" : "", o.note]),
      );
    } else {
      const customers = customersFrom(result.orders);
      count = customers.length;
      body = toCsv(["Name", "Mobile", "District", "Orders", "Spent (not counting cancelled or returned)", "Last order", "First order no"], customers.map((c) => [c.name, c.mobile, c.district, c.orders.length, c.spent, when(c.last), c.id]));
    }
  }
  // Who downloaded what is kept; no customer details go in the log.
  await logActivity(admin.email, "Download", kind, "", `${count} rows`);
  return new NextResponse(body, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="revasser-${kind}-${dhakaDay(Date.now())}.csv"`,
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
