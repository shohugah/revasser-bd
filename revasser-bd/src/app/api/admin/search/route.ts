import { NextRequest, NextResponse } from "next/server";
import { currentAdmin, tooMany } from "@/lib/admin";
import { can } from "@/lib/roles";
import { listOrders } from "@/lib/admin-orders";
import { listProducts } from "@/lib/admin-products";
import { customersFrom } from "@/lib/customers";
import { statusName } from "@/lib/stats";

export const dynamic = "force-dynamic";

const fail = (error: string, status: number) => NextResponse.json({ error }, { status });
const MAX = 6;

// One box for orders, customers and products. Each part is only searched if this account may open it,
// and only the few details needed to pick a result are sent back.
export async function GET(req: NextRequest) {
  const site = req.headers.get("sec-fetch-site");
  if (site && site !== "same-origin") return fail("Not allowed.", 403);
  const admin = await currentAdmin();
  if (!admin) return fail("Please sign in again.", 401);
  if (tooMany(`admin-search:${admin.email}`, 300)) return fail("Too many searches. Please wait a minute.", 429);
  const q = (req.nextUrl.searchParams.get("q") ?? "").trim().toLowerCase().slice(0, 40);
  if (q.length < 2) return NextResponse.json({ orders: [], customers: [], products: [] });
  const digits = q.replace(/\D/g, "").replace(/^(880|88)/, "");

  const out = { orders: [] as { orderNo: string; name: string; status: string; total: number }[], customers: [] as { id: string; name: string; mobile: string }[], products: [] as { id: string; name: string }[], note: "" };
  if (can(admin.roles, "orders")) {
    const result = await listOrders();
    if ("problem" in result) out.note = result.problem;
    else {
      const hit = (name: string, mobile: string, extra = "") => `${name} ${extra}`.toLowerCase().includes(q) || (digits.length > 3 && mobile.replace(/\D/g, "").includes(digits));
      out.orders = result.orders.filter((o) => hit(o.name, o.mobile, o.orderNo)).slice(0, MAX).map((o) => ({ orderNo: o.orderNo, name: o.name, status: statusName(o.status), total: o.total }));
      out.customers = customersFrom(result.orders).filter((c) => hit(c.names.join(" "), c.mobile)).slice(0, MAX).map((c) => ({ id: c.id, name: c.name, mobile: c.mobile }));
    }
  }
  if (can(admin.roles, "products")) {
    const result = await listProducts();
    if (!("problem" in result)) out.products = result.products.filter((p) => `${p.name} ${p.id}`.toLowerCase().includes(q)).slice(0, MAX).map((p) => ({ id: p.id, name: p.name }));
  }
  return NextResponse.json(out);
}
