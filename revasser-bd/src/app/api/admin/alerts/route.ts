import { NextResponse } from "next/server";
import { currentAdmin, tooMany } from "@/lib/admin";
import { can } from "@/lib/roles";
import { listOrders } from "@/lib/admin-orders";
import { statusName } from "@/lib/stats";

export const dynamic = "force-dynamic";

const reply = (body: object, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

/** How many orders wait to be confirmed. A number only: no order or customer details. */
export async function GET() {
  const admin = await currentAdmin();
  if (!admin) return reply({ error: "Please sign in again." }, 401);
  if (!can(admin.roles, "orders")) return reply({ error: "Not allowed." }, 403);
  if (tooMany(`admin-alerts:${admin.email}`, 60)) return reply({ error: "Please wait." }, 429);
  const result = await listOrders();
  if ("problem" in result) return reply({ error: "Not available." }, 503);
  return reply({ pending: result.orders.filter((o) => statusName(o.status) === "Pending").length });
}
