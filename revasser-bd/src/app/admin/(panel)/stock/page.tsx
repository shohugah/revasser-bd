import { requireAdmin } from "@/lib/admin";
import { can } from "@/lib/roles";
import { getReport } from "@/lib/report";
import { stockRows } from "@/lib/stats";
import { Problem, Stat } from "@/components/admin/Widgets";
import { Freshness } from "@/components/admin/Pending";
import { StockList } from "@/components/admin/StockList";

export default async function StockPage() {
  const admin = await requireAdmin("stock");
  const result = await getReport();
  const title = <h1 className="text-adm-title font-semibold">Stock</h1>;
  if ("problem" in result) return <>{title}<Problem text={result.problem} /></>;
  // Only counts leave the server, never order or customer details. How many sold is the owner's figure.
  const owner = can(admin.roles, "owner");
  const rows = stockRows(result.report.products, result.report.orders, Date.now()).map((r) => (owner ? r : { ...r, sold: null }));
  const shown = rows.filter((r) => r.state !== "Hidden");
  const count = (state: string) => String(shown.filter((r) => r.state === state).length);
  return (
    <>
      {title}
      <Freshness at={result.readAt} />
      <div className="mt-4 grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Stat label="Pieces in stock" value={String(shown.reduce((n, r) => n + Math.max(0, r.stock ?? 0), 0))} note="On the website" />
        <Stat label="Products out of stock" value={count("Stock Out")} />
        <Stat label="Products running low" value={count("Low Stock")} note="Fewer than 5 left" />
        <Stat label="Without a price" value={count("No price")} />
      </div>
      <StockList rows={rows} mayEdit={can(admin.roles, "products")} />
    </>
  );
}
